export type DifferenceStatus = "CAMBIO" | "DENTRO_TOLERANCIA" | "SOLO_ARCHIVO_A" | "SOLO_ARCHIVO_B" | "SIN_CAMBIO" | "IMPORTE_INVALIDO";
export type DuplicateHandling = "block" | "sum" | "last" | "separate";

export interface FieldMapping {
  label: string;
  amountIndexA: number;
  amountIndexB: number;
}

export interface Tolerance {
  kind: "exact" | "absolute" | "percent";
  value?: number;
}

export interface FieldDifference {
  label: string;
  amountA: number | null;
  amountB: number | null;
  difference: number | null;
  percentage: number | null;
  status: DifferenceStatus;
}

export interface DifferenceRow {
  key: string;
  fields: FieldDifference[];
  maxAbsoluteDifference: number | null;
  maxPercentage: number | null;
  status: DifferenceStatus;
}

export interface CompareResult {
  rows: DifferenceRow[];
  duplicateKeysA: string[];
  duplicateKeysB: string[];
  blocked: boolean;
}

export interface CompareOptions {
  keyIndicesA: number[];
  keyIndicesB: number[];
  fields: FieldMapping[];
  duplicateHandling?: DuplicateHandling;
  tolerance?: Tolerance;
}

interface IndexedRow {
  key: string;
  values: (number | null)[];
}

function normalizeText(value: string): string {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("es");
}

function round(value: number): number {
  return Number(value.toFixed(6));
}

export function normalizeEmployeeKey(value: string): string {
  return value.normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleUpperCase("es");
}

export function parsePayrollAmount(raw: string): number | null {
  let value = raw.trim();
  if (!value) return null;
  const negative = /^\(.*\)$/.test(value);
  value = value.replace(/[()\s\u00a0]/g, "").replace(/[^\d.,+-]/g, "");
  if (!value || !/\d/.test(value)) return null;

  const comma = value.lastIndexOf(",");
  const dot = value.lastIndexOf(".");
  if (comma >= 0 && dot >= 0) {
    const decimal = comma > dot ? "," : ".";
    const thousands = decimal === "," ? "." : ",";
    value = value.replaceAll(thousands, "").replace(decimal, ".");
  } else {
    const separator = comma >= 0 ? "," : dot >= 0 ? "." : "";
    if (separator) {
      const parts = value.split(separator);
      const last = parts.at(-1) ?? "";
      value = last.length === 3 && parts.length > 1
        ? parts.join("")
        : `${parts.slice(0, -1).join("")}.${last}`;
    }
  }

  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return null;
  return negative ? -Math.abs(parsed) : parsed;
}

function makeKey(row: string[], indices: number[]): string {
  return indices.map((index) => normalizeEmployeeKey(row[index] ?? "")).join(" | ");
}

function groupRows(rows: string[][], keyIndices: number[], fieldIndices: number[]): Map<string, IndexedRow[]> {
  const grouped = new Map<string, IndexedRow[]>();
  for (const row of rows) {
    const key = makeKey(row, keyIndices);
    if (!key.replaceAll("|", "").trim()) continue;
    const existing = grouped.get(key) ?? [];
    existing.push({ key, values: fieldIndices.map((index) => parsePayrollAmount(row[index] ?? "")) });
    grouped.set(key, existing);
  }
  return grouped;
}

function duplicateKeys(grouped: Map<string, IndexedRow[]>): string[] {
  return [...grouped.entries()].filter(([, values]) => values.length > 1).map(([key]) => key).sort((a, b) => a.localeCompare(b, "es"));
}

function aggregate(rows: IndexedRow[], handling: Exclude<DuplicateHandling, "block">, separateKey: boolean): IndexedRow[] {
  if (handling === "separate") return rows.map((row, index) => ({ ...row, key: separateKey ? `${row.key} · ${index + 1}` : row.key }));
  if (handling === "last") return [rows.at(-1)!];
  const values = rows[0].values.map((_, fieldIndex) => {
    const amounts = rows.map((row) => row.values[fieldIndex]);
    return amounts.some((amount) => amount == null) ? null : round(amounts.reduce<number>((sum, amount) => sum + amount!, 0));
  });
  return [{ key: rows[0].key, values }];
}

function flatten(grouped: Map<string, IndexedRow[]>, handling: Exclude<DuplicateHandling, "block">, separateKeys: Set<string>): Map<string, IndexedRow> {
  const flattened = new Map<string, IndexedRow>();
  for (const [key, rows] of grouped) {
    for (const row of aggregate(rows, handling, separateKeys.has(key))) flattened.set(row.key, row);
  }
  return flattened;
}

