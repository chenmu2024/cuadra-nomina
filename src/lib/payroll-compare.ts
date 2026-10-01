export type DifferenceStatus = "CAMBIO" | "DENTRO_TOLERANCIA" | "SOLO_ARCHIVO_A" | "SOLO_ARCHIVO_B" | "SIN_CAMBIO" | "IMPORTE_INVALIDO";
// Solo cambia cuando se modifica la semántica del resultado de comparación.
export const PAYROLL_COMPARE_VERSION = "PAYROLL-COMPARE-2026-10-1";
export type DuplicateHandling = "block" | "sum" | "last" | "separate";
export type NumericFormat = "auto" | "decimal-comma" | "decimal-dot";
export type BlankPolicy = "review" | "zero";
export type FieldUnit = "amount" | "hours" | "factor" | "quantity";
export type CurrencyCode = "MXN" | "EUR" | "COP" | "ARS" | "PEN" | "CLP" | "USD" | "other" | "unspecified";
export type SeverityReason = "ZERO_BASE" | "PERCENTAGE" | "ABSOLUTE" | null;
export type PayrollHeaderSemantic = "employee_id" | "rfc" | "curp" | "rut" | "cuil" | "net" | "gross" | "isr" | "imss" | "bonus" | "hours" | "factor" | "quantity";

export const PAYROLL_HEADER_ALIASES = {
  key: ["empleado", "id empleado", "codigo empleado", "trabajador", "id trabajador", "legajo", "documento", "rut", "rfc", "cuil", "curp", "id", "codigo"],
  amount: ["neto", "neto a pagar", "pago neto", "liquido", "liquido a pagar", "total neto", "total", "importe", "remuneracion", "salario", "sueldo", "bruto", "salario bruto", "sueldo bruto", "total devengado", "devengado", "bono", "deduccion", "isr", "imss", "cuota", "horas", "horas trabajadas", "factor", "factor de integracion", "cantidad"],
} as const;

// Los alias genéricos solo sirven como una pista: no seleccionan una columna por sí solos.
export const PAYROLL_HEADER_ALIAS_SCORES = {
  key: { "id empleado": 100, "codigo empleado": 100, "id trabajador": 100, empleado: 90, trabajador: 90, legajo: 90, rut: 90, rfc: 90, cuil: 90, curp: 90, id: 80, codigo: 40, documento: 40 },
  amount: { "neto a pagar": 100, "pago neto": 100, "liquido a pagar": 100, "total neto": 100, "salario bruto": 100, "sueldo bruto": 100, "total devengado": 100, "factor de integracion": 100, neto: 90, liquido: 90, bruto: 90, devengado: 90, isr: 90, imss: 90, horas: 90, "horas trabajadas": 90, factor: 90, cantidad: 90, bono: 80, deduccion: 80, total: 40, importe: 40, remuneracion: 40, salario: 40, sueldo: 40, cuota: 40 },
} as const;

