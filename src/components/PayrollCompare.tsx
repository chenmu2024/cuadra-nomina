import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { detectCsvDelimiter, parseCsv, toCsv, type CsvDelimiter } from "../lib/csv";
import {
  comparePayrollRows,
  detectColumn,
  findAmbiguousAmountCells,
  inspectPayrollRows,
  validatePayrollMappings,
  type CompareResult,
  type DifferenceStatus,
  type DuplicateHandling,
  type FieldMapping,
  type KeyMapping,
  type NumericFormat,
  type PayrollCell,
  type PayrollDataQuality,
  type PayrollInputRow,
  type Tolerance,
} from "../lib/payroll-compare";

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_ROWS = 20_000;
const RESULTS_PER_PAGE = 50;

interface RawSheet { name: string; rows: PayrollInputRow[]; }
interface WorkbookData { fileName: string; sheets: RawSheet[]; kind: "csv" | "xlsx"; delimiter?: CsvDelimiter; formulaCellCount: number; }
interface SheetData { fileName: string; headers: string[]; rows: PayrollInputRow[]; }
type ResultFilter = "TODOS" | DifferenceStatus;
type SortOrder = "DIFFERENCE" | "PERCENTAGE" | "REFERENCE";

function displayText(value: unknown, numberFormat?: string): string {
  if (value == null) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "number" && /^0+$/.test(numberFormat ?? "")) return String(Math.trunc(value)).padStart(numberFormat!.length, "0");
  return String(value).trim();
}

function makeCell(value: unknown, numberFormat?: string): { cell: PayrollCell; formula: boolean } {
  if (typeof value === "object" && value && "formula" in value) {
    const result = (value as { result?: unknown }).result;
    const rawValue = typeof result === "number" || typeof result === "string" ? result : null;
    return { cell: { displayText: displayText(rawValue, numberFormat), rawValue }, formula: true };
  }
  const rawValue = typeof value === "number" || typeof value === "string" ? value : null;
  return { cell: { displayText: displayText(value, numberFormat), rawValue }, formula: false };
}

