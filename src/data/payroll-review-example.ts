import { comparePayrollRows, type CompareOptions, type PayrollInputRow } from "../lib/payroll-compare";

// Datos ficticios públicos; nunca representan una nómina real.
export const EXAMPLE_ROWS_A: PayrollInputRow[] = [["FICT-001", 1000], ["FICT-002", 100], ["FICT-003", 0]];
export const EXAMPLE_ROWS_B: PayrollInputRow[] = [["FICT-001", 1010], ["FICT-002", 100.01], ["FICT-003", 100]];
export const EXAMPLE_OPTIONS: CompareOptions = {
  keyMappings: [{ label: "Referencia", keyIndexA: 0, keyIndexB: 0 }],
  fields: [{ label: "Neto", amountIndexA: 1, amountIndexB: 1, decimals: 2, unit: "amount", currency: "unspecified" }],
  numericFormatA: "decimal-dot",
  numericFormatB: "decimal-dot",
  tolerance: { kind: "absolute", value: 0.02 },
};
export const PAYROLL_REVIEW_EXAMPLE = comparePayrollRows(EXAMPLE_ROWS_A, EXAMPLE_ROWS_B, EXAMPLE_OPTIONS);
export const DUPLICATE_EXAMPLE_A: PayrollInputRow[] = [["FICT-DUP", 100], ["FICT-DUP", 50]];
export const DUPLICATE_EXAMPLE_B: PayrollInputRow[] = [["FICT-DUP", 50]];