export interface PayrollCell { displayText: string; rawValue: string | number | null; }
export type PayrollInputCell = PayrollCell | string | number | null;
export type PayrollInputRow = PayrollInputCell[] & { sourceRowNumber?: number };
export interface KeyMapping { label: string; keyIndexA: number; keyIndexB: number; }
export interface FieldMapping { label: string; amountIndexA: number; amountIndexB: number; decimals?: number; unit?: FieldUnit; currency?: CurrencyCode; blankPolicy?: BlankPolicy; tolerance?: Tolerance; }
export interface Tolerance { kind: "exact" | "absolute" | "percent"; value?: number; }
export interface FieldDifference { label: string; decimals: number; unit: FieldUnit; currency: CurrencyCode; amountA: number | null; amountB: number | null; difference: number | null; percentage: number | null; zeroBaseChange: boolean; status: DifferenceStatus; }
export interface DifferenceRow { key: string; fields: FieldDifference[]; sourceRowsA: number[]; sourceRowsB: number[]; maxAbsoluteDifference: number | null; maxPercentage: number | null; maxDifferenceField: string | null; hasZeroBaseChange: boolean; severityField: string | null; severityReason: SeverityReason; severityValue: number | null; status: DifferenceStatus; }
export interface DifferenceHighlight { field: string | null; reason: SeverityReason; value: number | null; }
export interface InvalidKeyRow { rowNumber: number; components: string[]; }
export interface PreviewRow { rowNumber: number; key: string | null; values: Array<number | null>; }
export interface PayrollDataQuality { totalRows: number; completeKeyRows: number; invalidKeyRows: InvalidKeyRow[]; duplicateKeys: string[]; invalidAmounts: number; previews: PreviewRow[]; }
export interface ControlTotal { label: string; decimals: number; unit: FieldUnit; currency: CurrencyCode; totalA: number; totalB: number; difference: number; validValuesA: number; validValuesB: number; }
export interface CompareResult { rows: DifferenceRow[]; duplicateKeysA: string[]; duplicateKeysB: string[]; invalidKeyRowsA: InvalidKeyRow[]; invalidKeyRowsB: InvalidKeyRow[]; qualityA: PayrollDataQuality; qualityB: PayrollDataQuality; controlTotals: ControlTotal[]; blocked: boolean; }
export interface CompareOptions { keyMappings: KeyMapping[]; fields: FieldMapping[]; duplicateHandling?: DuplicateHandling; tolerance?: Tolerance; numericFormatA?: NumericFormat; numericFormatB?: NumericFormat; }

interface IndexedRow { key: string; values: (number | null)[]; sourceRows: number[]; }
interface GroupedRows { values: Map<string, IndexedRow[]>; quality: PayrollDataQuality; totals: Array<{ total: number; validValues: number }>; }

function normalizeText(value: string): string { return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("es"); }
function headerTokens(value: string): string[] { return normalizeText(value).replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(/\s+/).filter(Boolean); }
function normalizedHeader(value: string): string { return headerTokens(value).join(" "); }
export function matchesPayrollAlias(header: string, alias: string): boolean {
  const headerWords = headerTokens(header); const aliasWords = headerTokens(alias);
  return aliasWords.length > 0 && aliasWords.every((word) => headerWords.includes(word));
}

const KEY_SEMANTICS: Record<Extract<PayrollHeaderSemantic, "employee_id" | "rfc" | "curp" | "rut" | "cuil">, readonly string[]> = {
  employee_id: ["id empleado", "empleado id", "codigo empleado", "id trabajador", "trabajador id", "codigo trabajador", "legajo", "numero empleado"],
  rfc: ["rfc"],
  curp: ["curp"],
  rut: ["rut"],
  cuil: ["cuil"],
};

const FIELD_SEMANTICS: Record<Extract<PayrollHeaderSemantic, "net" | "gross" | "isr" | "imss" | "bonus" | "hours" | "factor" | "quantity">, readonly string[]> = {
  net: ["neto", "neto a pagar", "pago neto", "liquido", "liquido a pagar", "total neto"],
  gross: ["bruto", "salario bruto", "sueldo bruto", "total devengado", "devengado"],
  isr: ["isr"],
  imss: ["imss"],
  bonus: ["bono", "bonificacion"],
  hours: ["horas", "horas trabajadas", "horas ordinarias"],
  factor: ["factor", "factor de integracion", "factor integracion"],
  quantity: ["cantidad"],
};

export function payrollHeaderSemantic(header: string, kind: "key" | "field"): PayrollHeaderSemantic | null {
  const normalized = normalizedHeader(header);
  const groups = kind === "key" ? KEY_SEMANTICS : FIELD_SEMANTICS;
  for (const [semantic, aliases] of Object.entries(groups)) {
    if (aliases.includes(normalized)) return semantic as PayrollHeaderSemantic;
  }
  return null;
}

