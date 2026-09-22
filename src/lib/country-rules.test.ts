import { describe, expect, it } from "vitest";
import { calculateArgentinaVacation, calculateCountryVacation, COUNTRY_VACATION_GOLDEN_CASES, getCountryRulePack } from "./country-rules";
import { getCompletedServiceYears } from "./dates";

describe("reglas de vacaciones por país", () => {
  it("mantiene sincronizados los casos dorados publicados y el motor", () => {
    for (const cases of Object.values(COUNTRY_VACATION_GOLDEN_CASES)) {
      for (const goldenCase of cases) {
        expect(calculateCountryVacation(goldenCase.input), goldenCase.label).toMatchObject(goldenCase.expected);
      }
    }
  });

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

  it("calcula Argentina exclusivamente al 31 de diciembre del año de vacaciones", () => {
    const startDate = "2021-12-31";
    expect(calculateCountryVacation({ countryCode: "ar", startDate, vacationYear: 2026 }))
      .toMatchObject({ completedYears: 5, vacationDays: 14, referenceDateUsed: "2026-12-31" });
    expect(calculateArgentinaVacation({ startDate, vacationYear: 2026 })).toMatchObject({ completedYears: 5, vacationDays: 14, referenceDateUsed: "2026-12-31" });
    expect(calculateArgentinaVacation({ startDate, vacationYear: 2027 })).toMatchObject({ completedYears: 6, vacationDays: 21, referenceDateUsed: "2027-12-31" });
    expect(calculateArgentinaVacation({ startDate: "2016-12-31", vacationYear: 2026 })).toMatchObject({ completedYears: 10, vacationDays: 21 });
    expect(calculateArgentinaVacation({ startDate: "2015-12-31", vacationYear: 2026 })).toMatchObject({ completedYears: 11, vacationDays: 28 });
    expect(calculateArgentinaVacation({ startDate: "2006-12-31", vacationYear: 2026 })).toMatchObject({ completedYears: 20, vacationDays: 28 });
    expect(calculateArgentinaVacation({ startDate: "2005-12-31", vacationYear: 2026 })).toMatchObject({ completedYears: 21, vacationDays: 35 });
    expect(() => calculateArgentinaVacation({ startDate, vacationYear: 1800 })).toThrow();
  });

  it("incorpora solo los años anteriores reconocibles de Chile al feriado progresivo", () => {
    expect(calculateCountryVacation({
      countryCode: "cl", startDate: "2025-01-01", referenceDate: "2026-01-01",
    })).toMatchObject({ completedYears: 1, vacationDays: 15 });
    expect(calculateCountryVacation({
      countryCode: "cl", startDate: "2016-01-01", referenceDate: "2026-01-01",
    })).toMatchObject({ completedYears: 10, vacationDays: 15 });
    expect(calculateCountryVacation({
      countryCode: "cl", startDate: "2013-01-01", referenceDate: "2026-01-01",
    })).toMatchObject({ completedYears: 13, vacationDays: 16 });
    expect(calculateCountryVacation({
      countryCode: "cl", startDate: "2023-01-01", referenceDate: "2026-01-01", previousEmployerYears: 10,
    })).toMatchObject({ completedYears: 3, vacationDays: 16 });
    expect(calculateCountryVacation({
      countryCode: "cl", startDate: "2025-01-01", referenceDate: "2026-01-01", previousEmployerYears: 10,
    })).toMatchObject({ completedYears: 1, vacationDays: 15 });
    expect(() => calculateCountryVacation({
      countryCode: "cl", startDate: "2026-01-02", referenceDate: "2026-01-01", previousEmployerYears: -1,
    })).toThrow();
    expect(() => calculateCountryVacation({
      countryCode: "cl", startDate: "2023-01-01", referenceDate: "2026-01-01", previousEmployerYears: 11,
    })).toThrow();
  });

  it("trata Perú como referencia anual y no como validación de elegibilidad", () => {
    expect(calculateCountryVacation({
      countryCode: "pe", startDate: "2025-01-01", referenceDate: "2026-01-01",
    })).toMatchObject({
      vacationDays: 30,
      vacationUnit: "días calendario",
      referenceDescription: expect.stringContaining("referencia"),
    });
  });
});

