export type DifferenceStatus = "CAMBIO" | "DENTRO_TOLERANCIA" | "SOLO_ARCHIVO_A" | "SOLO_ARCHIVO_B" | "SIN_CAMBIO" | "IMPORTE_INVALIDO";
export type DuplicateHandling = "block" | "sum" | "last" | "separate";
export type NumericFormat = "auto" | "decimal-comma" | "decimal-dot";

export interface PayrollCell { displayText: string; rawValue: string | number | null; }
export type PayrollInputCell = PayrollCell | string | number | null;
export type PayrollInputRow = PayrollInputCell[];
export interface KeyMapping { label: string; keyIndexA: number; keyIndexB: number; }
export interface FieldMapping { label: string; amountIndexA: number; amountIndexB: number; }
export interface Tolerance { kind: "exact" | "absolute" | "percent"; value?: number; }
export interface FieldDifference { label: string; amountA: number | null; amountB: number | null; difference: number | null; percentage: number | null; status: DifferenceStatus; }
export interface DifferenceRow { key: string; fields: FieldDifference[]; maxAbsoluteDifference: number | null; maxPercentage: number | null; maxDifferenceField: string | null; status: DifferenceStatus; }
export interface InvalidKeyRow { rowNumber: number; components: string[]; }
export interface PreviewRow { rowNumber: number; key: string | null; values: Array<number | null>; }
export interface PayrollDataQuality { totalRows: number; completeKeyRows: number; invalidKeyRows: InvalidKeyRow[]; duplicateKeys: string[]; invalidAmounts: number; previews: PreviewRow[]; }
export interface ControlTotal { label: string; totalA: number; totalB: number; difference: number; validValuesA: number; validValuesB: number; }
export interface CompareResult { rows: DifferenceRow[]; duplicateKeysA: string[]; duplicateKeysB: string[]; invalidKeyRowsA: InvalidKeyRow[]; invalidKeyRowsB: InvalidKeyRow[]; qualityA: PayrollDataQuality; qualityB: PayrollDataQuality; controlTotals: ControlTotal[]; blocked: boolean; }
export interface CompareOptions { keyMappings: KeyMapping[]; fields: FieldMapping[]; duplicateHandling?: DuplicateHandling; tolerance?: Tolerance; numericFormatA?: NumericFormat; numericFormatB?: NumericFormat; }

interface IndexedRow { key: string; values: (number | null)[]; }
interface GroupedRows { values: Map<string, IndexedRow[]>; quality: PayrollDataQuality; totals: Array<{ total: number; validValues: number }>; }

function normalizeText(value: string): string { return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("es"); }
function round(value: number): number { return Number(value.toFixed(6)); }
function cellDisplayText(value: PayrollInputCell): string { return value == null ? "" : typeof value === "object" ? value.displayText : String(value); }
function cellRawValue(value: PayrollInputCell): string | number | null { return value == null ? null : typeof value === "object" ? value.rawValue : value; }

export function normalizeEmployeeKey(value: string): string { return value.normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleUpperCase("es"); }
export function isAmbiguousPayrollAmount(raw: string): boolean {
  const value = raw.trim().replace(/[()\s\u00a0]/g, "").replace(/[^\d.,+-]/g, "");
  if (!value || !/\d/.test(value)) return false;
  const separators = value.match(/[.,]/g) ?? [];
  return separators.length === 1 && value.slice(value.lastIndexOf(separators[0]) + 1).length === 3;
}

