import { beforeEach, describe, expect, it, vi } from "vitest";
import { WebhookEventType } from "@waffo/pancake-ts";
import { handleBillingWebhook } from "./billing";
import type { Env } from "./types";

const webhookMock = vi.hoisted(() => ({ event: null as unknown }));
vi.mock("@waffo/pancake-ts", async (importOriginal) => {
  const original = await importOriginal<typeof import("@waffo/pancake-ts")>();
  return {
    ...original,
    WaffoPancake: class {
      webhooks = { verify: () => webhookMock.event };
    },
  };
});

const baseEvent = {
  id: "delivery-1",
  timestamp: "2026-09-16T00:00:00.000Z",
  eventType: WebhookEventType.SubscriptionRenewed,
  eventId: "ORD_1-renewed-2026-11-16",
  storeId: "store",
  storeName: "CuadraNómina",
  mode: "prod",
  data: {
    orderId: "ORD_1",
    buyerEmail: "buyer@example.com",
    currency: "USD",
    amount: "15.00",
    taxAmount: "0",
    productName: "CuadraNómina Profesional",
    currentPeriodStart: "2026-10-16",
    currentPeriodEnd: "2026-11-16",
  },
};

function testEnv(subscription: { userId: string; plan: string; status: string } | null) {
  const bound: Array<{ sql: string; values: unknown[] }> = [];
  let batches = 0;
  const DB = {
    prepare(sql: string) {
      return {
        bind(...values: unknown[]) {
          bound.push({ sql, values });
          return {
            async first() {
              if (sql.includes("FROM billingSubscription WHERE id")) return subscription;
              return null;
            },
          };
        },
      };
    },
    async batch() { batches += 1; },
  };
  const env = {
    DB,
    WAFFO_MERCHANT_ID: "merchant",
    WAFFO_PRIVATE_KEY: "private-key",
    WAFFO_STORE_ID: "store",
    WAFFO_PRODUCT_PROFESIONAL: "professional-product",
    WAFFO_PRODUCT_DESPACHO: "agency-product",
    WAFFO_ENVIRONMENT: "prod",
    WAFFO_CHECKOUT_SPANISH_VERIFIED: "false",
  } as unknown as Env;
  return { env, bound, batchCount: () => batches };
}

function signedRequest() {
  return new Request("https://cuadranomina.com/api/v1/billing/webhook", {
    method: "POST",
    body: JSON.stringify(baseEvent),
    headers: { "x-waffo-signature": "verified-by-test-double" },
  });
}

describe("Waffo subscription event processing after SDK verification", () => {
  beforeEach(() => { webhookMock.event = null; });

  it("renews an existing subscription when the event omits buyer identity", async () => {
    webhookMock.event = baseEvent;
    const { env, bound, batchCount } = testEnv({ userId: "user-1", plan: "profesional", status: "active" });
    const response = await handleBillingWebhook(signedRequest(), env);
    expect(response.status).toBe(200);
    expect(batchCount()).toBe(1);
    expect(bound.find((item) => item.sql.includes("INSERT INTO billingSubscription"))?.values.slice(0, 4))
      .toEqual(["ORD_1", "user-1", "profesional", "active"]);
  });

  it("uses the new product, not old checkout metadata, when a plan change takes effect", async () => {
    webhookMock.event = {
      ...baseEvent,
      eventType: WebhookEventType.SubscriptionPlanChanged,
      eventId: "ORD_2",
      data: {
        ...baseEvent.data,
        orderId: "ORD_2",
        merchantProvidedBuyerIdentity: "user-1",
        orderMetadata: { plan: "profesional" },
        productName: "CuadraNómina Despacho",
      },
    };
    const { env, bound } = testEnv(null);
    const response = await handleBillingWebhook(signedRequest(), env);
    expect(response.status).toBe(200);
    expect(bound.find((item) => item.sql.includes("INSERT INTO billingSubscription"))?.values.slice(0, 4))
      .toEqual(["ORD_2", "user-1", "despacho", "active"]);
  });

  it("refuses to reassign an existing order to a different account", async () => {
    webhookMock.event = {
      ...baseEvent,
      data: { ...baseEvent.data, merchantProvidedBuyerIdentity: "user-2" },
    };
    const { env, batchCount } = testEnv({ userId: "user-1", plan: "profesional", status: "active" });
    const response = await handleBillingWebhook(signedRequest(), env);
    expect(response.status).toBe(422);
    expect(batchCount()).toBe(0);
  });
});
