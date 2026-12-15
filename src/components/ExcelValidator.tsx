import { useRef, useState, type ChangeEvent } from "react";
import { trackEvent } from "../lib/analytics";
import { preflightXlsx, XLSX_IMPORT_LIMITS } from "../lib/xlsx-preflight";
import { evaluateBatchRow, findUnexpectedHeaders, rowsToRecords, TEMPLATE_HEADERS, type BatchResult } from "../lib/batch";
import { parseCsv, toCsv } from "../lib/csv";
import { toLocalIsoDate } from "../lib/dates";

const MAX_BYTES = 2 * 1024 * 1024;
const MAX_ROWS = 500;
const STATUS_LABELS: Record<BatchResult["status"], string> = {
  COINCIDE: "COINCIDE",
  DIFERENCIA: "DIFERENCIA",
  REQUIERE_REVISION: "REQUIERE REVISIÓN",
  ERROR: "ERROR",
};

function cellToText(value: unknown): string {
  if (value == null) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "object" && value && "formula" in value) return "__FORMULA_NO_ADMITIDA__";
  if (typeof value === "object" && value && "text" in value) return String(value.text);
  return String(value).trim();
}

async function readRows(file: File): Promise<string[][]> {
  if (file.name.toLowerCase().endsWith(".csv")) return parseCsv(await file.text());
  const buffer = await file.arrayBuffer();
  await preflightXlsx(buffer, XLSX_IMPORT_LIMITS.validator);
  const excelModule = await import("exceljs");
  const workbook = new excelModule.Workbook();
  await workbook.xlsx.load(buffer);
  const worksheet = workbook.worksheets[0];
  if (!worksheet) throw new Error("El libro no contiene hojas.");
  const rows: string[][] = [];
  let expandedCells = 0;
  worksheet.eachRow({ includeEmpty: false }, (row) => {
    expandedCells += row.cellCount;
    if (expandedCells > 250_000) throw new Error("El libro supera el límite de celdas para la revisión local. Divide el libro o utiliza CSV.");
    const values: string[] = [];
    for (let column = 1; column <= row.cellCount; column += 1) {
      values.push(cellToText(row.getCell(column).value));
    }
    rows.push(values);
  });
  return rows;
}

