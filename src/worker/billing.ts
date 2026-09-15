import {
  WaffoPancake,
  WebhookEventType,
  type WebhookEvent,
  type WebhookEventData,
} from "@waffo/pancake-ts";
import { normalizePlan, type PlanCode } from "../lib/plans";
import type { Env } from "./types";

const ACTIVE_STATUSES = "'active', 'trialing', 'canceling', 'past_due'";
const SUPPORTED_CURRENCIES = new Set(["USD", "EUR", "GBP", "JPY", "HKD"]);
export const MAX_WEBHOOK_BODY_BYTES = 256 * 1024;

interface BillingSubscriptionRow {
  id: string;
  plan: string;
  status: string;
}

export class BillingConflictError extends Error {}

function billingEnvironment(env: Env): "test" | "prod" {
  return env.WAFFO_ENVIRONMENT === "prod" ? "prod" : "test";
}

function billingCurrency(env: Env): string {
  const currency = (env.WAFFO_CURRENCY || "USD").toUpperCase();
  return SUPPORTED_CURRENCIES.has(currency) ? currency : "USD";
}

function productIdForPlan(env: Env, plan: Exclude<PlanCode, "gratis">): string {
  return plan === "profesional"
    ? env.WAFFO_PRODUCT_PROFESIONAL || ""
    : env.WAFFO_PRODUCT_DESPACHO || "";
}

function createBillingClient(env: Env): WaffoPancake {
  if (!env.WAFFO_MERCHANT_ID || !env.WAFFO_PRIVATE_KEY) {
    throw new Error("Waffo Pancake no está configurado.");
  }
  return new WaffoPancake({
    merchantId: env.WAFFO_MERCHANT_ID,
    privateKey: env.WAFFO_PRIVATE_KEY,
    environment: billingEnvironment(env),
  });
}

export function isBillingConfigured(env: Env): boolean {
  return Boolean(
    env.WAFFO_PRICING_VERIFIED === "true"
      && env.WAFFO_CHECKOUT_SPANISH_VERIFIED === "true"
      && env.WAFFO_CURRENCY === "USD"
      && env.WAFFO_MERCHANT_ID
      && env.WAFFO_PRIVATE_KEY
      && env.WAFFO_STORE_ID
      && env.WAFFO_PRODUCT_PROFESIONAL
      && env.WAFFO_PRODUCT_DESPACHO
      && !env.WAFFO_STORE_ID.startsWith("REPLACE_")
      && !env.WAFFO_PRODUCT_PROFESIONAL.startsWith("REPLACE_")
      && !env.WAFFO_PRODUCT_DESPACHO.startsWith("REPLACE_"),
  );
}

export async function getUserPlan(env: Env, userId: string): Promise<PlanCode> {
  const row = await env.DB.prepare(
    `SELECT plan FROM billingSubscription
     WHERE userId = ? AND status IN (${ACTIVE_STATUSES})
     ORDER BY currentPeriodEnd DESC LIMIT 1`,
  ).bind(userId).first<{ plan: string }>();
  return normalizePlan(row?.plan);
}

export async function createCheckout(
  env: Env,
  origin: string,
  user: { id: string; email: string },
  plan: Exclude<PlanCode, "gratis">,
): Promise<string> {
  const existing = await env.DB.prepare(
    `SELECT id, plan, status FROM billingSubscription
     WHERE userId = ? AND status IN (${ACTIVE_STATUSES})
     ORDER BY currentPeriodEnd DESC LIMIT 1`,
  ).bind(user.id).first<BillingSubscriptionRow>();
  if (existing) {
    throw new BillingConflictError("Administra o cambia tu suscripción actual desde el portal de Pancake.");
  }

  const client = createBillingClient(env);
  const result = await client.checkout.authenticated.create({
    productId: productIdForPlan(env, plan),
    currency: billingCurrency(env),
    buyerIdentity: user.id,
    buyerEmail: user.email,
    successUrl: `${origin}/cuenta/?pago=correcto`,
    metadata: { plan },
    orderMerchantExternalId: `lf-${crypto.randomUUID()}`,
  });
  return result.checkoutUrl;
}

function planFromEvent(event: WebhookEvent<WebhookEventData>): Exclude<PlanCode, "gratis"> | null {
  const plan = event.data.orderMetadata?.plan;
  return plan === "profesional" || plan === "despacho" ? plan : null;
}

