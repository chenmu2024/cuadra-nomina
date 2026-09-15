import { DatabaseSync } from "node:sqlite";
import { betterAuth } from "better-auth";
import { organization } from "better-auth/plugins";

const database = new DatabaseSync(":memory:");

export const auth = betterAuth({
  appName: "Cuadra Nómina",
  database,
  secret: "schema-generation-only-not-used-at-runtime",
  baseURL: "http://localhost:8799",
  rateLimit: {
    enabled: true,
    storage: "database",
  },
  socialProviders: {
    google: {
      clientId: "schema-client-id",
      clientSecret: "schema-client-secret",
    },
  },
  plugins: [organization()],
});