export function inferPayrollFieldUnit(headerA: string, headerB?: string): FieldUnit | null {
  const unit = (header: string): FieldUnit => {
    const semantic = payrollHeaderSemantic(header, "field");
    if (semantic === "hours") return "hours";
    if (semantic === "factor") return "factor";
    if (semantic === "quantity") return "quantity";
    return "amount";
  };
  const inferredA = unit(headerA);
  if (headerB == null) return inferredA;
  const inferredB = unit(headerB);
  return inferredA === inferredB ? inferredA : null;
}

function knownExactHeader(header: string, kind: "key" | "field"): boolean {
  const normalized = normalizedHeader(header);
  const aliases = kind === "key" ? PAYROLL_HEADER_ALIASES.key : PAYROLL_HEADER_ALIASES.amount;
  return aliases.some((alias) => normalizedHeader(alias) === normalized);
}

function uniqueHeaderPairs(headersA: string[], headersB: string[], kind: "key" | "field"): Array<{ indexA: number; indexB: number }> {
  const usedA = new Set<number>(); const usedB = new Set<number>(); const pairs: Array<{ indexA: number; indexB: number }> = [];
  headersA.forEach((headerA, indexA) => {
    const normalized = normalizedHeader(headerA);
    const matchesA = headersA.filter((header) => normalizedHeader(header) === normalized).length;
    const matchesB = headersB.flatMap((header, index) => normalizedHeader(header) === normalized ? [index] : []);
    if (knownExactHeader(headerA, kind) && matchesA === 1 && matchesB.length === 1 && knownExactHeader(headersB[matchesB[0]], kind)) {
      pairs.push({ indexA, indexB: matchesB[0] }); usedA.add(indexA); usedB.add(matchesB[0]);
    }
  });
  const semantics = kind === "key" ? Object.keys(KEY_SEMANTICS) : Object.keys(FIELD_SEMANTICS);
  for (const semantic of semantics) {
    const candidatesA = headersA.flatMap((header, index) => !usedA.has(index) && payrollHeaderSemantic(header, kind) === semantic ? [index] : []);
    const candidatesB = headersB.flatMap((header, index) => !usedB.has(index) && payrollHeaderSemantic(header, kind) === semantic ? [index] : []);
    if (candidatesA.length !== 1 || candidatesB.length !== 1) continue;
    if (kind === "field" && inferPayrollFieldUnit(headersA[candidatesA[0]], headersB[candidatesB[0]]) == null) continue;
    pairs.push({ indexA: candidatesA[0], indexB: candidatesB[0] }); usedA.add(candidatesA[0]); usedB.add(candidatesB[0]);
  }
  return pairs;
}

export function suggestPayrollKeyMappings(headersA: string[], headersB: string[]): KeyMapping[] {
  return uniqueHeaderPairs(headersA, headersB, "key").map(({ indexA, indexB }) => ({ label: headersA[indexA], keyIndexA: indexA, keyIndexB: indexB }));
}

export function suggestPayrollFieldMappings(headersA: string[], headersB: string[]): FieldMapping[] {
  return uniqueHeaderPairs(headersA, headersB, "field").map(({ indexA, indexB }) => ({ label: headersA[indexA], amountIndexA: indexA, amountIndexB: indexB, unit: inferPayrollFieldUnit(headersA[indexA], headersB[indexB]) ?? "amount", currency: "unspecified" }));
}

