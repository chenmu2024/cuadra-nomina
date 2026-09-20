import { describe, expect, it } from "vitest";
import { handleBillingWebhook, isBillingConfigured, MAX_WEBHOOK_BODY_BYTES } from "./billing";
import type { Env } from "./types";

describe("Waffo webhook boundary", () => {
  it("opens checkout only with production credentials, verified prices and Spanish Checkout", () => {
    const env = {
      WAFFO_MERCHANT_ID: "merchant",
      WAFFO_PRIVATE_KEY: "private-key",
      WAFFO_STORE_ID: "store",
      WAFFO_PRODUCT_PROFESIONAL: "professional-product",
      WAFFO_PRODUCT_DESPACHO: "agency-product",
      WAFFO_CURRENCY: "USD",
      WAFFO_PRICING_VERIFIED: "false",
      WAFFO_CHECKOUT_SPANISH_VERIFIED: "false",
    } as Env;
    expect(isBillingConfigured(env)).toBe(false);
    expect(isBillingConfigured({ ...env, WAFFO_PRICING_VERIFIED: "true", WAFFO_CURRENCY: "MXN" })).toBe(false);
    expect(isBillingConfigured({ ...env, WAFFO_PRICING_VERIFIED: "true" })).toBe(false);
    expect(isBillingConfigured({ ...env, WAFFO_PRICING_VERIFIED: "true", WAFFO_CHECKOUT_SPANISH_VERIFIED: "true" })).toBe(true);
    expect(isBillingConfigured({ ...env, WAFFO_PRICING_VERIFIED: "true", WAFFO_CHECKOUT_SPANISH_VERIFIED: "true", WAFFO_STORE_ID: "REPLACE_WITH_WAFFO_STORE_ID" })).toBe(false);
  });

  it("rejects methods other than POST", async () => {
    const response = await handleBillingWebhook(
      new Request("https://cuadranomina.com/api/v1/billing/webhook"),
      {} as Env,
    );
    expect(response.status).toBe(405);
    expect(await response.text()).toBe("Método no permitido");
  });

  it("rejects a declared payload larger than the limit before billing access", async () => {
    const response = await handleBillingWebhook(
      new Request("https://cuadranomina.com/api/v1/billing/webhook", {
        method: "POST",
        headers: { "content-length": String(MAX_WEBHOOK_BODY_BYTES + 1) },
      }),
      {} as Env,
    );
    expect(response.status).toBe(413);
    expect(await response.text()).toBe("Solicitud demasiado grande");
  });

  it("does not accept webhooks while billing is unconfigured", async () => {
    const response = await handleBillingWebhook(
      new Request("https://cuadranomina.com/api/v1/billing/webhook", {
        method: "POST",
        body: "{}",
      }),
      {} as Env,
    );
    expect(response.status).toBe(503);
    expect(await response.text()).toBe("El cobro no está configurado");
  });

  it("can verify webhooks independently of Checkout availability", async () => {
    const env = {
      WAFFO_MERCHANT_ID: "merchant",
      WAFFO_PRIVATE_KEY: "private-key",
      WAFFO_STORE_ID: "store",
      WAFFO_PRODUCT_PROFESIONAL: "professional-product",
      WAFFO_PRODUCT_DESPACHO: "agency-product",
      WAFFO_ENVIRONMENT: "prod",
      WAFFO_PRICING_VERIFIED: "true",
      WAFFO_CHECKOUT_SPANISH_VERIFIED: "false",
    } as Env;
    expect(isBillingConfigured(env)).toBe(false);
    const response = await handleBillingWebhook(new Request("https://cuadranomina.com/api/v1/billing/webhook", {
      method: "POST",
      body: "{}",
    }), env);
    expect(response.status).toBe(401);
  });

  it("rejects an undeclared oversized streamed webhook before signature verification", async () => {
    const env = {
      WAFFO_MERCHANT_ID: "merchant",
      WAFFO_PRIVATE_KEY: "private-key",
      WAFFO_STORE_ID: "store",
      WAFFO_PRODUCT_PROFESIONAL: "professional-product",
      WAFFO_PRODUCT_DESPACHO: "agency-product",
    } as Env;
    const response = await handleBillingWebhook(new Request("https://cuadranomina.com/api/v1/billing/webhook", {
      method: "POST",
      body: "x".repeat(MAX_WEBHOOK_BODY_BYTES + 1),
    }), env);
    expect(response.status).toBe(413);
  });
});
