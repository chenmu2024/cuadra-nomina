import { describe, expect, it } from "vitest";
import { getCompletedServiceYears, inferServiceYear, parseIsoDate, toLocalIsoDate } from "./dates";
import { calculateFixedFactor } from "./factor";
import { CURRENT_RULE_YEAR, getStatutoryVacationDays, RULE_SET } from "./rules";

describe("tabla legal configurada", () => {
  it("publica el año de revisión desde la configuración central", () => {
    expect(CURRENT_RULE_YEAR).toBe(2026);
    expect(RULE_SET.reviewedAt).toBe("2026-09-24");
  });

  it.each([
    [1, 12], [2, 14], [3, 16], [4, 18], [5, 20],
    [6, 22], [7, 22], [10, 22], [11, 24], [15, 24],
    [16, 26], [20, 26], [21, 28], [25, 28], [26, 30], [30, 30], [31, 32], [35, 32],
    [36, 34], [40, 34], [41, 36], [45, 36], [46, 38], [50, 38], [100, 58],
  ])("año %i usa %i días", (year, days) => {
    expect(getStatutoryVacationDays(year)).toBe(days);
  });

  it.each([0, -1, 1.5, 101])("rechaza el año %s", (year) => {
    expect(() => getStatutoryVacationDays(year)).toThrow();
  });
});

describe("cálculo de factor fijo", () => {
  it.each([
    [1, "1.0493", "262.33"],
    [2, "1.0507", "262.68"],
    [5, "1.0548", "263.70"],
    [11, "1.0575", "264.38"],
  ])("calcula el año %i", (serviceYear, factor, sbc) => {
    const result = calculateFixedFactor({ serviceYear, dailySalary: "250" });
    expect(result.displayedFactor).toBe(factor);
    expect(result.estimatedFixedSbc).toBe(sbc);
    expect(result.ruleVersion).toBe(RULE_SET.id);
  });

  it("usa 365 también para una fecha de cálculo en año bisiesto", () => {
    const serviceYear = inferServiceYear("2023-06-15", "2024-09-13");
    expect(calculateFixedFactor({ serviceYear, dailySalary: "250" }).displayedFactor).toBe("1.0507");
  });

  it("usa redondeo decimal half-up", () => {
    const result = calculateFixedFactor({
      serviceYear: 1,
      dailySalary: "10.075",
      aguinaldoDays: "0",
      vacationPremiumPct: "0",
    });
    expect(result.estimatedFixedSbc).toBe("10.08");
  });

  it("marca salarios no fijos sin emitir SBC", () => {
    const result = calculateFixedFactor({ serviceYear: 1, dailySalary: "250", salaryType: "mixto" });
    expect(result.status).toBe("REQUIERE_REVISION");
    expect(result.estimatedFixedSbc).toBeNull();
  });

  it("advierte vacaciones contractuales inferiores", () => {
    const result = calculateFixedFactor({ serviceYear: 5, dailySalary: "250", contractualVacationDays: 12 });
    expect(result.warnings).toHaveLength(1);
  });

  it("mantiene el factor legal después de 35 años", () => {
    const result = calculateFixedFactor({ serviceYear: 36, dailySalary: "250" });
    expect(result.statutoryVacationDays).toBe(34);
    expect(result.displayedFactor).toBe("1.0644");
  });
});

describe("fechas", () => {
  it("formatea la fecha local sin convertirla a UTC", () => {
    expect(toLocalIsoDate(new Date(2026, 8, 14, 23, 30))).toBe("2026-09-14");
  });

  it("mantiene el primer año de servicio antes del primer aniversario", () => {
    expect(inferServiceYear("2026-01-01", "2026-09-13")).toBe(1);
  });

  it("avanza el año de servicio al aniversario", () => {
    expect(inferServiceYear("2023-06-15", "2026-06-15")).toBe(4);
  });

  it("distingue años completos de año de servicio aplicable", () => {
    expect(getCompletedServiceYears("2025-01-01", "2025-12-31")).toBe(0);
    expect(getCompletedServiceYears("2025-01-01", "2026-01-01")).toBe(1);
  });

  it("rechaza fechas inexistentes o invertidas", () => {
    expect(() => parseIsoDate("2026-02-30")).toThrow();
    expect(() => inferServiceYear("2026-09-14", "2026-09-13")).toThrow();
  });
});