function statusFromEvent(eventType: string): string | null {
  switch (eventType) {
    case WebhookEventType.SubscriptionActivated:
    case WebhookEventType.SubscriptionRenewed:
    case WebhookEventType.SubscriptionRecovered:
    case WebhookEventType.SubscriptionUncanceled:
    case WebhookEventType.SubscriptionPlanChanged:
      return "active";
    case WebhookEventType.SubscriptionCanceling:
      return "canceling";
    case WebhookEventType.SubscriptionPastDue:
      return "past_due";
    case WebhookEventType.SubscriptionCanceled:
      return "canceled";
    default:
      return null;
  }
}

export async function handleBillingWebhook(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") return new Response("Método no permitido", { status: 405 });
  const declaredLength = Number(request.headers.get("content-length") || "0");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_WEBHOOK_BODY_BYTES) {
    return new Response("Solicitud demasiado grande", { status: 413 });
  }
  if (!isBillingConfigured(env)) return new Response("El cobro no está configurado", { status: 503 });

  const rawBody = await request.text();
  if (new TextEncoder().encode(rawBody).byteLength > MAX_WEBHOOK_BODY_BYTES) {
    return new Response("Solicitud demasiado grande", { status: 413 });
  }
  const signature = request.headers.get("x-waffo-signature");
  let event: WebhookEvent<WebhookEventData>;
  try {
    event = createBillingClient(env).webhooks.verify<WebhookEventData>(rawBody, signature, {
      environment: billingEnvironment(env),
    });
  } catch {
    return new Response("Firma no válida", { status: 401 });
  }

  if (event.storeId !== env.WAFFO_STORE_ID || event.mode !== billingEnvironment(env)) {
    return new Response("Tienda o entorno incorrectos", { status: 403 });
  }

  const existingEvent = await env.DB.prepare(
    "SELECT eventId FROM billingWebhookEvent WHERE eventType = ? AND eventId = ? LIMIT 1",
  ).bind(event.eventType, event.eventId).first();
  if (existingEvent) return new Response("Recibido");

  const status = statusFromEvent(event.eventType);
  const userId = event.data.merchantProvidedBuyerIdentity;
  const eventPlan = planFromEvent(event);
  const existingSubscription = status
    ? await env.DB.prepare("SELECT id, plan, status FROM billingSubscription WHERE id = ? LIMIT 1")
      .bind(event.data.orderId).first<BillingSubscriptionRow>()
    : null;

  if (status && (!userId || (!eventPlan && !existingSubscription))) {
    return new Response("Falta asociar la cuenta o el plan", { status: 422 });
  }

  const now = new Date().toISOString();
  const statements = [
    env.DB.prepare(
      `INSERT INTO billingWebhookEvent
        (eventType, eventId, storeId, environment, receivedAt)
       VALUES (?, ?, ?, ?, ?)`,
    ).bind(event.eventType, event.eventId, event.storeId, event.mode, now),
  ];

  if (status && userId) {
    const plan = eventPlan || normalizePlan(existingSubscription?.plan);
    statements.push(
      env.DB.prepare(
        `INSERT INTO billingSubscription
          (id, userId, plan, status, currentPeriodStart, currentPeriodEnd, environment, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           plan = excluded.plan,
           status = excluded.status,
           currentPeriodStart = COALESCE(excluded.currentPeriodStart, billingSubscription.currentPeriodStart),
           currentPeriodEnd = COALESCE(excluded.currentPeriodEnd, billingSubscription.currentPeriodEnd),
           updatedAt = excluded.updatedAt`,
      ).bind(
        event.data.orderId,
        userId,
        plan,
        status,
        event.data.currentPeriodStart || null,
        event.data.currentPeriodEnd || null,
        event.mode,
        now,
        now,
      ),
      env.DB.prepare(
        `INSERT INTO auditEvent
          (id, organizationId, userId, action, targetType, targetId, createdAt)
         VALUES (?, NULL, ?, ?, 'billingSubscription', ?, ?)`,
      ).bind(crypto.randomUUID(), userId, `billing.${event.eventType}`, event.data.orderId, now),
    );
  }

  await env.DB.batch(statements);
  return new Response("Recibido");
}
