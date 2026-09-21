import releaseConfig from "../config/release.json" with { type: "json" };

export type PlanCode = "gratis" | "profesional" | "despacho";

export interface PlanLimits {
  code: PlanCode;
  label: string;
  monthlyPriceUsd: number;
  companyLimit: number;
  savedRunLimit: number;
  reminderLimit: number;
  comparisonProfileLimit: number;
  comparisonSummaryLimit: number;
}

export const PLAN_LIMITS: Record<PlanCode, PlanLimits> = {
  gratis: {
    code: "gratis",
    label: "Gratis",
    monthlyPriceUsd: releaseConfig.pricing.plans.gratis,
    companyLimit: 1,
    savedRunLimit: 0,
    reminderLimit: 0,
    comparisonProfileLimit: 0,
    comparisonSummaryLimit: 0,
  },
  profesional: {
    code: "profesional",
    label: "Profesional",
    monthlyPriceUsd: releaseConfig.pricing.plans.profesional,
    companyLimit: 5,
    savedRunLimit: 500,
    reminderLimit: 100,
    comparisonProfileLimit: 10,
    comparisonSummaryLimit: 500,
  },
  despacho: {
    code: "despacho",
    label: "Despacho",
    monthlyPriceUsd: releaseConfig.pricing.plans.despacho,
    companyLimit: 20,
    savedRunLimit: 5000,
    reminderLimit: 1000,
    comparisonProfileLimit: 100,
    comparisonSummaryLimit: 5000,
  },
};

export function normalizePlan(value: unknown): PlanCode {
  return value === "profesional" || value === "despacho" ? value : "gratis";
}
