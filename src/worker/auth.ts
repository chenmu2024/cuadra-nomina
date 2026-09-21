import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { organization } from "better-auth/plugins";
import { PLAN_LIMITS } from "../lib/plans";
import { getUserPlan } from "./billing";
import type { Env } from "./types";

export function isAuthConfigured(env: Env): boolean {
  return Boolean(env.BETTER_AUTH_SECRET && env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

export function createAuth(env: Env, requestOrigin: string) {
  const baseURL = env.BETTER_AUTH_URL || requestOrigin;

  return betterAuth({
    appName: "CuadraNómina",
    database: env.DB,
    secret: env.BETTER_AUTH_SECRET || "local-configuration-missing-use-dev-vars",
    baseURL,
    trustedOrigins: [baseURL, "http://127.0.0.1:8799", "http://localhost:8799"],
    advanced: {
      database: { generateId: "uuid" },
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 100,
    },
    socialProviders: {
      google: {
        clientId: env.GOOGLE_CLIENT_ID || "not-configured",
        clientSecret: env.GOOGLE_CLIENT_SECRET || "not-configured",
      },
    },
    emailAndPassword: {
      enabled: env.ALLOW_PASSWORD_AUTH === "true",
    },
    user: {
      deleteUser: {
        enabled: true,
        beforeDelete: async (user) => {
          const activeSubscription = await env.DB.prepare(
            "SELECT id FROM billingSubscription WHERE userId = ? AND status IN ('active', 'trialing', 'canceling', 'past_due') LIMIT 1",
          ).bind(user.id).first();
          if (activeSubscription) {
            throw new APIError("BAD_REQUEST", { message: "Cancela primero la suscripción desde el portal de Pancake." });
          }

          const owned = await env.DB.prepare(
            `SELECT m.organizationId,
              (SELECT COUNT(*) FROM member other WHERE other.organizationId = m.organizationId AND other.userId <> ?) AS otherMembers
             FROM member m WHERE m.userId = ? AND m.role = 'owner'`,
          ).bind(user.id, user.id).all<{ organizationId: string; otherMembers: number }>();
          if (owned.results.some((row) => Number(row.otherMembers) > 0)) {
            throw new APIError("BAD_REQUEST", { message: "Transfiere o elimina las empresas con otros miembros antes de cerrar la cuenta." });
          }

          const statements = [
            env.DB.prepare("DELETE FROM calculationRun WHERE createdBy = ?").bind(user.id),
            env.DB.prepare("DELETE FROM countryCalculationRun WHERE createdBy = ?").bind(user.id),
            env.DB.prepare("DELETE FROM anniversaryReminder WHERE createdBy = ?").bind(user.id),
            env.DB.prepare("DELETE FROM auditEvent WHERE userId = ?").bind(user.id),
            env.DB.prepare("DELETE FROM billingSubscription WHERE userId = ?").bind(user.id),
            env.DB.prepare("DELETE FROM productRateLimit WHERE userId = ?").bind(user.id),
            ...owned.results.map((row) => env.DB.prepare("DELETE FROM organization WHERE id = ?").bind(row.organizationId)),
          ];
          await env.DB.batch(statements);
        },
      },
    },
    plugins: [
      organization({
        allowUserToCreateOrganization: async (user) => {
          const plan = await getUserPlan(env, user.id);
          const membershipCount = await env.DB.prepare(
            "SELECT COUNT(*) AS count FROM member WHERE userId = ?",
          ).bind(user.id).first<{ count: number }>();
          return Number(membershipCount?.count || 0) < PLAN_LIMITS[plan].companyLimit;
        },
      }),
    ],
  });
}