export function parseToleranceInput(kind: Tolerance["kind"], rawValue: string): Tolerance | null {
  if (kind === "exact") return { kind: "exact" };
  if (!rawValue.trim()) return null;
  const value = Number(rawValue);
  return Number.isFinite(value) && value >= 0 ? { kind, value } : null;
}
export function scorePayrollHeaderAlias(header: string, kind: "key" | "amount"): number {
  return Math.max(0, ...PAYROLL_HEADER_ALIASES[kind].map((alias) => matchesPayrollAlias(header, alias) ? PAYROLL_HEADER_ALIAS_SCORES[kind][alias as keyof typeof PAYROLL_HEADER_ALIAS_SCORES[typeof kind]] : 0));
}
export function comparisonDimension(field: Pick<FieldMapping, "unit" | "currency">): string {
  const unit = field.unit ?? "amount";
  return unit === "amount" ? `amount:${field.currency ?? "unspecified"}` : unit;
}
function round(value: number): number { return Number(value.toFixed(6)); }
function cellDisplayText(value: PayrollInputCell): string { return value == null ? "" : typeof value === "object" ? value.displayText : String(value); }
function cellRawValue(value: PayrollInputCell): string | number | null { return value == null ? null : typeof value === "object" ? value.rawValue : value; }
function sourceRowNumber(row: PayrollInputRow, rowIndex: number): number { return row.sourceRowNumber ?? rowIndex + 1; }
function fieldDecimals(field: FieldMapping): number { return Math.min(6, Math.max(0, Math.trunc(field.decimals ?? 2))); }
function fieldUnit(field: FieldMapping): FieldUnit { return field.unit ?? "amount"; }
function fieldCurrency(field: FieldMapping): CurrencyCode { return field.unit === "amount" ? field.currency ?? "unspecified" : "unspecified"; }
function isBlankCell(value: PayrollInputCell): boolean { return cellDisplayText(value).trim() === ""; }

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

export function parsePayrollCellAmount(value: PayrollInputCell, numericFormat: NumericFormat = "auto", blankPolicy: BlankPolicy = "review"): number | null {
  if (blankPolicy === "zero" && isBlankCell(value)) return 0;
  const raw = cellRawValue(value);
  return typeof raw === "number" ? Number.isFinite(raw) ? raw : null : raw == null ? null : parsePayrollAmount(raw, numericFormat);
}

function makeKey(row: PayrollInputRow, mappings: KeyMapping[], side: "A" | "B") {
  const components = mappings.map((mapping) => normalizeEmployeeKey(cellDisplayText(row[side === "A" ? mapping.keyIndexA : mapping.keyIndexB])));
  return { components, key: components.every(Boolean) ? components.map((component) => /[|·"\\]/.test(component) ? JSON.stringify(component) : component).join(" | ") : null };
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
      const value = parsePayrollCellAmount(row[side === "A" ? field.amountIndexA : field.amountIndexB], numericFormat, field.blankPolicy);
      if (value == null) invalidAmounts += 1; else { totals[fieldIndex].total += value; totals[fieldIndex].validValues += 1; }
      return value;
    });
    const rowNumber = sourceRowNumber(row, rowIndex);
    if (previews.length < 10) previews.push({ rowNumber, key, values: parsed });
    if (!key) { invalidKeyRows.push({ rowNumber, components }); return; }
    completeKeyRows += 1;
    const identity = JSON.stringify(components);
    const existing = values.get(identity) ?? [];
    existing.push({ key, values: parsed, sourceRows: [rowNumber] }); values.set(identity, existing);
  });
  const duplicateKeys = [...values.values()].filter((indexed) => indexed.length > 1).map((indexed) => indexed[0].key).sort((a, b) => a.localeCompare(b, "es"));
  return { values, totals, quality: { totalRows: rows.length, completeKeyRows, invalidKeyRows, duplicateKeys, invalidAmounts, previews } };
}

