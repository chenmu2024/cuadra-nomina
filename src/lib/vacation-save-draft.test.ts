import { describe, expect, it } from "vitest";
import { readVacationSaveDraft } from "./vacation-save-draft";

describe("borrador local de vacaciones", () => {
  it("restaura un borrador de México", () => {
    expect(readVacationSaveDraft({ countryCode: "mx", startDate: "2020-01-01", calculationDate: "2026-09-22" })).toMatchObject({ countryCode: "mx", calculationDate: "2026-09-22" });
  });

  it("restaura el año de vacaciones de Argentina", () => {
    expect(readVacationSaveDraft({ countryCode: "ar", startDate: "2020-01-01", vacationYear: 2026 })).toMatchObject({ countryCode: "ar", vacationYear: 2026 });
  });

  it("restaura años anteriores reconocidos de Chile", () => {
    expect(readVacationSaveDraft({ countryCode: "cl", startDate: "2020-01-01", calculationDate: "2026-09-22", previousEmployerYears: 4 })).toMatchObject({ countryCode: "cl", previousEmployerYears: 4 });
  });

  it("rechaza borradores dañados o fuera de rango", () => {
    expect(readVacationSaveDraft({ countryCode: "xx", startDate: "2020-01-01", calculationDate: "2026-09-22" })).toBeNull();
    expect(readVacationSaveDraft({ countryCode: "ar", startDate: "2020-01-01", vacationYear: 2201 })).toBeNull();
    expect(readVacationSaveDraft({ countryCode: "cl", startDate: "2020-01-01", calculationDate: "2026-09-22", previousEmployerYears: 11 })).toBeNull();
    expect(readVacationSaveDraft({ countryCode: "mx", startDate: "2026-02-31", calculationDate: "2026-09-22" })).toBeNull();
  });
});