function cellText(cell: PayrollInputRow[number]) { return cell == null ? "" : typeof cell === "object" ? cell.displayText : String(cell); }
function isEmptyRow(row: PayrollInputRow) { return row.every((cell) => !cellText(cell).trim()); }
function headerKey(value: string) { return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("es").replace(/[^\p{L}\p{N}]+/gu, " ").trim(); }
function formatAmount(value: number | null, decimals = 2) { return value == null ? "—" : new Intl.NumberFormat("es", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(value); }
function signedAmount(value: number | null, decimals = 2) { return value == null ? "—" : `${value > 0 ? "+" : ""}${formatAmount(value, decimals)}`; }
function formatPercentage(value: number | null) { return value == null ? "—" : `${new Intl.NumberFormat("es", { maximumFractionDigits: 2 }).format(value)} %`; }
function statusLabel(status: DifferenceStatus) { return status.replaceAll("_", " ").toLocaleLowerCase("es"); }

async function readWorkbook(file: File): Promise<WorkbookData> {
  const extension = file.name.toLocaleLowerCase("es").split(".").pop();
  if (extension !== "csv" && extension !== "xlsx") throw new Error("Selecciona un archivo .xlsx o .csv.");
  if (file.size > MAX_BYTES) throw new Error("El archivo supera el límite de 10 MB.");
  if (extension === "csv") {
    const text = await file.text();
    const delimiter = detectCsvDelimiter(text);
    return { fileName: file.name, kind: "csv", delimiter, formulaCellCount: 0, sheets: [{ name: "CSV", rows: parseCsv(text, delimiter).map((row, index) => Object.assign(row.map((value) => ({ displayText: value, rawValue: value })), { sourceRowNumber: index + 1 })) }] };
  }
  const excelModule = await import("exceljs");
  const workbook = new excelModule.Workbook();
  await workbook.xlsx.load(await file.arrayBuffer());
  let formulaCellCount = 0;
  const sheets = workbook.worksheets.map<RawSheet>((worksheet) => {
    const rows: PayrollInputRow[] = [];
    worksheet.eachRow({ includeEmpty: true }, (row) => {
      const values: PayrollCell[] = [];
      for (let column = 1; column <= row.cellCount; column += 1) {
        const parsed = makeCell(row.getCell(column).value, row.getCell(column).numFmt);
        if (parsed.formula) formulaCellCount += 1;
        values.push(parsed.cell);
      }
      rows.push(Object.assign(values, { sourceRowNumber: row.number }));
    });
    while (rows.length && isEmptyRow(rows.at(-1) ?? [])) rows.pop();
    return { name: worksheet.name, rows };
  });
  if (!sheets.length) throw new Error("El libro no contiene hojas.");
  return { fileName: file.name, kind: "xlsx", formulaCellCount, sheets };
}

function toSheetData(workbook: WorkbookData, sheetIndex: number, headerRow: number): SheetData {
  const source = workbook.sheets[sheetIndex];
  if (!source || source.rows.length < 2) throw new Error("La hoja necesita una fila de encabezados y al menos una fila de datos.");
  if (headerRow < 0 || headerRow >= source.rows.length - 1) throw new Error("La fila de encabezados no deja filas de datos para comparar.");
  const rows = source.rows.slice(headerRow + 1).map((row, dataIndex) => Object.assign([...row], { sourceRowNumber: row.sourceRowNumber ?? headerRow + dataIndex + 2 }));
  if (rows.length > MAX_ROWS) throw new Error(`La hoja supera el límite de ${MAX_ROWS.toLocaleString("es")} filas.`);
  const headers = source.rows[headerRow].map((cell, index) => cellText(cell) || `Columna ${index + 1}`);
  if (headers.length < 2) throw new Error("La hoja necesita al menos dos columnas.");
  return { fileName: workbook.fileName, headers, rows };
}

function suggestKeys(sheetA: SheetData | null, sheetB: SheetData | null): KeyMapping[] {
  if (!sheetA || !sheetB) return [];
  const a = detectColumn(sheetA.headers, "key");
  const b = detectColumn(sheetB.headers, "key");
  return a >= 0 && b >= 0 ? [{ label: sheetA.headers[a], keyIndexA: a, keyIndexB: b }] : [];
}

function suggestFields(sheetA: SheetData | null, sheetB: SheetData | null): FieldMapping[] {
  if (!sheetA || !sheetB) return [];
  const exact = sheetA.headers.flatMap((headerA, indexA) => {
    if (detectColumn([headerA], "amount") !== 0) return [];
    const indexB = sheetB.headers.findIndex((headerB) => headerKey(headerA) === headerKey(headerB));
    return indexB >= 0 && detectColumn([sheetB.headers[indexB]], "amount") === 0 ? [{ label: headerA, amountIndexA: indexA, amountIndexB: indexB }] : [];
  });
  if (exact.length) return exact;
  const a = detectColumn(sheetA.headers, "amount");
  const b = detectColumn(sheetB.headers, "amount");
  return a >= 0 && b >= 0 ? [{ label: sheetA.headers[a], amountIndexA: a, amountIndexB: b }] : [];
}

function QualityPanel({ label, quality }: { label: string; quality: PayrollDataQuality }) {
  const requiresReview = quality.invalidKeyRows.length || quality.duplicateKeys.length || quality.invalidAmounts;
  return <section className="quality-panel" aria-label={`Calidad de datos del archivo ${label}`}>
    <h4>Archivo {label}: {requiresReview ? "requiere revisión" : "listo para comparar"}</h4>
    <dl>
      <div><dt>Filas leídas</dt><dd>{quality.totalRows}</dd></div>
      <div><dt>Claves completas</dt><dd>{quality.completeKeyRows}</dd></div>
      <div><dt>Claves incompletas</dt><dd>{quality.invalidKeyRows.length}</dd></div>
      <div><dt>Claves duplicadas</dt><dd>{quality.duplicateKeys.length}</dd></div>
      <div><dt>Importes por revisar</dt><dd>{quality.invalidAmounts}</dd></div>
    </dl>
    {quality.invalidKeyRows.length > 0 && <p className="error">Filas sin clave completa: {quality.invalidKeyRows.slice(0, 10).map((row) => row.rowNumber).join(", ")}{quality.invalidKeyRows.length > 10 ? "…" : ""}</p>}
  </section>;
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
  const [keyMappings, setKeyMappings] = useState<KeyMapping[]>([]);
  const [fields, setFields] = useState<FieldMapping[]>([]);
  const [numericFormatA, setNumericFormatA] = useState<NumericFormat>("auto");
  const [numericFormatB, setNumericFormatB] = useState<NumericFormat>("auto");
  const [duplicateHandling, setDuplicateHandling] = useState<DuplicateHandling>("block");
  const [toleranceKind, setToleranceKind] = useState<Tolerance["kind"]>("exact");
  const [toleranceValue, setToleranceValue] = useState("0.01");
  const [result, setResult] = useState<CompareResult | null>(null);
  const [filter, setFilter] = useState<ResultFilter>("TODOS");
  const [sortOrder, setSortOrder] = useState<SortOrder>("DIFFERENCE");
  const [resultQuery, setResultQuery] = useState("");
  const [resultPage, setResultPage] = useState(1);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (sheetA && sheetB) setKeyMappings((current) => current.length ? current : suggestKeys(sheetA, sheetB)); }, [sheetA, sheetB]);
  useEffect(() => { if (sheetA && sheetB) setFields((current) => current.length ? current : suggestFields(sheetA, sheetB)); }, [sheetA, sheetB]);

  function applySheet(side: "A" | "B", workbook: WorkbookData, sheetIndex: number, headerRow: number) {
    const sheet = toSheetData(workbook, sheetIndex, headerRow);
    if (side === "A") { setSheetA(sheet); setSheetIndexA(sheetIndex); setHeaderRowA(headerRow); } else { setSheetB(sheet); setSheetIndexB(sheetIndex); setHeaderRowB(headerRow); }
    setKeyMappings([]); setFields([]); setResult(null); setError("");
  }
  async function load(event: ChangeEvent<HTMLInputElement>, side: "A" | "B") {
    const file = event.target.files?.[0]; if (!file) return;
    setBusy(true); setError(""); setResult(null);
    try { const workbook = await readWorkbook(file); applySheet(side, workbook, 0, 0); if (side === "A") setWorkbookA(workbook); else setWorkbookB(workbook); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "No se pudo leer el archivo."); if (side === "A") { setWorkbookA(null); setSheetA(null); } else { setWorkbookB(null); setSheetB(null); } }
    finally { setBusy(false); }
  }
  function changeSheet(side: "A" | "B", index: number, headerRow = 0) { const workbook = side === "A" ? workbookA : workbookB; if (!workbook) return; try { applySheet(side, workbook, index, headerRow); } catch (caught) { setError(caught instanceof Error ? caught.message : "No se pudo configurar la hoja."); } }
  function addKey() { if (sheetA && sheetB) { setKeyMappings((current) => [...current, { label: `Clave ${current.length + 1}`, keyIndexA: detectColumn(sheetA.headers, "key"), keyIndexB: detectColumn(sheetB.headers, "key") }]); setResult(null); } }
  function updateKey(index: number, update: Partial<KeyMapping>) { setKeyMappings((current) => current.map((key, current) => current === index ? { ...key, ...update } : key)); setResult(null); }
  function addField() { if (sheetA && sheetB) { setFields((current) => [...current, { label: `Campo ${current.length + 1}`, amountIndexA: detectColumn(sheetA.headers, "amount"), amountIndexB: detectColumn(sheetB.headers, "amount") }]); setResult(null); } }
  function updateField(index: number, update: Partial<FieldMapping>) { setFields((current) => current.map((field, current) => current === index ? { ...field, ...update } : field)); setResult(null); }

  const qualityA = useMemo(() => sheetA && keyMappings.length && fields.length ? inspectPayrollRows(sheetA.rows, keyMappings, fields, "A", numericFormatA) : null, [fields, keyMappings, numericFormatA, sheetA]);
  const qualityB = useMemo(() => sheetB && keyMappings.length && fields.length ? inspectPayrollRows(sheetB.rows, keyMappings, fields, "B", numericFormatB) : null, [fields, keyMappings, numericFormatB, sheetB]);
  function compare() {
    if (!sheetA || !sheetB) return;
    if (!keyMappings.length || keyMappings.some((key) => key.keyIndexA < 0 || key.keyIndexB < 0 || !key.label.trim())) { setError("Añade y completa al menos un componente de clave para cada archivo."); return; }
    if (!fields.length || fields.some((field) => field.amountIndexA < 0 || field.amountIndexB < 0 || !field.label.trim())) { setError("Añade y completa al menos un campo de importe para comparar."); return; }
    const mappingError = validatePayrollMappings(keyMappings, fields);
    if (mappingError) { setError(mappingError); return; }
    if (fields.some((field) => keyMappings.some((key) => key.keyIndexA === field.amountIndexA || key.keyIndexB === field.amountIndexB))) { setError("Las columnas de importe no pueden formar parte de la clave de comparación."); return; }
    if (numericFormatA === "auto" && findAmbiguousAmountCells(sheetA.rows, fields.map((field) => field.amountIndexA))) { setError("El archivo A contiene importes de texto ambiguos, por ejemplo 1000.000. Confirma su formato numérico antes de comparar."); return; }
    if (numericFormatB === "auto" && findAmbiguousAmountCells(sheetB.rows, fields.map((field) => field.amountIndexB))) { setError("El archivo B contiene importes de texto ambiguos, por ejemplo 1000.000. Confirma su formato numérico antes de comparar."); return; }
    const tolerance = Number(toleranceValue);
    if (toleranceKind !== "exact" && (!Number.isFinite(tolerance) || tolerance < 0)) { setError("Indica una tolerancia válida, igual o mayor que cero."); return; }
    if (fields.some((field) => field.tolerance && field.tolerance.kind !== "exact" && (!Number.isFinite(field.tolerance.value) || (field.tolerance.value ?? -1) < 0))) { setError("Cada tolerancia personalizada debe ser igual o mayor que cero."); return; }
    setError(""); setFilter("TODOS"); setResultQuery(""); setResultPage(1); setResult(comparePayrollRows(sheetA.rows, sheetB.rows, { keyMappings, fields, duplicateHandling, numericFormatA, numericFormatB, tolerance: toleranceKind === "exact" ? { kind: "exact" } : { kind: toleranceKind, value: tolerance } }));
  }
  function clear() { setWorkbookA(null); setWorkbookB(null); setSheetA(null); setSheetB(null); setKeyMappings([]); setFields([]); setResult(null); setError(""); }
  function exportDifferences() {
    if (!result || result.blocked) return;
    const header = ["clave", "estado", "mayor_diferencia", "campo_mayor_diferencia", "mayor_porcentaje", ...fields.flatMap((field) => [`${field.label}_archivo_a`, `${field.label}_archivo_b`, `${field.label}_diferencia`, `${field.label}_porcentaje`, `${field.label}_estado`])];
    const rows = result.rows.filter((row) => row.status !== "SIN_CAMBIO" && row.status !== "DENTRO_TOLERANCIA").map((row) => [row.key, row.status, row.maxAbsoluteDifference, row.maxDifferenceField, row.maxPercentage, ...row.fields.flatMap((field) => [field.amountA, field.amountB, field.difference, field.percentage, field.status])]);
    const blob = new Blob(["\uFEFF", toCsv([header, ...rows])], { type: "text/csv;charset=utf-8" }); const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = "anomalías-nomina.csv"; link.click(); URL.revokeObjectURL(url);
  }

  const counts = result?.rows.reduce<Record<string, number>>((summary, row) => { summary[row.status] = (summary[row.status] ?? 0) + 1; return summary; }, {}) ?? {};
  const topDifferences = [...(result?.rows.filter((row) => row.status !== "SIN_CAMBIO" && row.status !== "DENTRO_TOLERANCIA") ?? [])].sort((left, right) => (right.maxAbsoluteDifference ?? -1) - (left.maxAbsoluteDifference ?? -1)).slice(0, 10);
  const matchedRows = useMemo(() => !result || result.blocked ? [] : result.rows.filter((row) => (filter === "TODOS" || row.status === filter) && row.key.toLocaleLowerCase("es").includes(resultQuery.trim().toLocaleLowerCase("es"))).sort((left, right) => sortOrder === "REFERENCE" ? left.key.localeCompare(right.key, "es") : sortOrder === "PERCENTAGE" ? (right.maxPercentage ?? -1) - (left.maxPercentage ?? -1) : (right.maxAbsoluteDifference ?? -1) - (left.maxAbsoluteDifference ?? -1)), [filter, result, resultQuery, sortOrder]);
  const totalResultPages = Math.max(1, Math.ceil(matchedRows.length / RESULTS_PER_PAGE));
  const visibleRows = matchedRows.slice((Math.min(resultPage, totalResultPages) - 1) * RESULTS_PER_PAGE, Math.min(resultPage, totalResultPages) * RESULTS_PER_PAGE);

  const mappingRows = (type: "key" | "field") => type === "key" ? keyMappings : fields;
  const formatSelect = (side: "A" | "B") => <div className="field"><label htmlFor={`numeric-format-${side}`}>Formato numérico {side}</label><select id={`numeric-format-${side}`} value={side === "A" ? numericFormatA : numericFormatB} onChange={(event) => { if (side === "A") setNumericFormatA(event.target.value as NumericFormat); else setNumericFormatB(event.target.value as NumericFormat); setResult(null); }}><option value="auto">Detectar automáticamente</option><option value="decimal-comma">1.234,56</option><option value="decimal-dot">1,234.56 / 1234.56</option></select></div>;

  return <div className="panel">
    <div className="privacy-badge">● Procesamiento local: los archivos no salen de tu navegador</div>
    <div className="compare-upload-grid">{(["A", "B"] as const).map((side) => {
      const workbook = side === "A" ? workbookA : workbookB; const sheet = side === "A" ? sheetA : sheetB; const sheetIndex = side === "A" ? sheetIndexA : sheetIndexB; const headerRow = side === "A" ? headerRowA : headerRowB; const maxHeader = workbook ? Math.max(1, Math.min(25, (workbook.sheets[sheetIndex]?.rows.length ?? 2) - 1)) : 1;
      return <section className="compare-file" key={side}><h3>Archivo {side}</h3><p>{side === "A" ? "Periodo o versión anterior" : "Periodo o versión nueva"}</p><input aria-label={`Seleccionar archivo ${side}`} type="file" accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" onChange={(event) => load(event, side)} disabled={busy} />{sheet && workbook && <><p className="file-ready"><strong>{sheet.fileName}</strong> · {sheet.rows.length.toLocaleString("es")} filas</p>{workbook.kind === "csv" && <p><small>Separador detectado: <strong>{workbook.delimiter === "\t" ? "tabulación" : workbook.delimiter}</strong></small></p>}<div className="field"><label htmlFor={`sheet-${side}`}>Hoja</label><select id={`sheet-${side}`} value={sheetIndex} onChange={(event) => changeSheet(side, Number(event.target.value))}>{workbook.sheets.map((source, index) => <option value={index} key={`${source.name}-${index}`}>{source.name}</option>)}</select></div><div className="field"><label htmlFor={`header-${side}`}>Fila de encabezados</label><input id={`header-${side}`} type="number" min="1" max={maxHeader} value={headerRow + 1} onChange={(event) => changeSheet(side, sheetIndex, Math.min(maxHeader - 1, Math.max(0, Number(event.target.value) - 1)))} /></div></>}</section>;
    })}</div>
    <p><small>Formatos admitidos: XLSX y CSV; máximo 10 MB y 20.000 filas por archivo. Elige la hoja y la fila de encabezados reales. No uses nombres ni datos bancarios si una referencia anónima es suficiente.</small></p>
    {(workbookA?.formulaCellCount ?? 0) + (workbookB?.formulaCellCount ?? 0) > 0 && <div className="notice info"><p>Estos archivos contienen {(workbookA?.formulaCellCount ?? 0) + (workbookB?.formulaCellCount ?? 0)} celdas con fórmula. CuadraNómina no ejecuta fórmulas: usa únicamente el resultado guardado por Excel.</p></div>}
    {sheetA && sheetB && <section className="compare-config"><h3>Clave, campos y reglas de comparación</h3><p>Relaciona cada parte de la clave y cada importe entre ambos archivos. El orden de los campos en Excel no cambia la clave.</p><h4>Componentes de clave</h4><div className="compare-mappings">{mappingRows("key").map((mapping, index) => { const key = mapping as KeyMapping; return <div className="compare-mapping" key={`key-${index}`}><div className="field"><label>Nombre</label><input value={key.label} onChange={(event) => updateKey(index, { label: event.target.value })} /></div><div className="field"><label>Archivo A</label><select value={key.keyIndexA} onChange={(event) => updateKey(index, { keyIndexA: Number(event.target.value) })}><option value={-1}>Selecciona una columna</option>{sheetA.headers.map((header, column) => <option value={column} key={`${header}-${column}`}>{header}</option>)}</select></div><div className="field"><label>Archivo B</label><select value={key.keyIndexB} onChange={(event) => updateKey(index, { keyIndexB: Number(event.target.value) })}><option value={-1}>Selecciona una columna</option>{sheetB.headers.map((header, column) => <option value={column} key={`${header}-${column}`}>{header}</option>)}</select></div><button className="button secondary compact-button" type="button" onClick={() => { setKeyMappings((current) => current.filter((_, currentIndex) => currentIndex !== index)); setResult(null); }}>Quitar</button></div>; })}</div><div className="button-row"><button className="button secondary" type="button" onClick={addKey}>Añadir componente de clave</button></div><h4>Campos a comparar</h4><div className="compare-mappings">{mappingRows("field").map((mapping, index) => { const field = mapping as FieldMapping; const customTolerance = field.tolerance?.kind ?? "general"; return <div className="compare-mapping" key={`field-${index}`}><div className="field"><label>Concepto</label><input value={field.label} onChange={(event) => updateField(index, { label: event.target.value })} /></div><div className="field"><label>Archivo A</label><select value={field.amountIndexA} onChange={(event) => updateField(index, { amountIndexA: Number(event.target.value) })}><option value={-1}>Selecciona una columna</option>{sheetA.headers.map((header, column) => <option value={column} key={`${header}-${column}`}>{header}</option>)}</select></div><div className="field"><label>Archivo B</label><select value={field.amountIndexB} onChange={(event) => updateField(index, { amountIndexB: Number(event.target.value) })}><option value={-1}>Selecciona una columna</option>{sheetB.headers.map((header, column) => <option value={column} key={`${header}-${column}`}>{header}</option>)}</select></div><div className="field"><label>Unidad</label><select value={field.unit ?? "amount"} onChange={(event) => updateField(index, { unit: event.target.value as FieldMapping["unit"] })}><option value="amount">Importe</option><option value="hours">Horas</option><option value="factor">Factor</option><option value="quantity">Cantidad</option></select></div><div className="field"><label>Decimales</label><input type="number" min="0" max="6" value={field.decimals ?? 2} onChange={(event) => updateField(index, { decimals: Math.min(6, Math.max(0, Number(event.target.value))) })} /></div><div className="field"><label>Valores vacíos</label><select value={field.blankPolicy ?? "review"} onChange={(event) => updateField(index, { blankPolicy: event.target.value as FieldMapping["blankPolicy"] })}><option value="review">Revisar</option><option value="zero">Tratar como 0</option></select></div><div className="field"><label>Tolerancia</label><select value={customTolerance} onChange={(event) => { const kind = event.target.value; updateField(index, { tolerance: kind === "general" ? undefined : kind === "exact" ? { kind: "exact" } : { kind: kind as "absolute" | "percent", value: field.tolerance?.value ?? 0.01 } }); }}><option value="general">Regla general</option><option value="exact">Exacta</option><option value="absolute">Importe</option><option value="percent">Porcentaje</option></select></div>{field.tolerance && field.tolerance.kind !== "exact" && <div className="field"><label>Máximo</label><input inputMode="decimal" value={field.tolerance.value ?? ""} onChange={(event) => updateField(index, { tolerance: { ...field.tolerance!, value: Number(event.target.value) } })} /></div>}<button className="button secondary compact-button" type="button" onClick={() => { setFields((current) => current.filter((_, currentIndex) => currentIndex !== index)); setResult(null); }}>Quitar</button></div>; })}</div><div className="button-row"><button className="button secondary" type="button" onClick={addField}>Añadir campo</button></div><div className="compare-options">{formatSelect("A")}{formatSelect("B")}<div className="field"><label htmlFor="tolerance-kind">Tolerancia general</label><select id="tolerance-kind" value={toleranceKind} onChange={(event) => { setToleranceKind(event.target.value as Tolerance["kind"]); setResult(null); }}><option value="exact">Coincidencia exacta</option><option value="absolute">Importe absoluto</option><option value="percent">Porcentaje sobre archivo A</option></select></div>{toleranceKind !== "exact" && <div className="field"><label htmlFor="tolerance-value">{toleranceKind === "absolute" ? "Importe máximo" : "Porcentaje máximo"}</label><input id="tolerance-value" inputMode="decimal" value={toleranceValue} onChange={(event) => { setToleranceValue(event.target.value); setResult(null); }} /></div>}</div></section>}
    {qualityA && qualityB && <section className="quality-grid"><QualityPanel label="A" quality={qualityA} /><QualityPanel label="B" quality={qualityB} /></section>}
    {qualityA && qualityB && <section className="mapping-preview"><h3>Vista previa de la configuración</h3><div className="preview-grid">{(["A", "B"] as const).map((side) => { const quality = side === "A" ? qualityA : qualityB; return <div key={side}><h4>Archivo {side}</h4><div className="table-wrap"><table><thead><tr><th>Fila</th><th>Clave</th>{fields.map((field) => <th key={field.label}>{field.label}</th>)}</tr></thead><tbody>{quality.previews.slice(0, 5).map((row) => <tr key={row.rowNumber}><td>{row.rowNumber}</td><td>{row.key ?? <strong>Clave incompleta</strong>}</td>{row.values.map((value, index) => <td key={index}>{formatAmount(value, fields[index]?.decimals ?? 2)}</td>)}</tr>)}</tbody></table></div></div>; })}</div></section>}
    {busy && <p role="status">Leyendo el archivo en tu dispositivo…</p>}{error && <p className="error" role="alert">{error}</p>}
    <div className="button-row"><button className="button" type="button" onClick={compare} disabled={!sheetA || !sheetB || busy}>Comparar archivos</button><button className="button secondary" type="button" onClick={clear}>Limpiar datos locales</button>{result && !result.blocked && <button className="button secondary" type="button" onClick={exportDifferences}>Exportar anomalías CSV</button>}</div>
    {result?.blocked && (result.invalidKeyRowsA.length || result.invalidKeyRowsB.length ? <section className="notice" aria-live="polite"><h3>La comparación está detenida por claves incompletas</h3><p>Archivo A: {result.invalidKeyRowsA.length} filas; archivo B: {result.invalidKeyRowsB.length} filas. Completa las claves o corrige el mapeo: estas filas no se ignoran.</p></section> : <section className="notice" aria-live="polite"><h3>Se detectaron claves duplicadas: la comparación está detenida</h3><p>Archivo A: {result.duplicateKeysA.length}; archivo B: {result.duplicateKeysB.length}. CuadraNómina no decide por ti cuál fila usar.</p><fieldset className="duplicate-options"><legend>Tratamiento de claves repetidas</legend><label><input type="radio" name="duplicates" checked={duplicateHandling === "block"} onChange={() => setDuplicateHandling("block")} /> Bloquear y corregir los archivos</label><label><input type="radio" name="duplicates" checked={duplicateHandling === "sum"} onChange={() => setDuplicateHandling("sum")} /> Sumar importes por clave</label><label><input type="radio" name="duplicates" checked={duplicateHandling === "last"} onChange={() => setDuplicateHandling("last")} /> Usar la última fila de cada clave</label><label><input type="radio" name="duplicates" checked={duplicateHandling === "separate"} onChange={() => setDuplicateHandling("separate")} /> Comparar filas repetidas por su orden</label></fieldset><button className="button" type="button" onClick={compare} disabled={duplicateHandling === "block"}>Comparar con la opción elegida</button></section>)}
    {result && !result.blocked && <section aria-live="polite">
      <div className="summary-row"><span className="chip diff">{counts.CAMBIO ?? 0} cambios</span><span className="chip review">{counts.DENTRO_TOLERANCIA ?? 0} dentro de tolerancia</span><span className="chip">{counts.SOLO_ARCHIVO_A ?? 0} solo en A</span><span className="chip">{counts.SOLO_ARCHIVO_B ?? 0} solo en B</span><span className="chip ok">{counts.SIN_CAMBIO ?? 0} sin cambio</span><span className="chip review">{counts.IMPORTE_INVALIDO ?? 0} importes por revisar</span></div>
      <section className="control-totals"><h3>Totales efectivos de comparación</h3><p>Aplican la opción elegida para claves repetidas.</p><div className="table-wrap"><table><thead><tr><th>Campo</th><th>Total A</th><th>Total B</th><th>Diferencia</th><th>Valores válidos A/B</th></tr></thead><tbody>{result.controlTotals.map((total) => <tr key={total.label}><td>{total.label}</td><td>{formatAmount(total.totalA, total.decimals)}</td><td>{formatAmount(total.totalB, total.decimals)}</td><td>{signedAmount(total.difference, total.decimals)}</td><td>{total.validValuesA} / {total.validValuesB}</td></tr>)}</tbody></table></div></section>
      {topDifferences.length > 0 && <div className="top-differences"><h3>Mayores diferencias por revisar</h3><ol>{topDifferences.map((row) => { const field = row.fields.find((candidate) => candidate.label === row.maxDifferenceField); return <li key={row.key}><strong>{row.key}</strong> · {row.maxDifferenceField} · {signedAmount(field?.difference ?? null, field?.decimals ?? 2)}</li>; })}</ol></div>}
      <div className="compare-result-controls"><div className="field"><label htmlFor="result-filter">Mostrar</label><select id="result-filter" value={filter} onChange={(event) => { setFilter(event.target.value as ResultFilter); setResultPage(1); }}><option value="TODOS">Todos</option><option value="CAMBIO">Cambios</option><option value="DENTRO_TOLERANCIA">Dentro de tolerancia</option><option value="SOLO_ARCHIVO_A">Solo en A</option><option value="SOLO_ARCHIVO_B">Solo en B</option><option value="IMPORTE_INVALIDO">Importes por revisar</option><option value="SIN_CAMBIO">Sin cambio</option></select></div><div className="field"><label htmlFor="result-sort">Ordenar</label><select id="result-sort" value={sortOrder} onChange={(event) => { setSortOrder(event.target.value as SortOrder); setResultPage(1); }}><option value="DIFFERENCE">Mayor diferencia</option><option value="PERCENTAGE">Mayor diferencia porcentual</option><option value="REFERENCE">Referencia A–Z</option></select></div><div className="field"><label htmlFor="result-query">Buscar clave</label><input id="result-query" value={resultQuery} onChange={(event) => { setResultQuery(event.target.value); setResultPage(1); }} placeholder="EMP-001" /></div></div>
      <div className="table-wrap"><table><thead><tr><th>Referencia</th>{fields.flatMap((field) => [<th key={`${field.label}-a`}>{field.label} A</th>, <th key={`${field.label}-b`}>{field.label} B</th>, <th key={`${field.label}-d`}>Diferencia</th>, <th key={`${field.label}-p`}>%</th>, <th key={`${field.label}-s`}>Estado {field.label}</th>])}<th>Estado general</th></tr></thead><tbody>{visibleRows.map((row) => <tr key={row.key}><td>{row.key}</td>{row.fields.flatMap((field) => [<td key={`${field.label}-a`}>{formatAmount(field.amountA, field.decimals)}</td>, <td key={`${field.label}-b`}>{formatAmount(field.amountB, field.decimals)}</td>, <td key={`${field.label}-d`}>{signedAmount(field.difference, field.decimals)}</td>, <td key={`${field.label}-p`}>{formatPercentage(field.percentage)}</td>, <td key={`${field.label}-s`}><span className={`field-status field-status-${field.status}`}>{statusLabel(field.status)}</span></td>])}<td><strong>{statusLabel(row.status)}</strong></td></tr>)}{visibleRows.length === 0 && <tr><td colSpan={fields.length * 5 + 2}>No hay resultados para este filtro.</td></tr>}</tbody></table></div>
      <div className="pagination" aria-label="Paginación de resultados"><button className="button secondary compact-button" type="button" onClick={() => setResultPage((page) => Math.max(1, page - 1))} disabled={resultPage <= 1}>Anterior</button><span>Página {Math.min(resultPage, totalResultPages)} de {totalResultPages} · {matchedRows.length.toLocaleString("es")} resultados</span><button className="button secondary compact-button" type="button" onClick={() => setResultPage((page) => Math.min(totalResultPages, page + 1))} disabled={resultPage >= totalResultPages}>Siguiente</button></div>
    </section>}
  </div>;
}
