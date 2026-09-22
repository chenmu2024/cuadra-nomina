import Decimal from "decimal.js";
import { RULE_SET, getStatutoryVacationDays, type SalaryType } from "./rules";

Decimal.set({ precision: 24, rounding: Decimal.ROUND_HALF_UP });

export type CalculationStatus = "CALCULADO" | "REQUIERE_REVISION";

export interface FactorInput {
  serviceYear: number;
  dailySalary: string;
  aguinaldoDays?: string;
  vacationPremiumPct?: string;
  contractualVacationDays?: number;
  salaryType?: SalaryType;
}

export interface FactorResult {
  ruleVersion: string;
  status: CalculationStatus;
  statutoryVacationDays: number;
  vacationDaysUsed: number;
  aguinaldoDays: string;
  vacationPremiumPct: string;
  premiumDays: string;
  exactFactor: string;
  displayedFactor: string;
  estimatedFixedSbc: string | null;
  formula: string;
  warnings: string[];
}

function readDecimal(value: string, label: string): Decimal {
  const normalized = value.trim().replace(",", ".");
  if (!/^\d+(?:\.\d+)?$/.test(normalized)) {
    throw new Error(`${label} debe ser un número válido.`);
  }
  return new Decimal(normalized);
}

export function calculateFixedFactor(input: FactorInput): FactorResult {
  const salaryType = input.salaryType ?? "fijo";
  const statutoryDays = getStatutoryVacationDays(input.serviceYear);
  const vacationDays = input.contractualVacationDays ?? statutoryDays;

  if (!Number.isInteger(vacationDays) || vacationDays < 0 || vacationDays > 365) {
    throw new Error("Los días de vacaciones deben ser un entero entre 0 y 365.");
  }

  const salary = readDecimal(input.dailySalary, "El salario diario");
  const aguinaldo = readDecimal(
    input.aguinaldoDays ?? RULE_SET.defaultAguinaldoDays,
    "Los días de aguinaldo",
  );
  const premiumPct = readDecimal(
    input.vacationPremiumPct ?? RULE_SET.defaultVacationPremiumPct,
    "La prima vacacional",
  );

  if (salary.lte(0)) throw new Error("El salario diario debe ser mayor que cero.");
  if (aguinaldo.isNegative() || aguinaldo.gt(365)) {
    throw new Error("Los días de aguinaldo deben estar entre 0 y 365.");
  }
  if (premiumPct.isNegative() || premiumPct.gt(1000)) {
    throw new Error("La prima vacacional debe estar entre 0% y 1000%.");
  }

  const warnings: string[] = [];
  if (vacationDays < statutoryDays) {
    warnings.push("Los días capturados son menores al mínimo legal configurado.");
  }
  if (salaryType !== "fijo") {
    warnings.push("El salario variable o mixto requiere revisión profesional.");
  }

  const premiumDays = new Decimal(vacationDays).mul(premiumPct.div(100));
  const exactFactor = new Decimal(RULE_SET.yearDaysDenominator)
    .plus(aguinaldo)
    .plus(premiumDays)
    .div(RULE_SET.yearDaysDenominator);
  const displayedFactor = exactFactor.toDecimalPlaces(RULE_SET.factorDisplayDecimals, Decimal.ROUND_HALF_UP);
  const estimatedFixedSbc =
    salaryType === "fijo"
      ? salary.mul(displayedFactor).toDecimalPlaces(RULE_SET.sbcDisplayDecimals, Decimal.ROUND_HALF_UP).toFixed(RULE_SET.sbcDisplayDecimals)
      : null;

  return {
    ruleVersion: RULE_SET.id,
    status: salaryType === "fijo" ? "CALCULADO" : "REQUIERE_REVISION",
    statutoryVacationDays: statutoryDays,
    vacationDaysUsed: vacationDays,
    aguinaldoDays: aguinaldo.toString(),
    vacationPremiumPct: premiumPct.toString(),
    premiumDays: premiumDays.toFixed(RULE_SET.factorDisplayDecimals),
    exactFactor: exactFactor.toFixed(12),
    displayedFactor: displayedFactor.toFixed(RULE_SET.factorDisplayDecimals),
    estimatedFixedSbc,
    formula: `(365 + ${aguinaldo.toString()} + (${vacationDays} × ${premiumPct.toString()}%)) ÷ 365`,
    warnings,
  };
}

export function roundedDifference(
  calculated: string,
  registered: string,
  decimalPlaces: number,
): string {
  return readDecimal(calculated, "El valor calculado")
    .minus(readDecimal(registered, "El valor registrado"))
    .toDecimalPlaces(decimalPlaces, Decimal.ROUND_HALF_UP)
    .toFixed(decimalPlaces);
}

export function matchesAtPrecision(
  calculated: string,
  registered: string,
  decimalPlaces: number,
): boolean {
  return readDecimal(calculated, "El valor calculado")
    .toDecimalPlaces(decimalPlaces, Decimal.ROUND_HALF_UP)
    .equals(readDecimal(registered, "El valor registrado").toDecimalPlaces(decimalPlaces));
}