export function parsePayrollAmount(raw: string, numericFormat: NumericFormat = "auto"): number | null {
  let value = raw.trim();
  if (!value) return null;
  const negative = /^\(.*\)$/.test(value);
  value = value.replace(/[()\s\u00a0]/g, "").replace(/[^\d.,+-]/g, "");
  if (!value || !/\d/.test(value)) return null;
  if (numericFormat === "decimal-comma") value = value.replaceAll(".", "").replace(",", ".");
  else if (numericFormat === "decimal-dot") value = value.replaceAll(",", "");
  else {
    const comma = value.lastIndexOf(","); const dot = value.lastIndexOf(".");
    if (comma >= 0 && dot >= 0) { const decimal = comma > dot ? "," : "."; value = value.replaceAll(decimal === "," ? "." : ",", "").replace(decimal, "."); }
    else {
      const separator = comma >= 0 ? "," : dot >= 0 ? "." : "";
      if (separator) { const parts = value.split(separator); const last = parts.at(-1) ?? ""; if (last.length === 3 && parts.length === 2) return null; value = last.length === 3 && parts.length > 2 ? parts.join("") : `${parts.slice(0, -1).join("")}.${last}`; }
    }
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? negative ? -Math.abs(parsed) : parsed : null;
}

export function parsePayrollCellAmount(value: PayrollInputCell, numericFormat: NumericFormat = "auto"): number | null {
  const raw = cellRawValue(value);
  return typeof raw === "number" ? Number.isFinite(raw) ? raw : null : raw == null ? null : parsePayrollAmount(raw, numericFormat);
}

function makeKey(row: PayrollInputRow, mappings: KeyMapping[], side: "A" | "B") {
  const components = mappings.map((mapping) => normalizeEmployeeKey(cellDisplayText(row[side === "A" ? mapping.keyIndexA : mapping.keyIndexB])));
  return { components, key: components.every(Boolean) ? components.join(" | ") : null };
}

function groupRows(rows: PayrollInputRow[], keyMappings: KeyMapping[], fields: FieldMapping[], side: "A" | "B", numericFormat: NumericFormat): GroupedRows {
  const values = new Map<string, IndexedRow[]>();
  const invalidKeyRows: InvalidKeyRow[] = [];
  const previews: PreviewRow[] = [];
  const totals = fields.map(() => ({ total: 0, validValues: 0 }));
  let completeKeyRows = 0; let invalidAmounts = 0;
  rows.forEach((row, rowIndex) => {
    const { key, components } = makeKey(row, keyMappings, side);
    const parsed = fields.map((field, fieldIndex) => {
      const value = parsePayrollCellAmount(row[side === "A" ? field.amountIndexA : field.amountIndexB], numericFormat);
      if (value == null) invalidAmounts += 1; else { totals[fieldIndex].total += value; totals[fieldIndex].validValues += 1; }
      return value;
    });
    if (previews.length < 10) previews.push({ rowNumber: rowIndex + 1, key, values: parsed });
    if (!key) { invalidKeyRows.push({ rowNumber: rowIndex + 1, components }); return; }
    completeKeyRows += 1;
    const existing = values.get(key) ?? [];
    existing.push({ key, values: parsed }); values.set(key, existing);
  });
  const duplicateKeys = [...values.entries()].filter(([, indexed]) => indexed.length > 1).map(([key]) => key).sort((a, b) => a.localeCompare(b, "es"));
  return { values, totals, quality: { totalRows: rows.length, completeKeyRows, invalidKeyRows, duplicateKeys, invalidAmounts, previews } };
}

function aggregate(rows: IndexedRow[], handling: Exclude<DuplicateHandling, "block">, separateKey: boolean): IndexedRow[] {
  if (handling === "separate") return rows.map((row, index) => ({ ...row, key: separateKey ? `${row.key} · ${index + 1}` : row.key }));
  if (handling === "last") return [rows.at(-1)!];
  return [{ key: rows[0].key, values: rows[0].values.map((_, fieldIndex) => { const amounts = rows.map((row) => row.values[fieldIndex]); return amounts.some((amount) => amount == null) ? null : round(amounts.reduce<number>((sum, amount) => sum + amount!, 0)); }) }];
}
function flatten(grouped: Map<string, IndexedRow[]>, handling: Exclude<DuplicateHandling, "block">, separateKeys: Set<string>) { const flattened = new Map<string, IndexedRow>(); for (const [key, rows] of grouped) for (const row of aggregate(rows, handling, separateKeys.has(key))) flattened.set(row.key, row); return flattened; }
function fieldStatus(amountA: number | null, amountB: number | null, tolerance: Tolerance): DifferenceStatus { if (amountA == null || amountB == null) return "IMPORTE_INVALIDO"; const difference = Math.abs(amountB - amountA); if (difference === 0) return "SIN_CAMBIO"; if (tolerance.kind === "absolute" && difference <= (tolerance.value ?? 0) + Number.EPSILON * 100) return "DENTRO_TOLERANCIA"; if (tolerance.kind === "percent" && amountA !== 0 && (difference / Math.abs(amountA)) * 100 <= (tolerance.value ?? 0) + Number.EPSILON * 100) return "DENTRO_TOLERANCIA"; return "CAMBIO"; }
function rowStatus(fields: FieldDifference[], hasA: boolean, hasB: boolean): DifferenceStatus { if (!hasA) return "SOLO_ARCHIVO_B"; if (!hasB) return "SOLO_ARCHIVO_A"; if (fields.some((field) => field.status === "IMPORTE_INVALIDO")) return "IMPORTE_INVALIDO"; if (fields.some((field) => field.status === "CAMBIO")) return "CAMBIO"; if (fields.some((field) => field.status === "DENTRO_TOLERANCIA")) return "DENTRO_TOLERANCIA"; return "SIN_CAMBIO"; }

export function comparePayrollRows(rowsA: PayrollInputRow[], rowsB: PayrollInputRow[], options: CompareOptions): CompareResult {
  const duplicateHandling = options.duplicateHandling ?? "block"; const tolerance = options.tolerance ?? { kind: "exact" };
  const a = groupRows(rowsA, options.keyMappings, options.fields, "A", options.numericFormatA ?? "auto");
  const b = groupRows(rowsB, options.keyMappings, options.fields, "B", options.numericFormatB ?? "auto");
  const invalidKeyRowsA = a.quality.invalidKeyRows; const invalidKeyRowsB = b.quality.invalidKeyRows;
  const duplicateKeysA = a.quality.duplicateKeys; const duplicateKeysB = b.quality.duplicateKeys;
  const controlTotals = options.fields.map((field, index) => ({ label: field.label, totalA: round(a.totals[index].total), totalB: round(b.totals[index].total), difference: round(b.totals[index].total - a.totals[index].total), validValuesA: a.totals[index].validValues, validValuesB: b.totals[index].validValues }));
  if (invalidKeyRowsA.length || invalidKeyRowsB.length || duplicateHandling === "block" && (duplicateKeysA.length || duplicateKeysB.length)) return { rows: [], duplicateKeysA, duplicateKeysB, invalidKeyRowsA, invalidKeyRowsB, qualityA: a.quality, qualityB: b.quality, controlTotals, blocked: true };
  const separateKeys = new Set([...duplicateKeysA, ...duplicateKeysB]); const valuesA = flatten(a.values, duplicateHandling === "block" ? "last" : duplicateHandling, separateKeys); const valuesB = flatten(b.values, duplicateHandling === "block" ? "last" : duplicateHandling, separateKeys);
  const keys = [...new Set([...valuesA.keys(), ...valuesB.keys()])].sort((left, right) => left.localeCompare(right, "es"));
  const rows = keys.map<DifferenceRow>((key) => {
    const entryA = valuesA.get(key); const entryB = valuesB.get(key); const hasA = entryA != null; const hasB = entryB != null;
    const fields = options.fields.map<FieldDifference>((field, index) => { const amountA = entryA?.values[index] ?? null; const amountB = entryB?.values[index] ?? null; const difference = amountA == null || amountB == null ? null : round(amountB - amountA); const percentage = difference == null || amountA == null || amountA === 0 ? null : round((difference / Math.abs(amountA)) * 100); return { label: field.label, amountA, amountB, difference, percentage, status: fieldStatus(amountA, amountB, tolerance) }; });
    const largestField = fields.filter((field) => field.difference != null).sort((left, right) => Math.abs(right.difference!) - Math.abs(left.difference!))[0];
    const differences = fields.map((field) => field.difference == null ? null : Math.abs(field.difference)).filter((value): value is number => value != null); const percentages = fields.map((field) => field.percentage == null ? null : Math.abs(field.percentage)).filter((value): value is number => value != null);
    return { key, fields, maxAbsoluteDifference: differences.length ? Math.max(...differences) : null, maxPercentage: percentages.length ? Math.max(...percentages) : null, maxDifferenceField: largestField?.label ?? null, status: rowStatus(fields, hasA, hasB) };
  });
  return { rows, duplicateKeysA, duplicateKeysB, invalidKeyRowsA, invalidKeyRowsB, qualityA: a.quality, qualityB: b.quality, controlTotals, blocked: false };
}

export function inspectPayrollRows(rows: PayrollInputRow[], keyMappings: KeyMapping[], fields: FieldMapping[], side: "A" | "B", numericFormat: NumericFormat): PayrollDataQuality { return groupRows(rows, keyMappings, fields, side, numericFormat).quality; }
export function findAmbiguousAmountCells(rows: PayrollInputRow[], indices: number[]): boolean { return rows.some((row) => indices.some((index) => { const value = cellRawValue(row[index]); return typeof value === "string" && isAmbiguousPayrollAmount(value); })); }
export function detectColumn(headers: string[], kind: "key" | "amount"): number { const candidates = kind === "key" ? ["empleado", "trabajador", "legajo", "documento", "rut", "cuil", "curp", "id", "codigo", "código"] : ["neto", "liquido", "líquido", "total", "pago", "importe", "remuneracion", "remuneración", "salario", "sueldo", "bruto", "bono", "deduccion", "deducción", "isr", "imss", "cuota", "horas", "hora"]; const normalized = headers.map(normalizeText); return normalized.findIndex((header) => candidates.some((candidate) => header.includes(normalizeText(candidate)))); }
