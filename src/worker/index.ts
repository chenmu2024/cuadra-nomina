import { createAuth, isAuthConfigured } from "./auth";
import { handleV1Api } from "./api";
import { handleBillingWebhook } from "./billing";
import type { Env } from "./types";

function serviceUnavailable(message: string): Response {
  return Response.json(
    { error: "service_not_configured", message },
    { status: 503, headers: { "cache-control": "no-store" } },
  );
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.hostname === "www.cuadranomina.com") {
      url.hostname = "cuadranomina.com";
      return Response.redirect(url.toString(), 308);
    }

    if (url.pathname.startsWith("/api/auth/")) {
      if (!env.BETTER_AUTH_SECRET) {
        return serviceUnavailable("La autenticación todavía no está configurada.");
      }
      if (url.pathname.includes("/sign-in/social") && !isAuthConfigured(env)) {
        return serviceUnavailable("El acceso con Google todavía no está configurado.");
      }
      return createAuth(env, url.origin).handler(request);
    }

    if (url.pathname === "/api/v1/billing/webhook") {
      return handleBillingWebhook(request, env);
    }

    if (url.pathname.startsWith("/api/v1/")) {
      if (!env.BETTER_AUTH_SECRET) {
        return serviceUnavailable("La autenticación todavía no está configurada.");
      }
      return handleV1Api(request, env);
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