function aggregate(rows: IndexedRow[], handling: Exclude<DuplicateHandling, "block">, separateKey: boolean): IndexedRow[] {
  if (handling === "separate") return rows.map((row, index) => ({ ...row, key: separateKey ? `${row.key} · ${index + 1}` : row.key }));
  if (handling === "last") return [rows.at(-1)!];
  return [{ key: rows[0].key, sourceRows: rows.flatMap((row) => row.sourceRows), values: rows[0].values.map((_, fieldIndex) => { const amounts = rows.map((row) => row.values[fieldIndex]); return amounts.some((amount) => amount == null) ? null : round(amounts.reduce<number>((sum, amount) => sum + amount!, 0)); }) }];
}
function flatten(grouped: Map<string, IndexedRow[]>, handling: Exclude<DuplicateHandling, "block">, separateKeys: Set<string>) {
  const flattened = new Map<string, IndexedRow>();
  for (const [identity, rows] of grouped) {
    const separate = handling === "separate" && separateKeys.has(identity);
    aggregate(rows, handling, separate).forEach((row, index) => flattened.set(JSON.stringify([identity, separate ? index : null]), row));
  }
  return flattened;
}
function controlTotals(fields: FieldMapping[], valuesA: Map<string, IndexedRow>, valuesB: Map<string, IndexedRow>): ControlTotal[] {
  return fields.map((field, index) => {
    const validA = [...valuesA.values()].map((row) => row.values[index]).filter((value): value is number => value != null);
    const validB = [...valuesB.values()].map((row) => row.values[index]).filter((value): value is number => value != null);
    const totalA = round(validA.reduce((sum, value) => sum + value, 0));
    const totalB = round(validB.reduce((sum, value) => sum + value, 0));
    return { label: field.label, decimals: fieldDecimals(field), unit: fieldUnit(field), currency: fieldCurrency(field), totalA, totalB, difference: round(totalB - totalA), validValuesA: validA.length, validValuesB: validB.length };
  });
}
function fieldStatus(amountA: number | null, amountB: number | null, tolerance: Tolerance): DifferenceStatus { if (amountA == null || amountB == null) return "IMPORTE_INVALIDO"; const difference = Math.abs(amountB - amountA); if (difference === 0) return "SIN_CAMBIO"; if (tolerance.kind === "absolute" && difference <= (tolerance.value ?? 0) + Number.EPSILON * 100) return "DENTRO_TOLERANCIA"; if (tolerance.kind === "percent" && amountA !== 0 && (difference / Math.abs(amountA)) * 100 <= (tolerance.value ?? 0) + Number.EPSILON * 100) return "DENTRO_TOLERANCIA"; return "CAMBIO"; }
function rowStatus(fields: FieldDifference[], hasA: boolean, hasB: boolean): DifferenceStatus { if (!hasA) return "SOLO_ARCHIVO_B"; if (!hasB) return "SOLO_ARCHIVO_A"; if (fields.some((field) => field.status === "IMPORTE_INVALIDO")) return "IMPORTE_INVALIDO"; if (fields.some((field) => field.status === "CAMBIO")) return "CAMBIO"; if (fields.some((field) => field.status === "DENTRO_TOLERANCIA")) return "DENTRO_TOLERANCIA"; return "SIN_CAMBIO"; }

function duplicateLabel(labels: string[]): string | null { const seen = new Set<string>(); return labels.map(normalizeText).find((label) => label && (seen.has(label) || !seen.add(label))) ?? null; }
function repeatedIndex(indices: number[]): boolean { return new Set(indices).size !== indices.length; }
export function validatePayrollMappings(keyMappings: KeyMapping[], fields: FieldMapping[]): string | null {
  if (duplicateLabel(keyMappings.map((mapping) => mapping.label))) return "Cada componente de clave debe tener un nombre único.";
  if (duplicateLabel(fields.map((field) => field.label))) return "Cada campo a comparar debe tener un nombre único.";
  if (repeatedIndex(keyMappings.map((mapping) => mapping.keyIndexA)) || repeatedIndex(keyMappings.map((mapping) => mapping.keyIndexB))) return "Una columna no puede repetirse dentro de la clave.";
  if (repeatedIndex(fields.map((field) => field.amountIndexA)) || repeatedIndex(fields.map((field) => field.amountIndexB))) return "Una columna de importe no puede compararse dos veces.";
  return null;
}