export default function ExcelValidator() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [results, setResults] = useState<BatchResult[]>([]);
  const [error, setError] = useState("");
  const [ignoredHeaders, setIgnoredHeaders] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setResults([]);
    setError("");
    setIgnoredHeaders([]);
    setBusy(true);
    try {
      const extension = file.name.toLowerCase().split(".").pop();
      if (!(["csv", "xlsx"] as Array<string | undefined>).includes(extension)) {
        throw new Error("Selecciona un archivo .xlsx o .csv.");
      }
      if (file.size > MAX_BYTES) throw new Error("El archivo supera el límite de 2 MB.");
      trackEvent("excel_validation_started", { format: extension as "csv" | "xlsx" });
      const parsedRows = await readRows(file);
      const records = rowsToRecords(parsedRows);
      if (records.length > MAX_ROWS) throw new Error("El archivo supera el límite de 500 filas.");
      setIgnoredHeaders(findUnexpectedHeaders(parsedRows[0] ?? []));
      const calculationDate = toLocalIsoDate();
      const nextResults = records.map((record, index) => evaluateBatchRow(record, index + 2, calculationDate));
      setResults(nextResults);
      const statuses = new Set(nextResults.map((result) => result.status));
      const resultBucket = statuses.has("ERROR")
        ? "has_errors"
        : statuses.has("DIFERENCIA") || statuses.has("REQUIERE_REVISION")
          ? "has_differences"
          : "all_match";
      trackEvent("excel_validation_completed", { result_bucket: resultBucket });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo leer el archivo.");
    } finally {
      setBusy(false);
    }
  }

  function clearLocalData() {
    setResults([]);
    setError("");
    setIgnoredHeaders([]);
    if (inputRef.current) inputRef.current.value = "";
  }

  function exportResults() {
    trackEvent("export_clicked");
    const headers = ["fila", "empleado_ref", "anio_servicio_aplicable", "dias_vacaciones_minimos", "dias_vacaciones_usados", "factor_calculado", "factor_registrado", "diferencia_factor", "sbc_fijo_estimado", "sbc_registrado", "diferencia_sbc", "estado", "motivo", "explicacion", "version_regla"];
    const rows = results.map((result) => [result.rowNumber, result.empleadoRef, result.serviceYear, result.statutoryVacationDays, result.vacationDaysUsed, result.calculatedFactor, result.registeredFactor, result.factorDifference, result.estimatedFixedSbc, result.registeredSbc, result.sbcDifference, result.status, result.reason, result.explanation, result.ruleVersion]);
    const blob = new Blob(["\uFEFF", toCsv([headers, ...rows])], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "revision-factor-integracion.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const counts = results.reduce<Record<string, number>>((summary, result) => {
    summary[result.status] = (summary[result.status] ?? 0) + 1;
    return summary;
  }, {});

  return (
    <div className="panel">
      <div className="privacy-badge">● Procesamiento local en este navegador</div>
      <h2 style={{ marginTop: "1rem" }}>Validador Excel de Factor de Integración y SBC</h2>
      <p>Revisa hasta 500 registros: calculamos Factor y SBC fijo, los comparamos con tus valores y explicamos las diferencias. No usamos nombres, CURP, RFC ni NSS.</p>
      <div className="upload-zone">
        <div>
          <label htmlFor="archivo"><strong>Selecciona tu archivo .xlsx o .csv</strong></label>
          <p><small>Máximo 2 MB. La primera hoja debe usar los encabezados de la plantilla.</small></p>
          <input ref={inputRef} id="archivo" type="file" accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" onChange={handleFile} disabled={busy} />
        </div>
      </div>
      {busy && <p role="status">Procesando el archivo en tu dispositivo…</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {ignoredHeaders.length > 0 && (
        <div className="notice" role="status"><p>Se ignoraron columnas no reconocidas: <strong>{ignoredHeaders.join(", ")}</strong>. Para reducir datos innecesarios, vuelve a exportar con la plantilla si alguna contiene información personal.</p></div>
      )}
      <div className="button-row">
        <a className="button secondary small" href="/downloads/plantilla-factor-integracion.xlsx" download>Descargar plantilla</a>
        <button className="button secondary small" type="button" onClick={clearLocalData}>Limpiar datos locales</button>
        {results.length > 0 && <button className="button small" type="button" onClick={exportResults}>Exportar revisión CSV</button>}
      </div>
      {results.length > 0 && (
        <div>
          <div className="summary-row" aria-label="Resumen de resultados">
            <span className="chip">{results.length} filas</span>
            <span className="chip ok">{counts.COINCIDE ?? 0} coinciden</span>
            <span className="chip diff">{counts.DIFERENCIA ?? 0} diferencias</span>
            <span className="chip review">{counts.REQUIERE_REVISION ?? 0} por revisar</span>
            <span className="chip">{counts.ERROR ?? 0} errores</span>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Fila</th><th>Referencia anónima</th><th>Año</th><th>Factor registrado</th><th>Factor calculado</th><th>Diferencia factor</th><th>SBC registrado</th><th>SBC calculado</th><th>Diferencia SBC</th><th>Estado</th><th>Explicación</th><th>Versión</th></tr></thead>
              <tbody>{results.map((result) => (
                <tr key={`${result.rowNumber}-${result.empleadoRef}`}>
                  <td>{result.rowNumber}</td><td>{result.empleadoRef}</td><td>{result.serviceYear ?? "—"}</td><td>{result.registeredFactor ?? "—"}</td><td>{result.calculatedFactor ?? "—"}</td><td>{result.factorDifference ?? "—"}</td><td>{result.registeredSbc ? `$${result.registeredSbc}` : "—"}</td><td>{result.estimatedFixedSbc ? `$${result.estimatedFixedSbc}` : "—"}</td><td>{result.sbcDifference ?? "—"}</td>
                  <td><span className={`status status-${result.status}`}>{STATUS_LABELS[result.status]}</span></td><td>{result.explanation}</td><td>{result.ruleVersion ?? "—"}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </div>
      )}
      <p><small>Columnas reconocidas: {TEMPLATE_HEADERS.join(", ")}. Las columnas adicionales se detectan, se omiten del cálculo y nunca se envían.</small></p>
    </div>
  );
}
