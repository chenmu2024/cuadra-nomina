export type DifferenceStatus = "CAMBIO" | "SOLO_ARCHIVO_A" | "SOLO_ARCHIVO_B" | "SIN_CAMBIO" | "IMPORTE_INVALIDO";

export interface DifferenceRow {
  key: string;
  amountA: number | null;
  amountB: number | null;
  difference: number | null;
  status: DifferenceStatus;
}

export interface CompareResult {
  rows: DifferenceRow[];
  duplicateKeysA: string[];
  duplicateKeysB: string[];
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

function collect(rows: string[][], keyIndex: number, amountIndex: number) {
  const values = new Map<string, number | null>();
  const duplicates = new Set<string>();
  for (const row of rows) {
    const key = normalizeEmployeeKey(row[keyIndex] ?? "");
    if (!key) continue;
    if (values.has(key)) duplicates.add(key);
    values.set(key, parsePayrollAmount(row[amountIndex] ?? ""));
  }
  return { values, duplicates };
}

export function comparePayrollRows(
  rowsA: string[][],
  keyIndexA: number,
  amountIndexA: number,
  rowsB: string[][],
  keyIndexB: number,
  amountIndexB: number,
): CompareResult {
  const a = collect(rowsA, keyIndexA, amountIndexA);
  const b = collect(rowsB, keyIndexB, amountIndexB);
  const keys = [...new Set([...a.values.keys(), ...b.values.keys()])].sort((left, right) => left.localeCompare(right, "es"));
  const rows = keys.map<DifferenceRow>((key) => {
    const hasA = a.values.has(key);
    const hasB = b.values.has(key);
    const amountA = a.values.get(key) ?? null;
    const amountB = b.values.get(key) ?? null;
    if (!hasA) return { key, amountA: null, amountB, difference: null, status: "SOLO_ARCHIVO_B" };
    if (!hasB) return { key, amountA, amountB: null, difference: null, status: "SOLO_ARCHIVO_A" };
    if (amountA == null || amountB == null) return { key, amountA, amountB, difference: null, status: "IMPORTE_INVALIDO" };
    const difference = Number((amountB - amountA).toFixed(2));
    return { key, amountA, amountB, difference, status: difference === 0 ? "SIN_CAMBIO" : "CAMBIO" };
  });
  return { rows, duplicateKeysA: [...a.duplicates], duplicateKeysB: [...b.duplicates] };
}

export function detectColumn(headers: string[], kind: "key" | "amount"): number {
  const candidates = kind === "key"
    ? ["empleado", "trabajador", "legajo", "documento", "rut", "cuil", "curp", "id", "codigo", "código"]
    : ["neto", "liquido", "líquido", "total", "pago", "importe", "remuneracion", "remuneración"];
  const normalized = headers.map((header) => header.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("es"));
  return Math.max(0, normalized.findIndex((header) => candidates.some((candidate) => header.includes(candidate.normalize("NFD").replace(/\p{Diacritic}/gu, "")))));
}

