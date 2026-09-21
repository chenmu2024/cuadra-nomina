import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Env } from "./types";

const checkoutMock = vi.hoisted(() => ({ create: vi.fn() }));
const MockWaffoPancakeError = vi.hoisted(() => class extends Error {
  constructor(
    public readonly status: number,
    public readonly errors: Array<{ message: string; layer: string; aiHint?: string }>,
  ) {
    super(errors[0]?.message || "Waffo error");
  }
});

vi.mock("@waffo/pancake-ts", () => ({
  WaffoPancake: class {
    checkout = { authenticated: { create: checkoutMock.create } };
  },
  WaffoPancakeError: MockWaffoPancakeError,
  WebhookEventType: {},
}));

vi.mock("./auth", () => ({
  createAuth: () => ({
    api: {
      getSession: async () => ({ user: { id: "user-1", email: "buyer@example.com" } }),
    },
  }),
  isAuthConfigured: () => true,
}));

import { CHECKOUT_LANGUAGE } from "./billing";
import { handleV1Api } from "./api";

function testEnv(): Env {
  const rateCounts = new Map<string, number>();
  return {
    DB: {
      prepare: (statement: string) => ({
        bind: (...values: string[]) => ({
          first: async () => {
            if (!statement.includes("productRateLimit")) return null;
            const key = `${values[0]}:${values[1]}`;
            const requestCount = (rateCounts.get(key) || 0) + 1;
            rateCounts.set(key, requestCount);
            return { requestCount };
          },
        }),
      }),
    },
    WAFFO_MERCHANT_ID: "MER_0123456789abcdefghijkl",
    WAFFO_PRIVATE_KEY: "test-private-key",
    WAFFO_STORE_ID: "STO_0123456789abcdefghijkl",
    WAFFO_PRODUCT_PROFESIONAL: "PROD_0123456789abcdefghijk",
    WAFFO_PRODUCT_DESPACHO: "PROD_abcdefghijklmnopqrstuv",
    WAFFO_ENVIRONMENT: "prod",
    WAFFO_CURRENCY: "USD",
    WAFFO_PRICING_VERIFIED: "true",
    WAFFO_CHECKOUT_SPANISH_VERIFIED: "true",
  } as unknown as Env;
}

function checkoutRequest(plan: string) {
  return new Request("https://cuadranomina.com/api/v1/billing/checkout", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "https://cuadranomina.com",
    },
    body: JSON.stringify({ plan }),
  });
}

describe("Checkout API", () => {
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);

  beforeEach(() => {
    checkoutMock.create.mockReset();
    consoleError.mockClear();
    checkoutMock.create.mockResolvedValue({ checkoutUrl: "https://pancake.waffo.ai/checkout/test" });
  });

  afterEach(() => consoleError.mockClear());

  it("returns a checkout URL for Profesional using an SDK-supported Spanish locale", async () => {
    const response = await handleV1Api(checkoutRequest("profesional"), testEnv());

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ checkoutUrl: "https://pancake.waffo.ai/checkout/test" });
    expect(CHECKOUT_LANGUAGE).toBe("es-MX");
    expect(checkoutMock.create).toHaveBeenCalledWith(expect.objectContaining({
      productId: "PROD_0123456789abcdefghijk",
      language: "es-MX",
      successUrl: "https://cuadranomina.com/cuenta/?billing=return",
    }));
  });

  it("returns a checkout URL for Despacho", async () => {
    const response = await handleV1Api(checkoutRequest("despacho"), testEnv());

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ checkoutUrl: "https://pancake.waffo.ai/checkout/test" });
    expect(checkoutMock.create).toHaveBeenCalledWith(expect.objectContaining({
      productId: "PROD_abcdefghijklmnopqrstuv",
      successUrl: "https://cuadranomina.com/cuenta/?billing=return",
    }));
  });

  it("limits repeated Checkout creation attempts", async () => {
    const env = testEnv();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect((await handleV1Api(checkoutRequest("profesional"), env)).status).toBe(200);
    }

    const response = await handleV1Api(checkoutRequest("profesional"), env);
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ error: "rate_limited", message: "Demasiadas solicitudes. Inténtalo de nuevo en unos minutos." });
  });

  it("rejects an invalid plan before it reaches Waffo", async () => {
    const response = await handleV1Api(checkoutRequest("enterprise"), testEnv());

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "request_rejected", message: "El plan no está permitido." });
    expect(checkoutMock.create).not.toHaveBeenCalled();
  });

  it("returns a diagnosable safe error for an invalid Waffo locale request", async () => {
    checkoutMock.create.mockRejectedValue(new MockWaffoPancakeError(400, [{
      message: "Unsupported language: es",
      layer: "sdk",
      aiHint: "Use an IETF BCP 47 cashier language.",
    }]));

    const response = await handleV1Api(checkoutRequest("profesional"), testEnv());

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({
      error: "waffo_invalid_request",
      message: "No se pudo preparar el Checkout. Revisa el plan e inténtalo de nuevo.",
    });
    expect(consoleError).toHaveBeenCalledWith("Waffo checkout request failed", expect.objectContaining({
      status: 400,
      errors: [{
        message: "Unsupported language: es",
        layer: "sdk",
        aiHint: "Use an IETF BCP 47 cashier language.",
      }],
    }));
  });

  it("records a Waffo authentication failure and returns a distinct safe error", async () => {
    checkoutMock.create.mockRejectedValue(new MockWaffoPancakeError(401, [{
      message: "Signature verification failed",
      layer: "gateway",
    }]));

    const response = await handleV1Api(checkoutRequest("despacho"), testEnv());

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({
      error: "waffo_auth_failed",
      message: "El servicio de Checkout no pudo autenticarse. Inténtalo más tarde.",
    });
    expect(consoleError).toHaveBeenCalledWith("Waffo checkout request failed", expect.objectContaining({
      status: 401,
      errors: [{ message: "Signature verification failed", layer: "gateway", aiHint: undefined }],
    }));
  });
});
