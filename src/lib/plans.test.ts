import { describe, expect, it } from "vitest";
import { normalizePlan, PLAN_LIMITS } from "./plans";

describe("V1 plan limits", () => {
  it("defaults unknown or inactive plan values to gratis", () => {
    expect(normalizePlan(undefined)).toBe("gratis");
    expect(normalizePlan("admin")).toBe("gratis");
  });

  it("keeps only the two paid plan codes", () => {
    expect(normalizePlan("profesional")).toBe("profesional");
    expect(normalizePlan("despacho")).toBe("despacho");
  });

  it("uses finite limits for every plan", () => {
    for (const plan of Object.values(PLAN_LIMITS)) {
      expect(Number.isFinite(plan.companyLimit)).toBe(true);
      expect(Number.isFinite(plan.savedRunLimit)).toBe(true);
      expect(Number.isFinite(plan.reminderLimit)).toBe(true);
    }
    expect(PLAN_LIMITS.profesional.companyLimit).toBe(5);
    expect(PLAN_LIMITS.despacho.companyLimit).toBe(20);
  });

  it("keeps the agreed monthly USD prices", () => {
    expect(PLAN_LIMITS.gratis.monthlyPriceUsd).toBe(0);
    expect(PLAN_LIMITS.profesional.monthlyPriceUsd).toBe(15);
    expect(PLAN_LIMITS.despacho.monthlyPriceUsd).toBe(29);
  });
});
