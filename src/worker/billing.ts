import {
  WaffoPancake,
  WaffoPancakeError,
  WebhookEventType,
  type CashierLanguage,
  type WebhookEvent,
  type WebhookEventData,
} from "@waffo/pancake-ts";
import { normalizePlan, type PlanCode } from "../lib/plans";
import type { Env } from "./types";

const ACTIVE_STATUSES = "'active', 'trialing', 'canceling', 'past_due'";
const SUPPORTED_CURRENCIES = new Set(["USD", "EUR", "GBP", "JPY", "HKD"]);
export const MAX_WEBHOOK_BODY_BYTES = 256 * 1024;
export const CHECKOUT_LANGUAGE: CashierLanguage = "es-MX";
export const PAST_DUE_GRACE_DAYS = 7;

export type CheckoutProviderErrorCode =
  | "waffo_invalid_request"
  | "waffo_auth_failed"
  | "waffo_product_error"
  | "waffo_checkout_failed";

interface BillingSubscriptionRow {
  id: string;
  userId: string;
  plan: string;
  status: string;
  currentPeriodEnd: string | null;
  pastDueSince: string | null;
}

export interface UserSubscription {
  plan: Exclude<PlanCode, "gratis">;
  status: string;
  currentPeriodEnd: string | null;
  gracePeriodEnd: string | null;
  paidAccess: boolean;
}

export function subscriptionAccess(status: string, pastDueSince: string | null, now = Date.now()) {
  if (status !== "past_due") return { paidAccess: ["active", "trialing", "canceling"].includes(status), gracePeriodEnd: null };
  const started = pastDueSince ? Date.parse(pastDueSince) : NaN;
  const end = started + PAST_DUE_GRACE_DAYS * 24 * 60 * 60 * 1000;
  return {
    paidAccess: Number.isFinite(end) && now < end,
    gracePeriodEnd: Number.isFinite(end) ? new Date(end).toISOString() : null,
  };
}

export class BillingConflictError extends Error {}

export class CheckoutProviderError extends Error {
  constructor(
    public readonly code: CheckoutProviderErrorCode,
    public readonly httpStatus: number,
    public readonly providerStatus?: number,
  ) {
    super(code);
  }
}

function checkoutProviderErrorCode(error: WaffoPancakeError): CheckoutProviderErrorCode {
  const notices = error.errors.map((notice) => `${notice.layer} ${notice.message}`.toLowerCase());
  if (error.status === 401 || error.status === 403) return "waffo_auth_failed";
  if (notices.some((notice) => notice.includes("product"))) return "waffo_product_error";
  if (error.status >= 400 && error.status < 500) return "waffo_invalid_request";
  return "waffo_checkout_failed";
}

function checkoutProviderHttpStatus(code: CheckoutProviderErrorCode): number {
  return code === "waffo_invalid_request" || code === "waffo_product_error" ? 422 : 502;
}

function logWaffoCheckoutError(error: WaffoPancakeError, plan: Exclude<PlanCode, "gratis">) {
  console.error("Waffo checkout request failed", {
    operation: "checkout.authenticated.create",
    plan,
    status: error.status,
    errors: error.errors.map(({ message, layer, aiHint }) => ({ message, layer, aiHint })),
  });
}

export function toCheckoutProviderError(
  error: unknown,
  plan: Exclude<PlanCode, "gratis">,
): CheckoutProviderError {
  if (error instanceof WaffoPancakeError) {
    logWaffoCheckoutError(error, plan);
    const code = checkoutProviderErrorCode(error);
    return new CheckoutProviderError(code, checkoutProviderHttpStatus(code), error.status);
  }

  console.error("Waffo checkout request failed", {
    operation: "checkout.authenticated.create",
    plan,
    errorType: error instanceof Error ? error.name : typeof error,
  });
  return new CheckoutProviderError("waffo_checkout_failed", 502);
}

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

function hasWaffoCredentials(env: Env): boolean {
  return Boolean(
    env.WAFFO_MERCHANT_ID
      && env.WAFFO_PRIVATE_KEY
      && env.WAFFO_STORE_ID
      && env.WAFFO_PRODUCT_PROFESIONAL
      && env.WAFFO_PRODUCT_DESPACHO
      && !env.WAFFO_STORE_ID.startsWith("REPLACE_")
      && !env.WAFFO_PRODUCT_PROFESIONAL.startsWith("REPLACE_")
      && !env.WAFFO_PRODUCT_DESPACHO.startsWith("REPLACE_"),
  );
}

