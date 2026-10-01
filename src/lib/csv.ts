export type CsvDelimiter = "," | ";" | "\t";
export type CsvEncoding = "auto" | "utf-8" | "windows-1252";

export function decodeCsv(bytes: ArrayBuffer, requested: CsvEncoding = "auto"): { text: string; detectedEncoding: Exclude<CsvEncoding, "auto"> } {
  const data = new Uint8Array(bytes);
  if (requested === "utf-8") return { text: new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(data), detectedEncoding: "utf-8" };
  if (requested === "windows-1252") return { text: new TextDecoder("windows-1252").decode(data), detectedEncoding: "windows-1252" };
  if (data[0] === 0xef && data[1] === 0xbb && data[2] === 0xbf) return { text: new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(data), detectedEncoding: "utf-8" };
  try {
    const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(data);
    return { text, detectedEncoding: "utf-8" };
  } catch {
    return { text: new TextDecoder("windows-1252").decode(data), detectedEncoding: "windows-1252" };
  }
}

function parseWithDelimiter(text: string, delimiter: CsvDelimiter, preserveSourceRows = false): Array<string[] & { sourceRowNumber?: number }> {
  const rows: Array<string[] & { sourceRowNumber?: number }> = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  let lineNumber = 1;
  let rowStart = 1;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    const next = text[index + 1];
    if (character === '"' && quoted && next === '"') {
      field += '"';
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (character === delimiter && !quoted) {
      row.push(field.trim());
      field = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && next === "\n") index += 1;
      row.push(field.trim());
      if (preserveSourceRows || row.some((cell) => cell !== "")) rows.push(preserveSourceRows ? Object.assign(row, { sourceRowNumber: rowStart }) : row);
      row = [];
      field = "";
      lineNumber += 1;
      rowStart = lineNumber;
    } else {
      field += character;
      if (character === "\n" || (character === "\r" && next !== "\n")) lineNumber += 1;
    }
  }

  if (quoted) throw new Error("El archivo CSV contiene comillas sin cerrar.");
  row.push(field.trim());
  if (row.some((cell) => cell !== "")) rows.push(preserveSourceRows ? Object.assign(row, { sourceRowNumber: rowStart }) : row);
  return rows;
}

export function detectCsvDelimiter(text: string): CsvDelimiter {
  const candidates: CsvDelimiter[] = [",", ";", "\t"];
  const samples = candidates.map((delimiter) => {
    const rows = parseWithDelimiter(text, delimiter).slice(0, 20);
    const widths = rows.map((row) => row.length).filter((width) => width > 1);
    if (!widths.length) return { delimiter, score: 0 };
    const frequencies = new Map<number, number>();
    for (const width of widths) frequencies.set(width, (frequencies.get(width) ?? 0) + 1);
    const [mode, count] = [...frequencies.entries()].sort((left, right) => right[1] - left[1] || right[0] - left[0])[0];
    return { delimiter, score: mode * (count / Math.max(rows.length, 1)) };
  });
  return samples.sort((left, right) => right.score - left.score || candidates.indexOf(left.delimiter) - candidates.indexOf(right.delimiter))[0].delimiter;
}

export function parseCsv(text: string, delimiter = detectCsvDelimiter(text), preserveSourceRows = false): Array<string[] & { sourceRowNumber?: number }> {
  return parseWithDelimiter(text, delimiter, preserveSourceRows);
}

export function escapeCsvFormula(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

export function toCsv(rows: Array<Array<string | number | null>>): string {
  return rows
    .map((row) =>
      row
        .map((raw) => {
          const value = escapeCsvFormula(raw == null ? "" : String(raw));
          return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
        })
        .join(","),
    )
    .join("\r\n");
}
