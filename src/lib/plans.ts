export type PlanCode = "gratis" | "profesional" | "despacho";

export interface PlanLimits {
  code: PlanCode;
  label: string;
  companyLimit: number;
  savedRunLimit: number;
  reminderLimit: number;
}

export const PLAN_LIMITS: Record<PlanCode, PlanLimits> = {
  gratis: {
    code: "gratis",
    label: "Gratis",
    companyLimit: 1,
    savedRunLimit: 0,
    reminderLimit: 0,
  },
  profesional: {
    code: "profesional",
    label: "Profesional",
    companyLimit: 5,
    savedRunLimit: 500,
    reminderLimit: 100,
  },
  despacho: {
    code: "despacho",
    label: "Despacho",
    companyLimit: 20,
    savedRunLimit: 5000,
    reminderLimit: 1000,
  },
};

export function normalizePlan(value: unknown): PlanCode {
  return value === "profesional" || value === "despacho" ? value : "gratis";
}