export function isBillingConfigured(env: Env): boolean {
  return hasWaffoCredentials(env)
    && env.WAFFO_PRICING_VERIFIED === "true"
    && env.WAFFO_CHECKOUT_SPANISH_VERIFIED === "true"
    && env.WAFFO_CURRENCY === "USD";
}

export async function getUserSubscription(env: Env, userId: string): Promise<UserSubscription | null> {
  const row = await env.DB.prepare(
    `SELECT plan, status, currentPeriodEnd, pastDueSince FROM billingSubscription
     WHERE userId = ? AND status IN (${ACTIVE_STATUSES})
     ORDER BY currentPeriodEnd DESC LIMIT 1`,
  ).bind(userId).first<BillingSubscriptionRow>();
  const plan = normalizePlan(row?.plan);
  return plan === "gratis" || !row
    ? null
    : { plan, status: row.status, currentPeriodEnd: row.currentPeriodEnd, ...subscriptionAccess(row.status, row.pastDueSince) };
}

export async function getUserPlan(env: Env, userId: string): Promise<PlanCode> {
  const subscription = await getUserSubscription(env, userId);
  return subscription?.paidAccess ? subscription.plan : "gratis";
}

export async function createCheckout(
  env: Env,
  origin: string,
  user: { id: string; email: string },
  plan: Exclude<PlanCode, "gratis">,
): Promise<string> {
  const existing = await env.DB.prepare(
    `SELECT id, userId, plan, status, currentPeriodEnd FROM billingSubscription
     WHERE userId = ? AND status IN (${ACTIVE_STATUSES})
     ORDER BY currentPeriodEnd DESC LIMIT 1`,
  ).bind(user.id).first<BillingSubscriptionRow>();
  if (existing) {
    throw new BillingConflictError("Administra o cambia tu suscripción actual desde el portal de Pancake.");
  }

  try {
    const client = createBillingClient(env);
    const result = await client.checkout.authenticated.create({
      productId: productIdForPlan(env, plan),
      currency: billingCurrency(env),
      buyerIdentity: user.id,
      buyerEmail: user.email,
      successUrl: `${origin}/cuenta/?billing=return`,
      language: CHECKOUT_LANGUAGE,
      metadata: { plan },
      orderMerchantExternalId: `cn-${crypto.randomUUID()}`,
    });
    return result.checkoutUrl;
  } catch (error) {
    throw toCheckoutProviderError(error, plan);
  }
}

function planFromEvent(event: WebhookEvent<WebhookEventData>): Exclude<PlanCode, "gratis"> | null {
  if (event.eventType === WebhookEventType.SubscriptionPlanChanged) {
    if (event.data.productName === "CuadraNómina Profesional") return "profesional";
    if (event.data.productName === "CuadraNómina Despacho") return "despacho";
    return null;
  }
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
  if (!hasWaffoCredentials(env)) return new Response("El cobro no está configurado", { status: 503 });

  const reader = request.body?.getReader();
  const decoder = new TextDecoder();
  let rawBody = "";
  let bodyBytes = 0;
  if (reader) {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bodyBytes += value.byteLength;
      if (bodyBytes > MAX_WEBHOOK_BODY_BYTES) {
        await reader.cancel();
        return new Response("Solicitud demasiado grande", { status: 413 });
      }
      rawBody += decoder.decode(value, { stream: true });
    }
    rawBody += decoder.decode();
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
  const eventPlan = planFromEvent(event);
  const existingSubscription = status
    ? await env.DB.prepare("SELECT id, userId, plan, status FROM billingSubscription WHERE id = ? LIMIT 1")
      .bind(event.data.orderId).first<BillingSubscriptionRow>()
    : null;
  const userId = event.data.merchantProvidedBuyerIdentity || existingSubscription?.userId;

  if (status && (existingSubscription && event.data.merchantProvidedBuyerIdentity
    && existingSubscription.userId !== event.data.merchantProvidedBuyerIdentity)) {
    return new Response("La cuenta no coincide", { status: 422 });
  }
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
          (id, userId, plan, status, currentPeriodStart, currentPeriodEnd, environment, createdAt, updatedAt, pastDueSince)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           plan = excluded.plan,
           status = excluded.status,
           currentPeriodStart = COALESCE(excluded.currentPeriodStart, billingSubscription.currentPeriodStart),
           currentPeriodEnd = COALESCE(excluded.currentPeriodEnd, billingSubscription.currentPeriodEnd),
           pastDueSince = CASE
             WHEN excluded.status = 'past_due' AND billingSubscription.status = 'past_due'
               THEN COALESCE(billingSubscription.pastDueSince, excluded.pastDueSince)
             ELSE excluded.pastDueSince END,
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
        status === "past_due" ? now : null,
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
