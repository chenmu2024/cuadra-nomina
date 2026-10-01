import { describe, expect, it } from "vitest";
import { getUserPlan, getUserSubscription, subscriptionAccess } from "./billing";
import type { Env } from "./types";

const start = "2026-10-01T12:00:00.000Z";
const deadline = Date.parse("2026-10-08T12:00:00.000Z");

describe("seven-day billing grace", () => {
  it("includes the final millisecond but expires exactly at seven days", () => {
    expect(subscriptionAccess("past_due", start, deadline - 1)).toEqual({ paidAccess: true, gracePeriodEnd: new Date(deadline).toISOString() });
    expect(subscriptionAccess("past_due", start, deadline).paidAccess).toBe(false);
  });
  it("fails closed for missing or invalid past-due timestamps", () => {
    expect(subscriptionAccess("past_due", null).paidAccess).toBe(false);
    expect(subscriptionAccess("past_due", "invalid").paidAccess).toBe(false);
  });
  it("restores paid access on recovery without using the previous grace deadline", () => {
    expect(subscriptionAccess("active", null, deadline + 1)).toEqual({ paidAccess: true, gracePeriodEnd: null });
  });
  it("returns Gratis after grace but retains the subscription for portal management", async () => {
    const env = { DB: { prepare: () => ({ bind: () => ({ first: async () => ({ plan: "profesional", status: "past_due", currentPeriodEnd: null, pastDueSince: "2000-01-01T00:00:00Z" }) }) }) } } as unknown as Env;
    expect(await getUserPlan(env, "user-1")).toBe("gratis");
    expect(await getUserSubscription(env, "user-1")).toMatchObject({ plan: "profesional", status: "past_due", paidAccess: false });
  });
});
