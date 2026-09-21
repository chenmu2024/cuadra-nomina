import type { CountryCode } from "./country-rules";

const COUNTRY_CODES: CountryCode[] = ["mx", "es", "co", "ar", "pe", "cl"];

export interface VacationSaveDraft {
  countryCode: CountryCode;
  startDate: string;
  calculationDate?: string;
  vacationYear?: number;
  previousEmployerYears?: number;
}

function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function readVacationSaveDraft(value: unknown): VacationSaveDraft | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const draft = value as Record<string, unknown>;
  if (!COUNTRY_CODES.includes(draft.countryCode as CountryCode) || !isIsoDate(draft.startDate)) return null;
  const countryCode = draft.countryCode as CountryCode;
  if (countryCode === "ar") {
    return Number.isInteger(draft.vacationYear) && Number(draft.vacationYear) >= 1900 && Number(draft.vacationYear) <= 2200
      ? { countryCode, startDate: draft.startDate, vacationYear: Number(draft.vacationYear) }
      : null;
  }
  if (!isIsoDate(draft.calculationDate)) return null;
  if (countryCode === "cl" && (!Number.isInteger(draft.previousEmployerYears) || Number(draft.previousEmployerYears) < 0 || Number(draft.previousEmployerYears) > 10)) return null;
  return { countryCode, startDate: draft.startDate, calculationDate: draft.calculationDate, ...(countryCode === "cl" ? { previousEmployerYears: Number(draft.previousEmployerYears ?? 0) } : {}) };
}
