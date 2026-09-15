import { describe, expect, it } from "vitest";
import { handleBillingWebhook, MAX_WEBHOOK_BODY_BYTES } from "./billing";
import type { Env } from "./types";

describe("Waffo webhook boundary", () => {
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
});