export function comparePayrollRows(rowsA: PayrollInputRow[], rowsB: PayrollInputRow[], options: CompareOptions): CompareResult {
  const duplicateHandling = options.duplicateHandling ?? "block"; const tolerance = options.tolerance ?? { kind: "exact" };
  const a = groupRows(rowsA, options.keyMappings, options.fields, "A", options.numericFormatA ?? "auto");
  const b = groupRows(rowsB, options.keyMappings, options.fields, "B", options.numericFormatB ?? "auto");
  const invalidKeyRowsA = a.quality.invalidKeyRows; const invalidKeyRowsB = b.quality.invalidKeyRows;
  const duplicateKeysA = a.quality.duplicateKeys; const duplicateKeysB = b.quality.duplicateKeys;
  const rawControlTotals = options.fields.map((field, index) => ({ label: field.label, decimals: fieldDecimals(field), unit: fieldUnit(field), currency: fieldCurrency(field), totalA: round(a.totals[index].total), totalB: round(b.totals[index].total), difference: round(b.totals[index].total - a.totals[index].total), validValuesA: a.totals[index].validValues, validValuesB: b.totals[index].validValues }));
  if (invalidKeyRowsA.length || invalidKeyRowsB.length || duplicateHandling === "block" && (duplicateKeysA.length || duplicateKeysB.length)) return { rows: [], duplicateKeysA, duplicateKeysB, invalidKeyRowsA, invalidKeyRowsB, qualityA: a.quality, qualityB: b.quality, controlTotals: rawControlTotals, blocked: true };
  const separateKeys = new Set([...a.values, ...b.values].filter(([, entries]) => entries.length > 1).map(([identity]) => identity)); const valuesA = flatten(a.values, duplicateHandling === "block" ? "last" : duplicateHandling, separateKeys); const valuesB = flatten(b.values, duplicateHandling === "block" ? "last" : duplicateHandling, separateKeys);
  const effectiveControlTotals = controlTotals(options.fields, valuesA, valuesB);
  const keys = [...new Set([...valuesA.keys(), ...valuesB.keys()])].sort((left, right) => (valuesA.get(left) ?? valuesB.get(left))!.key.localeCompare((valuesA.get(right) ?? valuesB.get(right))!.key, "es"));
  const rows = keys.map<DifferenceRow>((key) => {
    const entryA = valuesA.get(key); const entryB = valuesB.get(key); const hasA = entryA != null; const hasB = entryB != null;
    const fields = options.fields.map<FieldDifference>((field, index) => { const amountA = entryA?.values[index] ?? null; const amountB = entryB?.values[index] ?? null; const difference = amountA == null || amountB == null ? null : round(amountB - amountA); const percentage = difference == null || amountA == null || amountA === 0 ? null : round((difference / Math.abs(amountA)) * 100); const zeroBaseChange = amountA === 0 && amountB != null && amountB !== 0; return { label: field.label, decimals: fieldDecimals(field), unit: fieldUnit(field), currency: fieldCurrency(field), amountA, amountB, difference, percentage, zeroBaseChange, status: fieldStatus(amountA, amountB, field.tolerance ?? tolerance) }; });
    const largestField = fields.filter((field) => field.difference != null).sort((left, right) => Math.abs(right.difference!) - Math.abs(left.difference!))[0];
    const differences = fields.map((field) => field.difference == null ? null : Math.abs(field.difference)).filter((value): value is number => value != null); const percentages = fields.map((field) => field.percentage == null ? null : Math.abs(field.percentage)).filter((value): value is number => value != null);
    const zeroBaseField = fields.filter((field) => field.zeroBaseChange).sort((left, right) => Math.abs(right.difference ?? 0) - Math.abs(left.difference ?? 0))[0];
    const percentageField = fields.filter((field) => field.percentage != null).sort((left, right) => Math.abs(right.percentage!) - Math.abs(left.percentage!))[0];
    const severityField = zeroBaseField ?? percentageField ?? largestField;
    const severityReason: SeverityReason = zeroBaseField ? "ZERO_BASE" : percentageField ? "PERCENTAGE" : largestField ? "ABSOLUTE" : null;
    const severityValue = severityReason === "PERCENTAGE" ? Math.abs(percentageField!.percentage!) : severityField?.difference == null ? null : Math.abs(severityField.difference);
    return { key: (entryA ?? entryB)!.key, fields, sourceRowsA: entryA?.sourceRows ?? [], sourceRowsB: entryB?.sourceRows ?? [], maxAbsoluteDifference: differences.length ? Math.max(...differences) : null, maxPercentage: percentages.length ? Math.max(...percentages) : null, maxDifferenceField: largestField?.label ?? null, hasZeroBaseChange: fields.some((field) => field.zeroBaseChange), severityField: severityField?.label ?? null, severityReason, severityValue, status: rowStatus(fields, hasA, hasB) };
  });
  return { rows, duplicateKeysA, duplicateKeysB, invalidKeyRowsA, invalidKeyRowsB, qualityA: a.quality, qualityB: b.quality, controlTotals: effectiveControlTotals, blocked: false };
}

