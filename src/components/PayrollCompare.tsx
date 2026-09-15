import { useState, type ChangeEvent } from "react";
import { parseCsv, toCsv } from "../lib/csv";
import { comparePayrollRows, detectColumn, type CompareResult } from "../lib/payroll-compare";

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_ROWS = 20_000;
const MAX_PREVIEW = 500;

interface SheetData {
  fileName: string;
  headers: string[];
  rows: string[][];
}

function cellToText(value: unknown): string {
  if (value == null) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "object" && value && "formula" in value) return "";
  if (typeof value === "object" && value && "text" in value) return String(value.text);
  return String(value).trim();
}

async function readSheet(file: File): Promise<SheetData> {
  const extension = file.name.toLocaleLowerCase("es").split(".").pop();
  if (extension !== "csv" && extension !== "xlsx") throw new Error("Selecciona un archivo .xlsx o .csv.");
  if (file.size > MAX_BYTES) throw new Error("El archivo supera el límite de 10 MB.");

  let parsed: string[][];
  if (extension === "csv") {
    parsed = parseCsv(await file.text());
  } else {
    const excelModule = await import("exceljs");
    const workbook = new excelModule.Workbook();
    await workbook.xlsx.load(await file.arrayBuffer());
    const worksheet = workbook.worksheets[0];
    if (!worksheet) throw new Error("El libro no contiene hojas.");
    parsed = [];
    worksheet.eachRow({ includeEmpty: false }, (row) => {
      const values: string[] = [];
      for (let column = 1; column <= row.cellCount; column += 1) values.push(cellToText(row.getCell(column).value));
      parsed.push(values);
    });
  }

  if (parsed.length < 2) throw new Error("El archivo necesita una fila de encabezados y al menos una fila de datos.");
  if (parsed.length - 1 > MAX_ROWS) throw new Error(`El archivo supera el límite de ${MAX_ROWS.toLocaleString("es")} filas.`);
  const headers = parsed[0].map((header, index) => header || `Columna ${index + 1}`);
  if (headers.length < 2) throw new Error("El archivo necesita al menos dos columnas.");
  return { fileName: file.name, headers, rows: parsed.slice(1) };
}

