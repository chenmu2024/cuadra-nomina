import { calculateFixedFactor, matchesAtPrecision, roundedDifference } from "./factor";
import { inferServiceYear } from "./dates";
import type { SalaryType } from "./rules";

export const TEMPLATE_HEADERS = [
  "empleado_ref",
  "fecha_ingreso",
  "fecha_calculo",
  "tipo_salario",
  "salario_diario",
  "dias_aguinaldo",
  "prima_vacacional_pct",
  "dias_vacaciones_contractuales",
  "factor_registrado",
  "sbc_registrado",
] as const;

const REQUIRED_HEADERS = ["empleado_ref", "fecha_ingreso", "tipo_salario", "salario_diario"];

export type BatchStatus = "COINCIDE" | "DIFERENCIA" | "REQUIERE_REVISION" | "ERROR";

export interface BatchResult {
  rowNumber: number;
  empleadoRef: string;
  serviceYear: number | null;
  statutoryVacationDays: number | null;
  vacationDaysUsed: number | null;
  calculatedFactor: string | null;
  registeredFactor: string | null;
  factorDifference: string | null;
  estimatedFixedSbc: string | null;
  registeredSbc: string | null;
  sbcDifference: string | null;
  status: BatchStatus;
  reason: string;
  explanation: string;
  ruleVersion: string | null;
}

export function validateHeaders(headers: string[]): void {
  const normalized = headers.map((header) => header.trim().toLowerCase());
  const missing = REQUIRED_HEADERS.filter((header) => !normalized.includes(header));
  if (missing.length > 0) {
    throw new Error(`Faltan columnas obligatorias: ${missing.join(", ")}.`);
  }
}

export function findUnexpectedHeaders(headers: string[]): string[] {
  const supported = new Set<string>(TEMPLATE_HEADERS);
  return headers
    .map((header) => header.trim().toLowerCase())
    .filter((header) => header !== "" && !supported.has(header));
}

function optionalInteger(value: string): number | undefined {
  if (!value.trim()) return undefined;
  if (!/^\d+$/.test(value.trim())) {
    throw new Error("Los días de vacaciones contractuales deben ser un entero.");
  }
  return Number(value);
}

export function evaluateBatchRow(
  row: Record<string, string>,
  rowNumber: number,
  defaultCalculationDate: string,
): BatchResult {
  const empleadoRef = row.empleado_ref?.trim() ?? "";
  const errorBase = {
    rowNumber,
    empleadoRef: empleadoRef || `Fila ${rowNumber}`,
    serviceYear: null,
    statutoryVacationDays: null,
    vacationDaysUsed: null,
    calculatedFactor: null,
    registeredFactor: row.factor_registrado?.trim() || null,
    factorDifference: null,
    estimatedFixedSbc: null,
    registeredSbc: row.sbc_registrado?.trim() || null,
    sbcDifference: null,
    ruleVersion: null,
  };

  try {
    if (Object.values(row).includes("__FORMULA_NO_ADMITIDA__")) {
      throw new Error("La fila contiene una fórmula. Sustitúyela por su valor antes de importar.");
    }
    if (!empleadoRef) throw new Error("Falta empleado_ref.");
    const salaryType = row.tipo_salario?.trim().toLowerCase() as SalaryType;
    if (!(["fijo", "variable", "mixto"] as string[]).includes(salaryType)) {
      throw new Error("tipo_salario debe ser fijo, variable o mixto.");
    }

    const serviceYear = inferServiceYear(
      row.fecha_ingreso?.trim() ?? "",
      row.fecha_calculo?.trim() || defaultCalculationDate,
    );
    const calculation = calculateFixedFactor({
      serviceYear,
      salaryType,
      dailySalary: row.salario_diario?.trim() ?? "",
      aguinaldoDays: row.dias_aguinaldo?.trim() || undefined,
      vacationPremiumPct: row.prima_vacacional_pct?.trim() || undefined,
      contractualVacationDays: optionalInteger(row.dias_vacaciones_contractuales ?? ""),
    });

    const registeredFactor = row.factor_registrado?.trim() || null;
    const registeredSbc = row.sbc_registrado?.trim() || null;
    const factorDifference = registeredFactor
      ? roundedDifference(calculation.displayedFactor, registeredFactor, 4)
      : null;
    const sbcDifference =
      calculation.estimatedFixedSbc && registeredSbc
        ? roundedDifference(calculation.estimatedFixedSbc, registeredSbc, 2)
        : null;

    const factorMatches =
      !registeredFactor || matchesAtPrecision(calculation.displayedFactor, registeredFactor, 4);
    const sbcMatches =
      !registeredSbc ||
      !calculation.estimatedFixedSbc ||
      matchesAtPrecision(calculation.estimatedFixedSbc, registeredSbc, 2);

    let status: BatchStatus;
    let reason: string;
    let explanation: string;
    if (calculation.status === "REQUIERE_REVISION") {
      status = "REQUIERE_REVISION";
      reason = "TIPO_SALARIO_NO_SOPORTADO";
      explanation = "El salario variable o mixto requiere revisión profesional.";
    } else if (!factorMatches || !sbcMatches) {
      status = "DIFERENCIA";
      reason = !factorMatches ? "DIFERENCIA_FACTOR" : "DIFERENCIA_SBC";
      explanation = `El cálculo usa ${calculation.vacationDaysUsed} días de vacaciones, ${calculation.aguinaldoDays} de aguinaldo y ${calculation.vacationPremiumPct}% de prima.`;
    } else {
      status = "COINCIDE";
      reason = registeredFactor || registeredSbc ? "COINCIDE_A_PRECISION" : "CALCULADO_SIN_COMPARACION";
      explanation = registeredFactor || registeredSbc
        ? "Los valores capturados coinciden a la precisión mostrada."
        : "Cálculo generado sin valores registrados para comparar.";
    }

    if (calculation.warnings.some((warning) => warning.includes("menores"))) {
      explanation += " Revisa la prestación contractual: está por debajo del mínimo configurado.";
    }

    return {
      rowNumber,
      empleadoRef,
      serviceYear,
      statutoryVacationDays: calculation.statutoryVacationDays,
      vacationDaysUsed: calculation.vacationDaysUsed,
      calculatedFactor: calculation.displayedFactor,
      registeredFactor,
      factorDifference,
      estimatedFixedSbc: calculation.estimatedFixedSbc,
      registeredSbc,
      sbcDifference,
      status,
      reason,
      explanation,
      ruleVersion: calculation.ruleVersion,
    };
  } catch (error) {
    return {
      ...errorBase,
      status: "ERROR",
      reason: "ENTRADA_INVALIDA",
      explanation: error instanceof Error ? error.message : "No se pudo procesar la fila.",
    };
  }
}

export function rowsToRecords(rows: string[][]): Array<Record<string, string>> {
  if (rows.length < 2) {
    throw new Error("El archivo no contiene filas de datos. Completa la hoja “Captura”; la hoja “Ejemplo” es solo una guía.");
  }
  const headers = rows[0].map((header) => header.trim().toLowerCase());
  validateHeaders(headers);
  return rows.slice(1).map((values) => Object.fromEntries(
    TEMPLATE_HEADERS.map((header) => {
      const index = headers.indexOf(header);
      return [header, index === -1 ? "" : values[index]?.trim() ?? ""];
    }),
  ));
}
