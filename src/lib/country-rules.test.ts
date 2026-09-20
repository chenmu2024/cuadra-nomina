import { describe, expect, it } from "vitest";
import { getCountryRulePack } from "./country-rules";
import { getCompletedServiceYears } from "./dates";

describe("reglas de vacaciones por país", () => {
  it("mantiene mínimos independientes para los seis países", () => {
    expect(getCountryRulePack("mx").getVacationDays(1)).toBe(12);
    expect(getCountryRulePack("es").getVacationDays(1)).toBe(30);
    expect(getCountryRulePack("co").getVacationDays(1)).toBe(15);
    expect(getCountryRulePack("ar").getVacationDays(6)).toBe(21);
    expect(getCountryRulePack("pe").getVacationDays(1)).toBe(30);
    expect(getCountryRulePack("cl").getVacationDays(1)).toBe(15);
  });

  it("cubre límites legales y referencias previas al aniversario", () => {
    expect(getCountryRulePack("ar").getVacationDays(0)).toBeNull();
    expect(getCountryRulePack("ar").getVacationDays(5)).toBe(14);
    expect(getCountryRulePack("ar").getVacationDays(10)).toBe(21);
    expect(getCountryRulePack("ar").getVacationDays(11)).toBe(28);
    expect(getCountryRulePack("ar").getVacationDays(20)).toBe(28);
    expect(getCountryRulePack("ar").getVacationDays(21)).toBe(35);
    expect(getCountryRulePack("cl").getVacationDays(10)).toBe(15);
    expect(getCountryRulePack("cl").getVacationDays(13)).toBe(16);
    expect(getCountryRulePack("mx").getVacationDays(36)).toBe(34);
    expect(getCountryRulePack("mx").getVacationDays(50)).toBe(38);
  });

  it("rechaza antigüedad ambigua o fuera de alcance", () => {
    expect(() => getCountryRulePack("pe").getVacationDays(-1)).toThrow();
    expect(() => getCountryRulePack("es").getVacationDays(1.5)).toThrow();
    expect(() => getCountryRulePack("co").getVacationDays(101)).toThrow();
  });

  it("calcula años completos sin cambiar por año bisiesto", () => {
    expect(getCompletedServiceYears("2024-02-29", "2025-02-28")).toBe(0);
    expect(getCompletedServiceYears("2024-02-29", "2025-03-01")).toBe(1);
    for (const code of ["mx", "es", "co", "ar", "pe", "cl"] as const) {
      const days = getCountryRulePack(code).getVacationDays(1);
      expect(Number.isInteger(days)).toBe(true);
    }
  });
});

