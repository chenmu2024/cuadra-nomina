import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { parseCsv, toCsv } from "../lib/csv";
import {
  comparePayrollRows,
  detectColumn,
  type CompareResult,
  type DifferenceStatus,
  type DuplicateHandling,
  type FieldMapping,
  type Tolerance,
} from "../lib/payroll-compare";

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_ROWS = 20_000;
const MAX_PREVIEW = 500;

interface RawSheet {
  name: string;
  rows: string[][];
}

interface WorkbookData {
  fileName: string;
  sheets: RawSheet[];
}

interface SheetData {
  fileName: string;
  sheetName: string;
  sourceRows: number;
  headerRow: number;
  headers: string[];
  rows: string[][];
}

type ResultFilter = "TODOS" | DifferenceStatus;
type SortOrder = "DIFFERENCE" | "PERCENTAGE" | "REFERENCE";

function cellToText(value: unknown): string {
  if (value == null) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "object" && value && "formula" in value) return "";
  if (typeof value === "object" && value && "text" in value) return String(value.text);
  return String(value).trim();
}

function isEmptyRow(row: string[]): boolean {
  return row.every((cell) => !cell.trim());
}

async function readWorkbook(file: File): Promise<WorkbookData> {
  const extension = file.name.toLocaleLowerCase("es").split(".").pop();
  if (extension !== "csv" && extension !== "xlsx") throw new Error("Selecciona un archivo .xlsx o .csv.");
  if (file.size > MAX_BYTES) throw new Error("El archivo supera el límite de 10 MB.");

  if (extension === "csv") return { fileName: file.name, sheets: [{ name: "CSV", rows: parseCsv(await file.text()) }] };

  const excelModule = await import("exceljs");
  const workbook = new excelModule.Workbook();
  await workbook.xlsx.load(await file.arrayBuffer());
  const sheets = workbook.worksheets.map<RawSheet>((worksheet) => {
    const rows: string[][] = [];
    worksheet.eachRow({ includeEmpty: true }, (row) => {
      const values: string[] = [];
      for (let column = 1; column <= row.cellCount; column += 1) values.push(cellToText(row.getCell(column).value));
      rows.push(values);
    });
    while (rows.length && isEmptyRow(rows.at(-1) ?? [])) rows.pop();
    return { name: worksheet.name, rows };
  });
  if (!sheets.length) throw new Error("El libro no contiene hojas.");
  return { fileName: file.name, sheets };
}

function toSheetData(workbook: WorkbookData, sheetIndex: number, headerRow: number): SheetData {
  const source = workbook.sheets[sheetIndex];
  if (!source || source.rows.length < 2) throw new Error("La hoja necesita una fila de encabezados y al menos una fila de datos.");
  if (headerRow < 0 || headerRow >= source.rows.length - 1) throw new Error("La fila de encabezados no deja filas de datos para comparar.");
  const rows = source.rows.slice(headerRow + 1);
  if (rows.length > MAX_ROWS) throw new Error(`La hoja supera el límite de ${MAX_ROWS.toLocaleString("es")} filas.`);
  const headers = source.rows[headerRow].map((header, index) => header || `Columna ${index + 1}`);
  if (headers.length < 2) throw new Error("La hoja necesita al menos dos columnas.");
  return { fileName: workbook.fileName, sheetName: source.name, sourceRows: source.rows.length, headerRow, headers, rows };
}