function fieldStatus(amountA: number | null, amountB: number | null, tolerance: Tolerance): FieldDifference["status"] {
  if (amountA == null || amountB == null) return "IMPORTE_INVALIDO";
  const difference = Math.abs(amountB - amountA);
  if (difference === 0) return "SIN_CAMBIO";
  if (tolerance.kind === "absolute" && difference <= (tolerance.value ?? 0) + Number.EPSILON * 100) return "DENTRO_TOLERANCIA";
  if (tolerance.kind === "percent" && amountA !== 0 && (difference / Math.abs(amountA)) * 100 <= (tolerance.value ?? 0) + Number.EPSILON * 100) return "DENTRO_TOLERANCIA";
  return "CAMBIO";
}

function rowStatus(fields: FieldDifference[], hasA: boolean, hasB: boolean): DifferenceStatus {
  if (!hasA) return "SOLO_ARCHIVO_B";
  if (!hasB) return "SOLO_ARCHIVO_A";
  if (fields.some((field) => field.status === "IMPORTE_INVALIDO")) return "IMPORTE_INVALIDO";
  if (fields.some((field) => field.status === "CAMBIO")) return "CAMBIO";
  if (fields.some((field) => field.status === "DENTRO_TOLERANCIA")) return "DENTRO_TOLERANCIA";
  return "SIN_CAMBIO";
}

export function comparePayrollRows(rowsA: string[][], rowsB: string[][], options: CompareOptions): CompareResult {
  const duplicateHandling = options.duplicateHandling ?? "block";
  const tolerance = options.tolerance ?? { kind: "exact" };
  const groupedA = groupRows(rowsA, options.keyIndicesA, options.fields.map((field) => field.amountIndexA));
  const groupedB = groupRows(rowsB, options.keyIndicesB, options.fields.map((field) => field.amountIndexB));
  const duplicateKeysA = duplicateKeys(groupedA);
  const duplicateKeysB = duplicateKeys(groupedB);
  if (duplicateHandling === "block" && (duplicateKeysA.length > 0 || duplicateKeysB.length > 0)) {
    return { rows: [], duplicateKeysA, duplicateKeysB, blocked: true };
  }

  const separateKeys = new Set([...duplicateKeysA, ...duplicateKeysB]);
  const valuesA = flatten(groupedA, duplicateHandling === "block" ? "last" : duplicateHandling, separateKeys);
  const valuesB = flatten(groupedB, duplicateHandling === "block" ? "last" : duplicateHandling, separateKeys);
  const keys = [...new Set([...valuesA.keys(), ...valuesB.keys()])].sort((left, right) => left.localeCompare(right, "es"));
  const rows = keys.map<DifferenceRow>((key) => {
    const entryA = valuesA.get(key);
    const entryB = valuesB.get(key);
    const hasA = entryA != null;
    const hasB = entryB != null;
    const fields = options.fields.map<FieldDifference>((field, index) => {
      const amountA = entryA?.values[index] ?? null;
      const amountB = entryB?.values[index] ?? null;
      const difference = amountA == null || amountB == null ? null : round(amountB - amountA);
      const percentage = difference == null || amountA == null || amountA === 0 ? null : round((difference / Math.abs(amountA)) * 100);
      return { label: field.label, amountA, amountB, difference, percentage, status: fieldStatus(amountA, amountB, tolerance) };
    });
    const differences = fields.map((field) => field.difference == null ? null : Math.abs(field.difference)).filter((value): value is number => value != null);
    const percentages = fields.map((field) => field.percentage == null ? null : Math.abs(field.percentage)).filter((value): value is number => value != null);
    return {
      key,
      fields,
      maxAbsoluteDifference: differences.length ? Math.max(...differences) : null,
      maxPercentage: percentages.length ? Math.max(...percentages) : null,
      status: rowStatus(fields, hasA, hasB),
    };
  });
  return { rows, duplicateKeysA, duplicateKeysB, blocked: false };
}

export function detectColumn(headers: string[], kind: "key" | "amount"): number {
  const candidates = kind === "key"
    ? ["empleado", "trabajador", "legajo", "documento", "rut", "cuil", "curp", "id", "codigo", "código"]
    : ["neto", "liquido", "líquido", "total", "pago", "importe", "remuneracion", "remuneración"];
  const normalized = headers.map(normalizeText);
  return normalized.findIndex((header) => candidates.some((candidate) => header.includes(normalizeText(candidate))));
}