function formatAmount(value: number | null): string {
  return value == null ? "—" : new Intl.NumberFormat("es", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}

export default function PayrollCompare() {
  const [sheetA, setSheetA] = useState<SheetData | null>(null);
  const [sheetB, setSheetB] = useState<SheetData | null>(null);
  const [keyA, setKeyA] = useState(0);
  const [amountA, setAmountA] = useState(1);
  const [keyB, setKeyB] = useState(0);
  const [amountB, setAmountB] = useState(1);
  const [result, setResult] = useState<CompareResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load(event: ChangeEvent<HTMLInputElement>, side: "A" | "B") {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const sheet = await readSheet(file);
      const detectedKey = detectColumn(sheet.headers, "key");
      const detectedAmount = detectColumn(sheet.headers, "amount");
      if (side === "A") {
        setSheetA(sheet);
        setKeyA(detectedKey);
        setAmountA(detectedAmount);
      } else {
        setSheetB(sheet);
        setKeyB(detectedKey);
        setAmountB(detectedAmount);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo leer el archivo.");
      if (side === "A") setSheetA(null); else setSheetB(null);
    } finally {
      setBusy(false);
    }
  }

  function compare() {
    if (!sheetA || !sheetB) return;
    if (keyA === amountA || keyB === amountB) {
      setError("La referencia y el importe deben estar en columnas distintas en cada archivo.");
      return;
    }
    setError("");
    setResult(comparePayrollRows(sheetA.rows, keyA, amountA, sheetB.rows, keyB, amountB));
  }

  function clear() {
    setSheetA(null);
    setSheetB(null);
    setResult(null);
    setError("");
  }

  function exportDifferences() {
    if (!result) return;
    const rows = result.rows.filter((row) => row.status !== "SIN_CAMBIO").map((row) => [row.key, row.amountA, row.amountB, row.difference, row.status]);
    const blob = new Blob(["\uFEFF", toCsv([["referencia", "importe_archivo_a", "importe_archivo_b", "diferencia", "estado"], ...rows])], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "diferencias-nomina.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const counts = result?.rows.reduce<Record<string, number>>((summary, row) => {
    summary[row.status] = (summary[row.status] ?? 0) + 1;
    return summary;
  }, {}) ?? {};
  const visibleRows = result?.rows.filter((row) => row.status !== "SIN_CAMBIO").slice(0, MAX_PREVIEW) ?? [];

  return (
    <div className="panel">
      <div className="privacy-badge">● Procesamiento local: los archivos no salen de tu navegador</div>
      <div className="compare-upload-grid">
        {(["A", "B"] as const).map((side) => {
          const sheet = side === "A" ? sheetA : sheetB;
          const selectedKey = side === "A" ? keyA : keyB;
          const selectedAmount = side === "A" ? amountA : amountB;
          return (
            <section className="compare-file" key={side} aria-labelledby={`archivo-${side}-titulo`}>
              <h3 id={`archivo-${side}-titulo`}>Archivo {side}</h3>
              <p>{side === "A" ? "Periodo o versión anterior" : "Periodo o versión nueva"}</p>
              <input aria-label={`Seleccionar archivo ${side}`} type="file" accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" onChange={(event) => load(event, side)} disabled={busy} />
              {sheet && (
                <>
                  <p className="file-ready"><strong>{sheet.fileName}</strong> · {sheet.rows.length.toLocaleString("es")} filas</p>
                  <div className="field">
                    <label htmlFor={`key-${side}`}>Columna que identifica a la persona</label>
                    <select id={`key-${side}`} value={selectedKey} onChange={(event) => side === "A" ? setKeyA(Number(event.target.value)) : setKeyB(Number(event.target.value))}>
                      {sheet.headers.map((header, index) => <option value={index} key={`${header}-${index}`}>{header}</option>)}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor={`amount-${side}`}>Columna con el importe a comparar</label>
                    <select id={`amount-${side}`} value={selectedAmount} onChange={(event) => side === "A" ? setAmountA(Number(event.target.value)) : setAmountB(Number(event.target.value))}>
                      {sheet.headers.map((header, index) => <option value={index} key={`${header}-${index}`}>{header}</option>)}
                    </select>
                  </div>
                </>
              )}
            </section>
          );
        })}
      </div>
      <p><small>Formatos admitidos: XLSX y CSV; máximo 10 MB y 20.000 filas por archivo. La primera fila debe contener encabezados. No uses nombres ni datos bancarios si una referencia anónima es suficiente.</small></p>
      {busy && <p role="status">Leyendo el archivo en tu dispositivo…</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="button-row">
        <button className="button" type="button" onClick={compare} disabled={!sheetA || !sheetB || busy}>Comparar archivos</button>
        <button className="button secondary" type="button" onClick={clear}>Limpiar datos locales</button>
        {result && <button className="button secondary" type="button" onClick={exportDifferences}>Exportar diferencias CSV</button>}
      </div>
      {result && (
        <section aria-live="polite">
          <div className="summary-row" aria-label="Resumen de la comparación">
            <span className="chip diff">{counts.CAMBIO ?? 0} cambios</span>
            <span className="chip">{counts.SOLO_ARCHIVO_A ?? 0} solo en A</span>
            <span className="chip">{counts.SOLO_ARCHIVO_B ?? 0} solo en B</span>
            <span className="chip ok">{counts.SIN_CAMBIO ?? 0} sin cambio</span>
            <span className="chip review">{counts.IMPORTE_INVALIDO ?? 0} importes por revisar</span>
          </div>
          {(result.duplicateKeysA.length > 0 || result.duplicateKeysB.length > 0) && (
            <div className="notice"><p><strong>Referencias duplicadas.</strong> Revisa el archivo A: {result.duplicateKeysA.length}; archivo B: {result.duplicateKeysB.length}. La comparación usa la última fila de cada referencia duplicada.</p></div>
          )}
          <div className="table-wrap">
            <table>
              <thead><tr><th>Referencia</th><th>Archivo A</th><th>Archivo B</th><th>Diferencia</th><th>Estado</th></tr></thead>
              <tbody>
                {visibleRows.map((row) => <tr key={row.key}><td>{row.key}</td><td>{formatAmount(row.amountA)}</td><td>{formatAmount(row.amountB)}</td><td>{formatAmount(row.difference)}</td><td><strong>{row.status.replaceAll("_", " ")}</strong></td></tr>)}
                {visibleRows.length === 0 && <tr><td colSpan={5}>No se encontraron diferencias.</td></tr>}
              </tbody>
            </table>
          </div>
          {result.rows.filter((row) => row.status !== "SIN_CAMBIO").length > MAX_PREVIEW && <p>La vista muestra las primeras {MAX_PREVIEW} diferencias; el CSV exportado incluye todas.</p>}
        </section>
      )}
    </div>
  );
}
