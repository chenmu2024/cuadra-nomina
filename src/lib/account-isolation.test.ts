import { DatabaseSync } from "node:sqlite";
import { describe, expect, it, vi } from "vitest";
import type { Env } from "../worker/types";

// Host integration test only: authentication is simulated, SQL authorization is real.
vi.mock("../worker/auth", () => ({
  isAuthConfigured: () => true,
  createAuth: () => ({ api: { getSession: async ({ headers }: { headers: Headers }) => ({ user: { id: headers.get("x-test-user"), email: "synthetic@example.com" } }) } }),
}));
import { handleV1Api } from "../worker/api";

describe("two-account API isolation (local, not production OAuth)", () => {
  for (const [actor, organizationId] of [["user-a", "bbbb"], ["user-b", "aaaa"]]) {
    for (const [method, endpoint] of [
      ["GET", "/runs"], ["GET", "/reminders"], ["GET", "/export"],
      ["GET", "/comparison-profiles"], ["GET", "/comparison-summaries"],
      ["PATCH", `/organizations/${organizationId}/default-country`],
      ["DELETE", "/runs/cccc"], ["DELETE", "/reminders/cccc"],
      ["DELETE", "/comparison-profiles/cccc"], ["DELETE", "/comparison-summaries/cccc"],
    ]) {
      it(`${actor} cannot ${method} ${endpoint} in another account`, async () => {
        const db = new DatabaseSync(":memory:");
        try {
          db.exec("CREATE TABLE member (userId TEXT, organizationId TEXT, role TEXT); INSERT INTO member VALUES ('user-a','aaaa','owner'),('user-b','bbbb','owner')");
          let writes = 0;
          const env = { DB: {
            prepare: (sql: string) => ({ bind: (...values: string[]) => ({ first: async () => db.prepare(sql).get(...values) ?? null }) }),
            batch: async () => { writes++; },
          } } as unknown as Env;
          const request = new Request(`https://cuadranomina.com/api/v1${endpoint}${method === "GET" ? `?organizationId=${organizationId}` : ""}`, {
            method, headers: { "x-test-user": actor, origin: "https://cuadranomina.com", "content-type": "application/json" },
            ...(method === "GET" ? {} : { body: JSON.stringify({ organizationId, countryCode: "es" }) }),
          });
          const response = await handleV1Api(request, env);
          expect(response.status).toBe(403);
          expect(writes).toBe(0);
        } finally { db.close(); }
      });
    }
  }
});