export function compareDifferenceSeverity(left: DifferenceRow, right: DifferenceRow): number {
  const rank = (row: DifferenceRow) => row.severityReason === "ZERO_BASE" ? 3 : row.severityReason === "PERCENTAGE" ? 2 : row.severityReason === "ABSOLUTE" ? 1 : 0;
  const reason = rank(right) - rank(left);
  return reason || (right.severityValue ?? -1) - (left.severityValue ?? -1);
}

export function differenceHighlight(row: DifferenceRow, hasMixedDimensions: boolean): DifferenceHighlight {
  return hasMixedDimensions
    ? { field: row.severityField, reason: row.severityReason, value: row.severityValue }
    : { field: row.maxDifferenceField, reason: row.maxDifferenceField ? "ABSOLUTE" : null, value: row.maxAbsoluteDifference };
}

export function controlTotalPartialState(result: CompareResult, fieldIndex: number): { isPartialA: boolean; isPartialB: boolean } {
  return {
    isPartialA: result.rows.some((row) => row.sourceRowsA.length > 0 && row.fields[fieldIndex]?.amountA == null),
    isPartialB: result.rows.some((row) => row.sourceRowsB.length > 0 && row.fields[fieldIndex]?.amountB == null),
  };
}

export function inspectPayrollRows(rows: PayrollInputRow[], keyMappings: KeyMapping[], fields: FieldMapping[], side: "A" | "B", numericFormat: NumericFormat): PayrollDataQuality { return groupRows(rows, keyMappings, fields, side, numericFormat).quality; }
export function findAmbiguousAmountCells(rows: PayrollInputRow[], indices: number[]): boolean { return rows.some((row) => indices.some((index) => { const value = cellRawValue(row[index]); return typeof value === "string" && isAmbiguousPayrollAmount(value); })); }
export function detectColumn(headers: string[], kind: "key" | "amount"): number {
  const scored = headers.map((header, index) => ({ index, score: scorePayrollHeaderAlias(header, kind) }));
  const highest = Math.max(0, ...scored.map((candidate) => candidate.score));
  const winners = scored.filter((candidate) => candidate.score === highest);
  return highest >= 80 && winners.length === 1 ? winners[0].index : -1;
}

export function suggestPayrollHeaderRow(rows: PayrollInputRow[], maximumRows = 20): number | null {
  const scored = rows.slice(0, maximumRows).map((row, index) => {
    const values = row.map((cell) => cellDisplayText(cell).trim()).filter(Boolean);
    const textValues = values.filter((value) => !/^[-+]?\d+(?:[.,]\d+)?$/.test(value));
    const matches = values.map((value) => Math.max(scorePayrollHeaderAlias(value, "key"), scorePayrollHeaderAlias(value, "amount"))).filter((score) => score >= 80);
    const evidence = matches.reduce((total, score) => total + score, 0);
    return { index, score: Math.min(values.length, 8) + Math.round((textValues.length / Math.max(values.length, 1)) * 2) + matches.length * 3 + evidence / 100, matches: matches.length };
  }).filter((candidate) => candidate.matches > 0).sort((left, right) => right.score - left.score || right.matches - left.matches);
  const best = scored[0]; const next = scored[1];
  return best && best.score >= 7 && (!next || best.score >= next.score + 2) ? best.index : null;
}