function formatAmount(value: number | null): string {
  return value == null ? "—" : new Intl.NumberFormat("es", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}

function formatPercentage(value: number | null): string {
  return value == null ? "—" : `${new Intl.NumberFormat("es", { maximumFractionDigits: 2 }).format(value)} %`;
}

function suggestedFields(sheetA: SheetData | null, sheetB: SheetData | null): FieldMapping[] {
  if (!sheetA || !sheetB) return [];
  const amountA = detectColumn(sheetA.headers, "amount");
  const amountB = detectColumn(sheetB.headers, "amount");
  if (amountA < 0 || amountB < 0) return [];
  return [{ label: sheetA.headers[amountA], amountIndexA: amountA, amountIndexB: amountB }];
}

function statusLabel(status: DifferenceStatus): string {
  return status.replaceAll("_", " ").toLocaleLowerCase("es");
}

export default function PayrollCompare() {
  const [workbookA, setWorkbookA] = useState<WorkbookData | null>(null);
  const [workbookB, setWorkbookB] = useState<WorkbookData | null>(null);
  const [sheetIndexA, setSheetIndexA] = useState(0);
  const [sheetIndexB, setSheetIndexB] = useState(0);
  const [headerRowA, setHeaderRowA] = useState(0);
  const [headerRowB, setHeaderRowB] = useState(0);
  const [sheetA, setSheetA] = useState<SheetData | null>(null);
  const [sheetB, setSheetB] = useState<SheetData | null>(null);
  const [keyIndicesA, setKeyIndicesA] = useState<number[]>([]);
  const [keyIndicesB, setKeyIndicesB] = useState<number[]>([]);
  const [fields, setFields] = useState<FieldMapping[]>([]);
  const [duplicateHandling, setDuplicateHandling] = useState<DuplicateHandling>("block");
  const [toleranceKind, setToleranceKind] = useState<Tolerance["kind"]>("exact");
  const [toleranceValue, setToleranceValue] = useState("0.01");
  const [result, setResult] = useState<CompareResult | null>(null);
  const [filter, setFilter] = useState<ResultFilter>("TODOS");
  const [sortOrder, setSortOrder] = useState<SortOrder>("DIFFERENCE");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setFields((current) => {
      if (!sheetA || !sheetB) return [];
      const valid = current.filter((field) => field.amountIndexA >= 0 && field.amountIndexA < sheetA.headers.length && field.amountIndexB >= 0 && field.amountIndexB < sheetB.headers.length);
      return valid.length ? valid : suggestedFields(sheetA, sheetB);
    });
  }, [sheetA, sheetB]);

  function applySheet(side: "A" | "B", workbook: WorkbookData, sheetIndex: number, headerRow: number) {
    const sheet = toSheetData(workbook, sheetIndex, headerRow);
    const key = detectColumn(sheet.headers, "key");
    if (side === "A") {
      setSheetA(sheet);
      setSheetIndexA(sheetIndex);
      setHeaderRowA(headerRow);
      setKeyIndicesA(key >= 0 ? [key] : []);
    } else {
      setSheetB(sheet);
      setSheetIndexB(sheetIndex);
      setHeaderRowB(headerRow);
      setKeyIndicesB(key >= 0 ? [key] : []);
    }
    setFields([]);
    setResult(null);
    setError("");
  }

  async function load(event: ChangeEvent<HTMLInputElement>, side: "A" | "B") {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const workbook = await readWorkbook(file);
      applySheet(side, workbook, 0, 0);
      if (side === "A") setWorkbookA(workbook); else setWorkbookB(workbook);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo leer el archivo.");
      if (side === "A") {
        setWorkbookA(null);
        setSheetA(null);
      } else {
        setWorkbookB(null);
        setSheetB(null);
      }
    } finally {
      setBusy(false);
    }
  }

  function changeSheet(side: "A" | "B", nextSheetIndex: number, nextHeaderRow = 0) {
    const workbook = side === "A" ? workbookA : workbookB;
    if (!workbook) return;
    try {
      applySheet(side, workbook, nextSheetIndex, nextHeaderRow);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo configurar la hoja.");
    }
  }

  function toggleKey(side: "A" | "B", index: number) {
    const current = side === "A" ? keyIndicesA : keyIndicesB;
    const next = current.includes(index) ? current.filter((value) => value !== index) : [...current, index].sort((a, b) => a - b);
    if (side === "A") setKeyIndicesA(next); else setKeyIndicesB(next);
    setResult(null);
  }

  function addField() {
    if (!sheetA || !sheetB) return;
    const amountA = detectColumn(sheetA.headers, "amount");
    const amountB = detectColumn(sheetB.headers, "amount");
    setFields((current) => [...current, { label: `Campo ${current.length + 1}`, amountIndexA: amountA, amountIndexB: amountB }]);
    setResult(null);
  }

  function updateField(index: number, update: Partial<FieldMapping>) {
    setFields((current) => current.map((field, fieldIndex) => fieldIndex === index ? { ...field, ...update } : field));
    setResult(null);
  }

  function compare() {
    if (!sheetA || !sheetB) return;
    if (!keyIndicesA.length || !keyIndicesB.length) {
      setError("Selecciona al menos una columna para formar la clave en cada archivo.");
      return;
    }
    if (!fields.length || fields.some((field) => field.amountIndexA < 0 || field.amountIndexB < 0 || !field.label.trim())) {
      setError("Añade y completa al menos un campo de importe para comparar.");
      return;
    }
    if (fields.some((field) => keyIndicesA.includes(field.amountIndexA) || keyIndicesB.includes(field.amountIndexB))) {
      setError("Las columnas de importe no pueden formar parte de la clave de comparación.");
      return;
    }
    const toleranceValueNumber = Number(toleranceValue);
    if (toleranceKind !== "exact" && (!Number.isFinite(toleranceValueNumber) || toleranceValueNumber < 0)) {
      setError("Indica una tolerancia válida, igual o mayor que cero.");
      return;
    }
    setError("");
    setFilter("TODOS");
    setResult(comparePayrollRows(sheetA.rows, sheetB.rows, {
      keyIndicesA,
      keyIndicesB,
      fields,
      duplicateHandling,
      tolerance: toleranceKind === "exact" ? { kind: "exact" } : { kind: toleranceKind, value: toleranceValueNumber },
    }));
  }

  function clear() {
    setWorkbookA(null);
    setWorkbookB(null);
    setSheetA(null);
    setSheetB(null);
    setKeyIndicesA([]);
    setKeyIndicesB([]);
    setFields([]);
    setResult(null);
    setError("");
  }

  function exportDifferences() {
    if (!result || result.blocked) return;
    const header = ["clave", "estado", "mayor_diferencia", "mayor_porcentaje", ...fields.flatMap((field) => [`${field.label}_archivo_a`, `${field.label}_archivo_b`, `${field.label}_diferencia`, `${field.label}_porcentaje`, `${field.label}_estado`])];
    const rows = result.rows.filter((row) => row.status !== "SIN_CAMBIO").map((row) => [
      row.key,
      row.status,
      row.maxAbsoluteDifference,
      row.maxPercentage,
      ...row.fields.flatMap((field) => [field.amountA, field.amountB, field.difference, field.percentage, field.status]),
    ]);
    const blob = new Blob(["\uFEFF", toCsv([header, ...rows])], { type: "text/csv;charset=utf-8" });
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
  const anomalyRows = result?.rows.filter((row) => row.status !== "SIN_CAMBIO" && row.status !== "DENTRO_TOLERANCIA") ?? [];
  const topDifferences = [...anomalyRows].sort((left, right) => (right.maxAbsoluteDifference ?? -1) - (left.maxAbsoluteDifference ?? -1)).slice(0, 10);
  const visibleRows = useMemo(() => {
    if (!result || result.blocked) return [];
    return result.rows
      .filter((row) => filter === "TODOS" || row.status === filter)
      .sort((left, right) => {
        if (sortOrder === "REFERENCE") return left.key.localeCompare(right.key, "es");
        if (sortOrder === "PERCENTAGE") return (right.maxPercentage ?? -1) - (left.maxPercentage ?? -1);
        return (right.maxAbsoluteDifference ?? -1) - (left.maxAbsoluteDifference ?? -1);
      })
      .slice(0, MAX_PREVIEW);
  }, [filter, result, sortOrder]);

  return (
    <div className="panel">
      <div className="privacy-badge">● Procesamiento local: los archivos no salen de tu navegador</div>
      <div className="compare-upload-grid">
        {(["A", "B"] as const).map((side) => {
          const workbook = side === "A" ? workbookA : workbookB;
          const sheet = side === "A" ? sheetA : sheetB;
          const sheetIndex = side === "A" ? sheetIndexA : sheetIndexB;
          const headerRow = side === "A" ? headerRowA : headerRowB;
          const keyIndices = side === "A" ? keyIndicesA : keyIndicesB;
          const maxHeaderRow = workbook ? Math.max(1, Math.min(25, (workbook.sheets[sheetIndex]?.rows.length ?? 2) - 1)) : 1;
          return (
            <section className="compare-file" key={side} aria-labelledby={`archivo-${side}-titulo`}>
              <h3 id={`archivo-${side}-titulo`}>Archivo {side}</h3>
              <p>{side === "A" ? "Periodo o versión anterior" : "Periodo o versión nueva"}</p>
              <input aria-label={`Seleccionar archivo ${side}`} type="file" accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" onChange={(event) => load(event, side)} disabled={busy} />
              {sheet && workbook && (
                <>
                  <p className="file-ready"><strong>{sheet.fileName}</strong> · {sheet.rows.length.toLocaleString("es")} filas</p>
                  <div className="field">
                    <label htmlFor={`sheet-${side}`}>Hoja</label>
                    <select id={`sheet-${side}`} value={sheetIndex} onChange={(event) => changeSheet(side, Number(event.target.value))}>
                      {workbook.sheets.map((source, index) => <option value={index} key={`${source.name}-${index}`}>{source.name}</option>)}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor={`header-${side}`}>Fila de encabezados</label>
                    <input id={`header-${side}`} type="number" min="1" max={maxHeaderRow} value={headerRow + 1} onChange={(event) => changeSheet(side, sheetIndex, Math.min(maxHeaderRow - 1, Math.max(0, Number(event.target.value) - 1)))} />
                  </div>
                  <fieldset className="field key-checkboxes">
                    <legend>Columnas que forman la clave</legend>
                    <small>Selecciona una o varias, por ejemplo empleado + período.</small>
                    {sheet.headers.map((header, index) => (
                      <label key={`${header}-${index}`}><input type="checkbox" checked={keyIndices.includes(index)} onChange={() => toggleKey(side, index)} /> {header}</label>
                    ))}
                  </fieldset>
                </>
              )}
            </section>
          );
        })}
      </div>
      <p><small>Formatos admitidos: XLSX y CSV; máximo 10 MB y 20.000 filas por archivo. Elige la hoja y la fila de encabezados reales. No uses nombres ni datos bancarios si una referencia anónima es suficiente.</small></p>
      {sheetA && sheetB && (
        <section className="compare-config" aria-labelledby="configuracion-comparacion">
          <h3 id="configuracion-comparacion">Campos y reglas de comparación</h3>
          <p>Relaciona cada campo del archivo A con su equivalente del archivo B. Puedes comparar neto, bruto, deducciones, horas u otros importes a la vez.</p>
          <div className="compare-mappings" aria-label="Campos a comparar">
            {fields.map((field, index) => (
              <div className="compare-mapping" key={`${index}-${field.label}`}>
                <div className="field"><label htmlFor={`field-label-${index}`}>Concepto</label><input id={`field-label-${index}`} value={field.label} onChange={(event) => updateField(index, { label: event.target.value })} /></div>
                <div className="field"><label htmlFor={`field-a-${index}`}>Archivo A</label><select id={`field-a-${index}`} value={field.amountIndexA} onChange={(event) => updateField(index, { amountIndexA: Number(event.target.value) })}><option value={-1}>Selecciona una columna</option>{sheetA.headers.map((header, headerIndex) => <option value={headerIndex} key={`${header}-${headerIndex}`}>{header}</option>)}</select></div>
                <div className="field"><label htmlFor={`field-b-${index}`}>Archivo B</label><select id={`field-b-${index}`} value={field.amountIndexB} onChange={(event) => updateField(index, { amountIndexB: Number(event.target.value) })}><option value={-1}>Selecciona una columna</option>{sheetB.headers.map((header, headerIndex) => <option value={headerIndex} key={`${header}-${headerIndex}`}>{header}</option>)}</select></div>
                <button className="button secondary compact-button" type="button" onClick={() => { setFields((current) => current.filter((_, fieldIndex) => fieldIndex !== index)); setResult(null); }}>Quitar</button>
              </div>
            ))}
          </div>
          <div className="button-row"><button className="button secondary" type="button" onClick={addField}>Añadir campo</button></div>
          <div className="compare-options">
            <div className="field">
              <label htmlFor="tolerance-kind">Tolerancia de diferencia</label>
              <select id="tolerance-kind" value={toleranceKind} onChange={(event) => { setToleranceKind(event.target.value as Tolerance["kind"]); setResult(null); }}>
                <option value="exact">Coincidencia exacta</option>
                <option value="absolute">Importe absoluto</option>
                <option value="percent">Porcentaje sobre archivo A</option>
              </select>
            </div>
            {toleranceKind !== "exact" && <div className="field"><label htmlFor="tolerance-value">{toleranceKind === "absolute" ? "Importe máximo" : "Porcentaje máximo"}</label><input id="tolerance-value" inputMode="decimal" value={toleranceValue} onChange={(event) => { setToleranceValue(event.target.value); setResult(null); }} /></div>}
          </div>
        </section>
      )}
      {busy && <p role="status">Leyendo el archivo en tu dispositivo…</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="button-row">
        <button className="button" type="button" onClick={compare} disabled={!sheetA || !sheetB || busy}>Comparar archivos</button>
        <button className="button secondary" type="button" onClick={clear}>Limpiar datos locales</button>
        {result && !result.blocked && <button className="button secondary" type="button" onClick={exportDifferences}>Exportar diferencias CSV</button>}
      </div>
      {result?.blocked && (
        <section className="notice" aria-live="polite">
          <h3>Se detectaron claves duplicadas: la comparación está detenida</h3>
          <p>Archivo A: {result.duplicateKeysA.length}; archivo B: {result.duplicateKeysB.length}. CuadraNómina no decide por ti cuál fila usar. Corrige los archivos o elige explícitamente una forma de tratar las filas repetidas.</p>
          <fieldset className="duplicate-options">
            <legend>Tratamiento de claves repetidas</legend>
            <label><input type="radio" name="duplicates" checked={duplicateHandling === "block"} onChange={() => setDuplicateHandling("block")} /> Bloquear y corregir los archivos</label>
            <label><input type="radio" name="duplicates" checked={duplicateHandling === "sum"} onChange={() => setDuplicateHandling("sum")} /> Sumar importes por clave</label>
            <label><input type="radio" name="duplicates" checked={duplicateHandling === "last"} onChange={() => setDuplicateHandling("last")} /> Usar la última fila de cada clave</label>
            <label><input type="radio" name="duplicates" checked={duplicateHandling === "separate"} onChange={() => setDuplicateHandling("separate")} /> Comparar filas repetidas por su orden en cada archivo</label>
          </fieldset>
          {duplicateHandling === "separate" && <p><small>La comparación por orden solo es fiable si ambos archivos conservan el mismo orden de las filas repetidas.</small></p>}
          <button className="button" type="button" onClick={compare} disabled={duplicateHandling === "block"}>Comparar con la opción elegida</button>
        </section>
      )}
      {result && !result.blocked && (
        <section aria-live="polite">
          <div className="summary-row" aria-label="Resumen de la comparación">
            <span className="chip diff">{counts.CAMBIO ?? 0} cambios</span>
            <span className="chip review">{counts.DENTRO_TOLERANCIA ?? 0} dentro de tolerancia</span>
            <span className="chip">{counts.SOLO_ARCHIVO_A ?? 0} solo en A</span>
            <span className="chip">{counts.SOLO_ARCHIVO_B ?? 0} solo en B</span>
            <span className="chip ok">{counts.SIN_CAMBIO ?? 0} sin cambio</span>
            <span className="chip review">{counts.IMPORTE_INVALIDO ?? 0} importes por revisar</span>
          </div>
          {(result.duplicateKeysA.length > 0 || result.duplicateKeysB.length > 0) && <div className="notice"><p><strong>Tratamiento aplicado a duplicados:</strong> {duplicateHandling === "sum" ? "se sumaron los importes por clave." : duplicateHandling === "last" ? "se usó la última fila de cada clave." : "se compararon las filas por orden."}</p></div>}
          {topDifferences.length > 0 && <div className="top-differences"><h3>Mayores diferencias por revisar</h3><ol>{topDifferences.map((row) => <li key={row.key}><strong>{row.key}</strong> · {formatAmount(row.maxAbsoluteDifference)}</li>)}</ol></div>}
          <div className="compare-result-controls">
            <div className="field"><label htmlFor="result-filter">Mostrar</label><select id="result-filter" value={filter} onChange={(event) => setFilter(event.target.value as ResultFilter)}><option value="TODOS">Todos</option><option value="CAMBIO">Cambios</option><option value="DENTRO_TOLERANCIA">Dentro de tolerancia</option><option value="SOLO_ARCHIVO_A">Solo en A</option><option value="SOLO_ARCHIVO_B">Solo en B</option><option value="IMPORTE_INVALIDO">Importes por revisar</option><option value="SIN_CAMBIO">Sin cambio</option></select></div>
            <div className="field"><label htmlFor="result-sort">Ordenar</label><select id="result-sort" value={sortOrder} onChange={(event) => setSortOrder(event.target.value as SortOrder)}><option value="DIFFERENCE">Mayor diferencia</option><option value="PERCENTAGE">Mayor diferencia porcentual</option><option value="REFERENCE">Referencia A–Z</option></select></div>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Referencia</th>{fields.flatMap((field) => [<th key={`${field.label}-a`}>{field.label} A</th>, <th key={`${field.label}-b`}>{field.label} B</th>, <th key={`${field.label}-d`}>Diferencia</th>, <th key={`${field.label}-p`}>%</th>])}<th>Estado</th></tr></thead>
              <tbody>
                {visibleRows.map((row) => <tr key={row.key}><td>{row.key}</td>{row.fields.flatMap((field) => [<td key={`${field.label}-a`}>{formatAmount(field.amountA)}</td>, <td key={`${field.label}-b`}>{formatAmount(field.amountB)}</td>, <td key={`${field.label}-d`}>{formatAmount(field.difference)}</td>, <td key={`${field.label}-p`}>{formatPercentage(field.percentage)}</td>])}<td><strong>{statusLabel(row.status)}</strong></td></tr>)}
                {visibleRows.length === 0 && <tr><td colSpan={fields.length * 4 + 2}>No hay resultados para este filtro.</td></tr>}
              </tbody>
            </table>
          </div>
          {(result.rows.filter((row) => filter === "TODOS" || row.status === filter).length > MAX_PREVIEW) && <p>La vista muestra los primeros {MAX_PREVIEW} resultados; el CSV exportado incluye todos los resultados distintos de “sin cambio”.</p>}
        </section>
      )}
    </div>
  );
}
