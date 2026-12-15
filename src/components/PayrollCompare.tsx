import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { decodeCsv, detectCsvDelimiter, parseCsv, toCsv, type CsvDelimiter, type CsvEncoding } from "../lib/csv";
import {
  comparePayrollRows,
  compareDifferenceSeverity,
  comparisonDimension,
  controlTotalPartialState,
  differenceHighlight,
  detectColumn,
  findAmbiguousAmountCells,
  parseToleranceInput,
  inspectPayrollRows,
  suggestPayrollFieldMappings,
  validatePayrollMappings,
  PAYROLL_COMPARE_VERSION,
  suggestPayrollHeaderRow,
  suggestPayrollKeyMappings,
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
import type { PlanCode } from "../lib/plans";
import { trackEvent } from "../lib/analytics";
import { preflightXlsx, XLSX_IMPORT_LIMITS } from "../lib/xlsx-preflight";

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_ROWS = 20_000;
const RESULTS_PER_PAGE = 50;

interface RawSheet { name: string; rows: PayrollInputRow[]; }
interface WorkbookData { fileName: string; sheets: RawSheet[]; kind: "csv" | "xlsx"; delimiter?: CsvDelimiter; detectedEncoding?: Exclude<CsvEncoding, "auto">; formulaCellCount: number; }
interface SheetData { fileName: string; headers: string[]; rows: PayrollInputRow[]; }
type ResultFilter = "TODOS" | DifferenceStatus;
type SortOrder = "DIFFERENCE" | "PERCENTAGE" | "REFERENCE";
interface ProfileCompany { organizationId: string; name: string; }
interface StoredProfile {
  id: string;
  name: string;
  updatedAt?: string;
  configuration: {
    version: number; engineVersion?: string; sheetAName: string; sheetBName: string; sheetAIndex?: number; sheetBIndex?: number; headerRowA: number; headerRowB: number;
    keyMappings: Array<{ label: string; columnA: string; columnB: string; columnAIndex?: number; columnBIndex?: number }>;
    fields: Array<{ label: string; columnA: string; columnB: string; columnAIndex?: number; columnBIndex?: number; decimals: number; unit: FieldMapping["unit"]; currency?: FieldMapping["currency"]; blankPolicy: FieldMapping["blankPolicy"]; tolerance?: Tolerance }>;
    importA?: { encoding: CsvEncoding; delimiter: CsvDelimiter | "auto" }; importB?: { encoding: CsvEncoding; delimiter: CsvDelimiter | "auto" };
    effectiveImportA?: { kind: "csv"; encoding: Exclude<CsvEncoding, "auto">; delimiter: CsvDelimiter } | { kind: "xlsx" }; effectiveImportB?: { kind: "csv"; encoding: Exclude<CsvEncoding, "auto">; delimiter: CsvDelimiter } | { kind: "xlsx" };
    numericFormatA: NumericFormat; numericFormatB: NumericFormat; duplicateHandling: DuplicateHandling; tolerance: Tolerance;
  };
}
interface ProfileBootstrap {
  session: { user: { id: string } } | null;
  companies?: ProfileCompany[];
  plan?: PlanCode;
  limits?: { comparisonProfileLimit: number; comparisonSummaryLimit: number };
  usage?: { comparisonProfiles?: number; comparisonSummaries?: number };
}

function displayText(value: unknown, numberFormat?: string): string {
  if (value == null) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "number" && /^0+$/.test(numberFormat ?? "")) return String(Math.trunc(value)).padStart(numberFormat!.length, "0");
  return String(value).trim();
}

function makeCell(value: unknown, numberFormat?: string): { cell: PayrollCell; formula: boolean } {
  if (typeof value === "object" && value && ("formula" in value || "sharedFormula" in value)) {
    const result = (value as { result?: unknown }).result;
    const rawValue = typeof result === "number" || typeof result === "string" ? result : null;
    return { cell: { displayText: displayText(rawValue, numberFormat), rawValue }, formula: true };
  }
  if (typeof value === "object" && value && "richText" in value) {
    const text = (value as { richText: Array<{ text: string }> }).richText.map((part) => part.text).join("");
    return { cell: { displayText: text.trim(), rawValue: text }, formula: false };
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
function rowCountBucket(value: number): "1-100" | "101-500" | "501-2000" | "2001-10000" | "10001+" { return value <= 100 ? "1-100" : value <= 500 ? "101-500" : value <= 2_000 ? "501-2000" : value <= 10_000 ? "2001-10000" : "10001+"; }
function fieldCountBucket(value: number): "1" | "2-5" | "6-10" | "11+" { return value <= 1 ? "1" : value <= 5 ? "2-5" : value <= 10 ? "6-10" : "11+"; }
async function accountApi<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(path, { credentials: "same-origin", ...options, headers: options?.body ? { "content-type": "application/json", ...options.headers } : options?.headers });
  const payload = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) throw new Error(typeof payload.message === "string" ? payload.message : "No se pudo completar la solicitud.");
  return payload as T;
}

export async function readWorkbook(file: File, csvEncoding: CsvEncoding = "auto", csvDelimiter: CsvDelimiter | "auto" = "auto"): Promise<WorkbookData> {
  const extension = file.name.toLocaleLowerCase("es").split(".").pop();
  if (extension !== "csv" && extension !== "xlsx") throw new Error("Selecciona un archivo .xlsx o .csv.");
  if (file.size > MAX_BYTES) throw new Error("El archivo supera el límite de 10 MB.");
  if (extension === "csv") {
    const decoded = decodeCsv(await file.arrayBuffer(), csvEncoding);
    const delimiter = csvDelimiter === "auto" ? detectCsvDelimiter(decoded.text) : csvDelimiter;
    return { fileName: file.name, kind: "csv", delimiter, detectedEncoding: decoded.detectedEncoding, formulaCellCount: 0, sheets: [{ name: "CSV", rows: parseCsv(decoded.text, delimiter, true).map((row) => Object.assign(row.map((value) => ({ displayText: value, rawValue: value })), { sourceRowNumber: row.sourceRowNumber })) }] };
  }
  const buffer = await file.arrayBuffer();
  await preflightXlsx(buffer, XLSX_IMPORT_LIMITS.compare);
  const excelModule = await import("exceljs");
  const workbook = new excelModule.Workbook();
  await workbook.xlsx.load(buffer);
  let formulaCellCount = 0;
  let expandedCells = 0;
  const sheets = workbook.worksheets.map<RawSheet>((worksheet) => {
    if (worksheet.rowCount > 100_000) throw new Error("La hoja supera el límite de filas físicas. Elimina filas vacías sobrantes o utiliza CSV.");
    const rows: PayrollInputRow[] = [];
    worksheet.eachRow({ includeEmpty: true }, (row) => {
      expandedCells += row.cellCount;
      if (expandedCells > 2_000_000) throw new Error("El libro supera el límite de celdas para la revisión local. Divide el libro o utiliza CSV.");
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

export function toSheetData(workbook: WorkbookData, sheetIndex: number, headerRow: number): SheetData {
  const source = workbook.sheets[sheetIndex];
  if (!source || source.rows.length < 2) throw new Error("La hoja necesita una fila de encabezados y al menos una fila de datos.");
  if (headerRow < 0 || headerRow >= source.rows.length - 1) throw new Error("La fila de encabezados no deja filas de datos para comparar.");
  const rows = source.rows.slice(headerRow + 1).map((row, dataIndex) => Object.assign([...row], { sourceRowNumber: row.sourceRowNumber ?? headerRow + dataIndex + 2 })).filter((row) => !isEmptyRow(row));
  if (!rows.length) throw new Error("La hoja no contiene filas de datos después de los encabezados.");
  if (rows.length > MAX_ROWS) throw new Error(`La hoja supera el límite de ${MAX_ROWS.toLocaleString("es")} filas.`);
  const headers = source.rows[headerRow].map((cell, index) => cellText(cell) || `Columna ${index + 1}`);
  if (headers.length < 2) throw new Error("La hoja necesita al menos dos columnas.");
  return { fileName: workbook.fileName, headers, rows };
}

function suggestKeys(sheetA: SheetData | null, sheetB: SheetData | null): KeyMapping[] {
  if (!sheetA || !sheetB) return [];
  return suggestPayrollKeyMappings(sheetA.headers, sheetB.headers);
}

function suggestFields(sheetA: SheetData | null, sheetB: SheetData | null): FieldMapping[] {
  if (!sheetA || !sheetB) return [];
  return suggestPayrollFieldMappings(sheetA.headers, sheetB.headers);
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
  const [fileA, setFileA] = useState<File | null>(null);
  const [fileB, setFileB] = useState<File | null>(null);
  const [csvEncodingA, setCsvEncodingA] = useState<CsvEncoding>("auto");
  const [csvEncodingB, setCsvEncodingB] = useState<CsvEncoding>("auto");
  const [csvDelimiterA, setCsvDelimiterA] = useState<CsvDelimiter | "auto">("auto");
  const [csvDelimiterB, setCsvDelimiterB] = useState<CsvDelimiter | "auto">("auto");
  const [sheetIndexA, setSheetIndexA] = useState(0);
  const [sheetIndexB, setSheetIndexB] = useState(0);
  const [headerRowA, setHeaderRowA] = useState(0);
  const [headerRowB, setHeaderRowB] = useState(0);
  const [headerSuggestionA, setHeaderSuggestionA] = useState<number | null>(null);
  const [headerSuggestionB, setHeaderSuggestionB] = useState<number | null>(null);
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
  const [profileBootstrap, setProfileBootstrap] = useState<ProfileBootstrap | null>(null);
  const [profileCompanyId, setProfileCompanyId] = useState("");
  const [profiles, setProfiles] = useState<StoredProfile[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState("");
  const [profileName, setProfileName] = useState("");
  const [profileNeedsConfirmation, setProfileNeedsConfirmation] = useState(false);
  const [profileDirty, setProfileDirty] = useState(false);
  const [summaryTitle, setSummaryTitle] = useState("Revisión de nómina");
  const [periodA, setPeriodA] = useState("");
  const [periodB, setPeriodB] = useState("");
  const [summaryPrivacyMode, setSummaryPrivacyMode] = useState<"counts-only" | "counts-and-control-totals">("counts-only");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fileInputARef = useRef<HTMLInputElement>(null);
  const fileInputBRef = useRef<HTMLInputElement>(null);
  const savedProfileConfigurationRef = useRef("");

  useEffect(() => { if (sheetA && sheetB) setKeyMappings((current) => current.length ? current : suggestKeys(sheetA, sheetB)); }, [sheetA, sheetB]);
  useEffect(() => { if (sheetA && sheetB) setFields((current) => current.length ? current : suggestFields(sheetA, sheetB)); }, [sheetA, sheetB]);
  useEffect(() => {
    const configuration = currentConfiguration();
    setProfileDirty(Boolean(selectedProfileId && configuration && savedProfileConfigurationRef.current && JSON.stringify(configuration) !== savedProfileConfigurationRef.current));
  }, [csvDelimiterA, csvDelimiterB, csvEncodingA, csvEncodingB, duplicateHandling, fields, headerRowA, headerRowB, keyMappings, numericFormatA, numericFormatB, selectedProfileId, sheetIndexA, sheetIndexB, toleranceKind, toleranceValue]);
  useEffect(() => { accountApi<ProfileBootstrap>("/api/v1/bootstrap").then((data) => { setProfileBootstrap(data); setProfileCompanyId((current) => current || data.companies?.[0]?.organizationId || ""); }).catch(() => undefined); }, []);
  useEffect(() => {
    setProfiles([]);
    if (!profileCompanyId || !profileBootstrap?.session) return;
    const controller = new AbortController();
    accountApi<{ profiles: StoredProfile[] }>(`/api/v1/comparison-profiles?${new URLSearchParams({ organizationId: profileCompanyId })}`, { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setProfiles(data.profiles); })
      .catch(() => { if (!controller.signal.aborted) setProfiles([]); });
    return () => controller.abort();
  }, [profileBootstrap?.session, profileCompanyId]);

  function markProfileDirty() { if (selectedProfileId) setProfileDirty(true); }
  function applySheet(side: "A" | "B", workbook: WorkbookData, sheetIndex: number, headerRow: number) {
    const sheet = toSheetData(workbook, sheetIndex, headerRow);
    const suggestion = suggestPayrollHeaderRow(workbook.sheets[sheetIndex]?.rows ?? []);
    if (side === "A") { setSheetA(sheet); setSheetIndexA(sheetIndex); setHeaderRowA(headerRow); setHeaderSuggestionA(suggestion); } else { setSheetB(sheet); setSheetIndexB(sheetIndex); setHeaderRowB(headerRow); setHeaderSuggestionB(suggestion); }
    setKeyMappings([]); setFields([]); setResult(null); setError(""); setProfileNeedsConfirmation(false); markProfileDirty();
  }
  async function load(event: ChangeEvent<HTMLInputElement>, side: "A" | "B") {
    const file = event.target.files?.[0]; if (!file) return;
    setBusy(true); setError(""); setResult(null);
    try { const workbook = await readWorkbook(file, side === "A" ? csvEncodingA : csvEncodingB, side === "A" ? csvDelimiterA : csvDelimiterB); applySheet(side, workbook, 0, 0); if (side === "A") { setWorkbookA(workbook); setFileA(file); } else { setWorkbookB(workbook); setFileB(file); } }
    catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo leer el archivo.");
      setKeyMappings([]); setFields([]); setProfileNeedsConfirmation(false);
      if (side === "A") { setFileA(null); setWorkbookA(null); setSheetA(null); if (fileInputARef.current) fileInputARef.current.value = ""; }
      else { setFileB(null); setWorkbookB(null); setSheetB(null); if (fileInputBRef.current) fileInputBRef.current.value = ""; }
    }
    finally { setBusy(false); }
  }
  async function reloadCsv(side: "A" | "B", encoding = side === "A" ? csvEncodingA : csvEncodingB, delimiter = side === "A" ? csvDelimiterA : csvDelimiterB) {
    const file = side === "A" ? fileA : fileB;
    if (!file) return;
    setBusy(true); setError(""); setResult(null);
    try {
      const workbook = await readWorkbook(file, encoding, delimiter);
      applySheet(side, workbook, 0, 0);
      if (side === "A") setWorkbookA(workbook); else setWorkbookB(workbook);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "No se pudo volver a leer el CSV.");
      setKeyMappings([]); setFields([]); setProfileNeedsConfirmation(false);
      if (side === "A") { setWorkbookA(null); setSheetA(null); } else { setWorkbookB(null); setSheetB(null); }
    }
    finally { setBusy(false); }
  }
  function changeSheet(side: "A" | "B", index: number, headerRow = 0) { const workbook = side === "A" ? workbookA : workbookB; if (!workbook) return; try { applySheet(side, workbook, index, headerRow); } catch (caught) { setError(caught instanceof Error ? caught.message : "No se pudo configurar la hoja."); } }
  function addKey() { if (sheetA && sheetB) { setKeyMappings((current) => [...current, { label: `Clave ${current.length + 1}`, keyIndexA: detectColumn(sheetA.headers, "key"), keyIndexB: detectColumn(sheetB.headers, "key") }]); setResult(null); markProfileDirty(); } }
  function updateKey(index: number, update: Partial<KeyMapping>) { setKeyMappings((current) => current.map((key, current) => current === index ? { ...key, ...update } : key)); setResult(null); markProfileDirty(); }
  function addField() { if (sheetA && sheetB) { setFields((current) => [...current, { label: `Campo ${current.length + 1}`, amountIndexA: detectColumn(sheetA.headers, "amount"), amountIndexB: detectColumn(sheetB.headers, "amount") }]); setResult(null); markProfileDirty(); } }
  function updateField(index: number, update: Partial<FieldMapping>) { setFields((current) => current.map((field, current) => current === index ? { ...field, ...update } : field)); setResult(null); markProfileDirty(); }

  function toleranceValidationError(): string | null {
    if (!parseToleranceInput(toleranceKind, toleranceValue)) return "Indica una tolerancia.";
    if (fields.some((field) => field.tolerance && !parseToleranceInput(field.tolerance.kind, field.tolerance.value == null ? "" : String(field.tolerance.value)))) return "Cada tolerancia personalizada debe indicar un valor.";
    return null;
  }

  function currentConfiguration() {
    if (!sheetA || !sheetB) return null;
    const tolerance = parseToleranceInput(toleranceKind, toleranceValue);
    const configuredFields = fields.map((field) => {
      const fieldTolerance = field.tolerance ? parseToleranceInput(field.tolerance.kind, field.tolerance.value == null ? "" : String(field.tolerance.value)) : undefined;
      if (field.tolerance && !fieldTolerance) return null;
      return { label: field.label, columnA: sheetA.headers[field.amountIndexA] || "", columnB: sheetB.headers[field.amountIndexB] || "", columnAIndex: field.amountIndexA, columnBIndex: field.amountIndexB, decimals: field.decimals ?? 2, unit: field.unit ?? "amount", currency: field.unit === "amount" ? field.currency ?? "unspecified" : "unspecified", blankPolicy: field.blankPolicy ?? "review", ...(fieldTolerance ? { tolerance: fieldTolerance } : {}) };
    });
    if (!tolerance || configuredFields.some((field) => field == null)) return null;
    return { version: 3, engineVersion: PAYROLL_COMPARE_VERSION, sheetAName: workbookA?.sheets[sheetIndexA]?.name || "", sheetBName: workbookB?.sheets[sheetIndexB]?.name || "", sheetAIndex: sheetIndexA, sheetBIndex: sheetIndexB, headerRowA: headerRowA + 1, headerRowB: headerRowB + 1, importA: { encoding: workbookA?.kind === "csv" ? csvEncodingA : "auto", delimiter: workbookA?.kind === "csv" ? csvDelimiterA : "auto" }, importB: { encoding: workbookB?.kind === "csv" ? csvEncodingB : "auto", delimiter: workbookB?.kind === "csv" ? csvDelimiterB : "auto" }, keyMappings: keyMappings.map((mapping) => ({ label: mapping.label, columnA: sheetA.headers[mapping.keyIndexA] || "", columnB: sheetB.headers[mapping.keyIndexB] || "", columnAIndex: mapping.keyIndexA, columnBIndex: mapping.keyIndexB })), fields: configuredFields.filter((field): field is NonNullable<typeof field> => field != null), numericFormatA, numericFormatB, duplicateHandling, tolerance };
  }

  function profileColumnIndex(headers: string[], column: string, savedIndex?: number): number {
    if (savedIndex != null && headerKey(headers[savedIndex] || "") === headerKey(column)) return savedIndex;
    const candidates = headers.flatMap((header, index) => headerKey(header) === headerKey(column) ? [index] : []);
    return candidates.length === 1 ? candidates[0] : -1;
  }

  async function applyProfile(profile: StoredProfile) {
    if (!workbookA || !workbookB) { setError("Carga ambos archivos antes de aplicar un perfil."); return; }
    setBusy(true);
    try {
    setResult(null); setError(""); setMessage("");
    const config = profile.configuration;
    let nextWorkbookA = workbookA;
    let nextWorkbookB = workbookB;
    try {
      if (workbookA.kind === "csv" && fileA && config.importA && (config.importA.encoding !== csvEncodingA || config.importA.delimiter !== csvDelimiterA)) {
        nextWorkbookA = await readWorkbook(fileA, config.importA.encoding, config.importA.delimiter);
      }
      if (workbookB.kind === "csv" && fileB && config.importB && (config.importB.encoding !== csvEncodingB || config.importB.delimiter !== csvDelimiterB)) {
        nextWorkbookB = await readWorkbook(fileB, config.importB.encoding, config.importB.delimiter);
      }
    } catch (caught) { setError(caught instanceof Error ? caught.message : "No se pudo aplicar la codificación del perfil."); return; }
    const resolveSheet = (workbook: WorkbookData, sheetName: string, sheetIndex?: number) => {
      const matchingIndex = workbook.sheets.findIndex((sheet) => sheet.name === sheetName);
      if (matchingIndex >= 0) return { index: matchingIndex, suggestedByPosition: false };
      if (sheetIndex != null && workbook.sheets[sheetIndex]) return { index: sheetIndex, suggestedByPosition: true };
      return null;
    };
    const resolvedA = resolveSheet(nextWorkbookA, config.sheetAName, config.sheetAIndex);
    const resolvedB = resolveSheet(nextWorkbookB, config.sheetBName, config.sheetBIndex);
    if (!resolvedA || !resolvedB) { setError(!resolvedA ? `No se encontró la hoja "${config.sheetAName}" del archivo A. Selecciona la hoja correcta manualmente.` : `No se encontró la hoja "${config.sheetBName}" del archivo B. Selecciona la hoja correcta manualmente.`); return; }
    const nextSheetIndexA = resolvedA.index;
    const nextSheetIndexB = resolvedB.index;
    let nextSheetA: SheetData; let nextSheetB: SheetData;
    try { nextSheetA = toSheetData(nextWorkbookA, nextSheetIndexA, config.headerRowA - 1); nextSheetB = toSheetData(nextWorkbookB, nextSheetIndexB, config.headerRowB - 1); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "No se pudo aplicar la hoja y los encabezados del perfil."); return; }
    const keys = config.keyMappings.map((mapping) => ({ label: mapping.label, keyIndexA: profileColumnIndex(nextSheetA.headers, mapping.columnA, mapping.columnAIndex), keyIndexB: profileColumnIndex(nextSheetB.headers, mapping.columnB, mapping.columnBIndex) }));
    const mappedFields = config.fields.map((field) => ({ label: field.label, amountIndexA: profileColumnIndex(nextSheetA.headers, field.columnA, field.columnAIndex), amountIndexB: profileColumnIndex(nextSheetB.headers, field.columnB, field.columnBIndex), decimals: field.decimals, unit: field.unit, currency: field.currency ?? "unspecified", blankPolicy: field.blankPolicy, tolerance: field.tolerance }));
    setWorkbookA(nextWorkbookA); setWorkbookB(nextWorkbookB); setCsvEncodingA(config.importA?.encoding ?? "auto"); setCsvDelimiterA(config.importA?.delimiter ?? "auto"); setCsvEncodingB(config.importB?.encoding ?? "auto"); setCsvDelimiterB(config.importB?.delimiter ?? "auto"); setSheetA(nextSheetA); setSheetB(nextSheetB); setSheetIndexA(nextSheetIndexA); setSheetIndexB(nextSheetIndexB); setHeaderRowA(config.headerRowA - 1); setHeaderRowB(config.headerRowB - 1); setHeaderSuggestionA(suggestPayrollHeaderRow(nextWorkbookA.sheets[nextSheetIndexA]?.rows ?? [])); setHeaderSuggestionB(suggestPayrollHeaderRow(nextWorkbookB.sheets[nextSheetIndexB]?.rows ?? [])); setKeyMappings(keys); setFields(mappedFields); setNumericFormatA(config.numericFormatA); setNumericFormatB(config.numericFormatB); setDuplicateHandling(config.duplicateHandling); setToleranceKind(config.tolerance.kind); setToleranceValue(config.tolerance.value?.toString() || "0.01"); setSelectedProfileId(profile.id); setProfileName(profile.name); savedProfileConfigurationRef.current = JSON.stringify({ ...config, effectiveImportA: undefined, effectiveImportB: undefined }); setProfileDirty(false);
    const needsConfirmation = resolvedA.suggestedByPosition || resolvedB.suggestedByPosition;
    setProfileNeedsConfirmation(needsConfirmation);
    const versionNotice = config.engineVersion === PAYROLL_COMPARE_VERSION ? "" : config.engineVersion ? ` Este perfil fue guardado con el motor ${config.engineVersion}; la versión actual es ${PAYROLL_COMPARE_VERSION}. La configuración se puede reutilizar, pero el resultado puede variar si cambió la lógica de comparación.` : " Versión del motor no registrada.";
    if (keys.some((mapping) => mapping.keyIndexA < 0 || mapping.keyIndexB < 0) || mappedFields.some((field) => field.amountIndexA < 0 || field.amountIndexB < 0)) setError("El perfil aplicó su hoja y encabezados, pero una columna cambió o es ambigua. Selecciónala manualmente antes de comparar."); else if (needsConfirmation) { setError(""); setMessage(`No se encontró el nombre de hoja guardado. Se sugirió ${resolvedA.suggestedByPosition ? `la hoja ${nextSheetIndexA + 1} del archivo A` : "la hoja del archivo A"}${resolvedA.suggestedByPosition && resolvedB.suggestedByPosition ? " y " : ""}${resolvedB.suggestedByPosition ? `la hoja ${nextSheetIndexB + 1} del archivo B` : ""} por su posición original. Revisa la vista previa y confirma el mapeo antes de comparar.${versionNotice}`); } else { setError(""); setMessage(`Perfil aplicado. Confirma la vista previa antes de comparar.${versionNotice}`); }
    } finally { setBusy(false); }
  }

  async function saveProfile() {
    const toleranceError = toleranceValidationError();
    if (toleranceError) { setError(toleranceError); return; }
    const configuration = currentConfiguration();
    if (!profileCompanyId || !configuration) { setError("Elige una empresa y carga ambos archivos antes de guardar el perfil."); return; }
    const savedName = profileName.trim() || "Nómina mensual";
    try { setBusy(true); const saved = await accountApi<{ id: string; configuration: StoredProfile["configuration"] }>("/api/v1/comparison-profiles", { method: "POST", body: JSON.stringify({ organizationId: profileCompanyId, name: savedName, configuration }) }); setProfiles((current) => [{ id: saved.id, name: savedName, configuration: saved.configuration }, ...current]); setProfileBootstrap((current) => current ? { ...current, usage: { ...current.usage, comparisonProfiles: (current.usage?.comparisonProfiles ?? 0) + 1 } } : current); setSelectedProfileId(saved.id); setProfileName(savedName); savedProfileConfigurationRef.current = JSON.stringify(configuration); setProfileDirty(false); trackEvent("comparison_profile_saved", { plan: profileBootstrap?.plan === "profesional" || profileBootstrap?.plan === "despacho" ? profileBootstrap.plan : undefined }); setMessage("Perfil guardado sin archivos ni datos de nómina."); } catch (caught) { setError(caught instanceof Error ? caught.message : "No se pudo guardar el perfil."); } finally { setBusy(false); }
  }

  async function updateProfile() {
    const toleranceError = toleranceValidationError();
    if (toleranceError) { setError(toleranceError); return; }
    const configuration = currentConfiguration();
    if (!profileCompanyId || !selectedProfileId || !configuration) { setError("Selecciona un perfil y carga ambos archivos antes de actualizarlo."); return; }
    try { setBusy(true); const saved = await accountApi<{ id: string; name: string; configuration: StoredProfile["configuration"]; updatedAt: string }>(`/api/v1/comparison-profiles/${selectedProfileId}`, { method: "PATCH", body: JSON.stringify({ organizationId: profileCompanyId, name: profileName.trim() || "Nómina mensual", configuration }) }); setProfiles((current) => current.map((profile) => profile.id === saved.id ? { ...profile, name: saved.name, configuration: saved.configuration, updatedAt: saved.updatedAt } : profile)); savedProfileConfigurationRef.current = JSON.stringify(configuration); setProfileDirty(false); trackEvent("comparison_profile_updated", { plan: profileBootstrap?.plan === "profesional" || profileBootstrap?.plan === "despacho" ? profileBootstrap.plan : undefined }); setMessage("Perfil actualizado sin archivos ni datos de nómina."); } catch (caught) { setError(caught instanceof Error ? caught.message : "No se pudo actualizar el perfil."); } finally { setBusy(false); }
  }

  async function deleteProfile() {
    if (!profileCompanyId || !selectedProfileId || !window.confirm("¿Eliminar este perfil de comparación?")) return;
    try { setBusy(true); await accountApi(`/api/v1/comparison-profiles/${selectedProfileId}`, { method: "DELETE", body: JSON.stringify({ organizationId: profileCompanyId }) }); setProfiles((current) => current.filter((profile) => profile.id !== selectedProfileId)); setProfileBootstrap((current) => current ? { ...current, usage: { ...current.usage, comparisonProfiles: Math.max(0, (current.usage?.comparisonProfiles ?? 0) - 1) } } : current); setSelectedProfileId(""); setProfileName(""); setProfileNeedsConfirmation(false); setProfileDirty(false); setMessage("Perfil eliminado."); } catch (caught) { setError(caught instanceof Error ? caught.message : "No se pudo eliminar el perfil."); } finally { setBusy(false); }
  }

  async function duplicateProfile() {
    const profile = profiles.find((candidate) => candidate.id === selectedProfileId);
    if (!profile || !profileCompanyId) return;
    try {
      setBusy(true);
      const name = `Copia de ${profile.name}`.slice(0, 80);
      const saved = await accountApi<{ id: string; configuration: StoredProfile["configuration"] }>("/api/v1/comparison-profiles", { method: "POST", body: JSON.stringify({ organizationId: profileCompanyId, name, configuration: profile.configuration }) });
      setProfiles((current) => [{ id: saved.id, name, configuration: saved.configuration }, ...current]);
      setProfileBootstrap((current) => current ? { ...current, usage: { ...current.usage, comparisonProfiles: (current.usage?.comparisonProfiles ?? 0) + 1 } } : current);
      setSelectedProfileId(saved.id); setProfileName(name); setProfileDirty(false); setMessage("Perfil duplicado sin archivos ni datos de nómina.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "No se pudo duplicar el perfil."); } finally { setBusy(false); }
  }

  async function saveSummary() {
    const toleranceError = toleranceValidationError();
    if (toleranceError) { setError(toleranceError); return; }
    const configuration = currentConfiguration();
    if (!result || result.blocked || !profileCompanyId || !configuration) return;
    const summary = { privacyMode: summaryPrivacyMode, totalRowsA: result.qualityA.totalRows, totalRowsB: result.qualityB.totalRows, completeKeysA: result.qualityA.completeKeyRows, completeKeysB: result.qualityB.completeKeyRows, incompleteKeysA: result.qualityA.invalidKeyRows.length, incompleteKeysB: result.qualityB.invalidKeyRows.length, duplicateKeysA: result.qualityA.duplicateKeys.length, duplicateKeysB: result.qualityB.duplicateKeys.length, invalidAmountsA: result.qualityA.invalidAmounts, invalidAmountsB: result.qualityB.invalidAmounts, counts, controlTotals: summaryPrivacyMode === "counts-and-control-totals" ? result.controlTotals.map((total, index) => ({ ...total, ...controlTotalPartialState(result, index) })) : [] };
    try { setBusy(true); await accountApi("/api/v1/comparison-summaries", { method: "POST", body: JSON.stringify({ organizationId: profileCompanyId, profileId: profileDirty ? undefined : selectedProfileId || undefined, title: summaryTitle.trim() || "Revisión de nómina", periodA: periodA.trim(), periodB: periodB.trim(), configuration: { ...configuration, effectiveImportA: workbookA?.kind === "csv" ? { kind: "csv", encoding: workbookA.detectedEncoding!, delimiter: workbookA.delimiter! } : { kind: "xlsx" }, effectiveImportB: workbookB?.kind === "csv" ? { kind: "csv", encoding: workbookB.detectedEncoding!, delimiter: workbookB.delimiter! } : { kind: "xlsx" } }, summary }) }); setProfileBootstrap((current) => current ? { ...current, usage: { ...current.usage, comparisonSummaries: (current.usage?.comparisonSummaries ?? 0) + 1 } } : current); trackEvent("comparison_summary_saved", { privacy_mode: summaryPrivacyMode, plan: profileBootstrap?.plan === "profesional" || profileBootstrap?.plan === "despacho" ? profileBootstrap.plan : undefined }); setMessage(profileDirty ? "El resumen usa cambios no guardados del perfil y se guardó como una configuración independiente." : summaryPrivacyMode === "counts-only" ? "Resumen guardado con conteos, sin importes ni referencias de personas." : "Resumen guardado con conteos y totales de control, sin referencias de personas."); } catch (caught) { setError(caught instanceof Error ? caught.message : "No se pudo guardar el resumen."); } finally { setBusy(false); }
  }

  const qualityA = useMemo(() => sheetA && keyMappings.length && fields.length ? inspectPayrollRows(sheetA.rows, keyMappings, fields, "A", numericFormatA) : null, [fields, keyMappings, numericFormatA, sheetA]);
  const qualityB = useMemo(() => sheetB && keyMappings.length && fields.length ? inspectPayrollRows(sheetB.rows, keyMappings, fields, "B", numericFormatB) : null, [fields, keyMappings, numericFormatB, sheetB]);
  function compare() {
    if (!sheetA || !sheetB) return;
    if (profileNeedsConfirmation) { setError("Confirma la hoja y el mapeo sugeridos antes de comparar."); return; }
    if (!keyMappings.length || keyMappings.some((key) => key.keyIndexA < 0 || key.keyIndexB < 0 || !key.label.trim())) { setError("Añade y completa al menos un componente de clave para cada archivo."); return; }
    if (!fields.length || fields.some((field) => field.amountIndexA < 0 || field.amountIndexB < 0 || !field.label.trim())) { setError("Añade y completa al menos un campo de importe para comparar."); return; }
    const mappingError = validatePayrollMappings(keyMappings, fields);
    if (mappingError) { setError(mappingError); return; }
    if (fields.some((field) => keyMappings.some((key) => key.keyIndexA === field.amountIndexA || key.keyIndexB === field.amountIndexB))) { setError("Las columnas de importe no pueden formar parte de la clave de comparación."); return; }
    if (numericFormatA === "auto" && findAmbiguousAmountCells(sheetA.rows, fields.map((field) => field.amountIndexA))) { setError("El archivo A contiene importes de texto ambiguos, por ejemplo 1000.000. Confirma su formato numérico antes de comparar."); return; }
    if (numericFormatB === "auto" && findAmbiguousAmountCells(sheetB.rows, fields.map((field) => field.amountIndexB))) { setError("El archivo B contiene importes de texto ambiguos, por ejemplo 1000.000. Confirma su formato numérico antes de comparar."); return; }
    const toleranceError = toleranceValidationError();
    if (toleranceError) { setError(toleranceError); return; }
    const tolerance = parseToleranceInput(toleranceKind, toleranceValue)!;
    trackEvent("payroll_compare_started", { file_format: workbookA?.kind === "csv" && workbookB?.kind === "csv" ? "csv" : "xlsx", row_count_bucket: rowCountBucket(sheetA.rows.length + sheetB.rows.length), field_count_bucket: fieldCountBucket(fields.length), plan: profileBootstrap?.plan === "profesional" || profileBootstrap?.plan === "despacho" ? profileBootstrap.plan : undefined });
    const normalizedFields = fields.map((field) => ({ ...field, ...(field.tolerance ? { tolerance: parseToleranceInput(field.tolerance.kind, field.tolerance.value == null ? "" : String(field.tolerance.value))! } : {}) }));
    const nextResult = comparePayrollRows(sheetA.rows, sheetB.rows, { keyMappings, fields: normalizedFields, duplicateHandling, numericFormatA, numericFormatB, tolerance });
    setError(""); setFilter("TODOS"); setResultQuery(""); setResultPage(1); setResult(nextResult);
    const resultBucket = nextResult.blocked ? "has_errors" : nextResult.rows.some((row) => row.status === "CAMBIO" || row.status === "SOLO_ARCHIVO_A" || row.status === "SOLO_ARCHIVO_B") ? "has_differences" : nextResult.rows.some((row) => row.status === "IMPORTE_INVALIDO") ? "has_errors" : "all_match";
    trackEvent("payroll_compare_completed", { file_format: workbookA?.kind === "csv" && workbookB?.kind === "csv" ? "csv" : "xlsx", row_count_bucket: rowCountBucket(sheetA.rows.length + sheetB.rows.length), field_count_bucket: fieldCountBucket(fields.length), result_bucket: resultBucket, plan: profileBootstrap?.plan === "profesional" || profileBootstrap?.plan === "despacho" ? profileBootstrap.plan : undefined });
  }
  function clear() { setFileA(null); setFileB(null); setWorkbookA(null); setWorkbookB(null); setSheetA(null); setSheetB(null); setHeaderSuggestionA(null); setHeaderSuggestionB(null); setSheetIndexA(0); setSheetIndexB(0); setHeaderRowA(0); setHeaderRowB(0); setCsvEncodingA("auto"); setCsvEncodingB("auto"); setCsvDelimiterA("auto"); setCsvDelimiterB("auto"); setKeyMappings([]); setFields([]); setResult(null); setProfileNeedsConfirmation(false); setProfileDirty(false); setError(""); setMessage(""); if (fileInputARef.current) fileInputARef.current.value = ""; if (fileInputBRef.current) fileInputBRef.current.value = ""; }
  function exportDifferences() {
    if (!result || result.blocked) return;
    const header = ["clave", "filas_archivo_a", "filas_archivo_b", "estado", "mayor_diferencia", "campo_mayor_diferencia", "mayor_porcentaje", "cambio_desde_cero", ...fields.flatMap((field) => [`${field.label}_archivo_a`, `${field.label}_archivo_b`, `${field.label}_diferencia`, `${field.label}_porcentaje`, `${field.label}_cambio_desde_cero`, `${field.label}_estado`])];
    const rows = result.rows.filter((row) => row.status !== "SIN_CAMBIO" && row.status !== "DENTRO_TOLERANCIA").map((row) => [row.key, row.sourceRowsA.join(","), row.sourceRowsB.join(","), row.status, row.maxAbsoluteDifference, row.maxDifferenceField, row.maxPercentage, row.hasZeroBaseChange ? "sí" : "no", ...row.fields.flatMap((field) => [field.amountA, field.amountB, field.difference, field.percentage, field.zeroBaseChange ? "sí" : "no", field.status])]);
    const blob = new Blob(["\uFEFF", toCsv([header, ...rows])], { type: "text/csv;charset=utf-8" }); const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = "anomalías-nomina.csv"; link.click(); URL.revokeObjectURL(url); trackEvent("payroll_report_exported", { format: "csv", result_bucket: "has_differences" });
  }
  async function exportReviewReport() {
    if (!result || result.blocked) return;
    try {
      setBusy(true);
      const excelModule = await import("exceljs"); const workbook = new excelModule.Workbook();
      const summary = workbook.addWorksheet("Resumen");
      summary.addRows([["CuadraNómina · revisión de nómina"], ["Fecha", new Date().toISOString()], ["Motor de comparación", PAYROLL_COMPARE_VERSION], [], ["Archivo A", sheetA?.fileName || ""], ["Hoja A", workbookA?.sheets[sheetIndexA]?.name || ""], ["Fila de encabezados A", headerRowA + 1], ["Archivo B", sheetB?.fileName || ""], ["Hoja B", workbookB?.sheets[sheetIndexB]?.name || ""], ["Fila de encabezados B", headerRowB + 1], [], ["Estado", "Cantidad"], ...Object.entries(counts), [], ["Campo", "Total A", "Total B", "Diferencia", "Valores válidos A/B"], ...result.controlTotals.map((total, index) => { const partial = controlTotalPartialState(result, index); return [`${total.label}${total.currency === "unspecified" ? "" : ` · ${total.currency}`}`, total.totalA, total.totalB, total.difference, `${total.validValuesA}${partial.isPartialA ? " parcial" : ""}/${total.validValuesB}${partial.isPartialB ? " parcial" : ""}`]; })]);
      const config = currentConfiguration(); const configuration = workbook.addWorksheet("Configuración");
      configuration.addRows([["Clave", "Archivo A", "Archivo B"], ...(config?.keyMappings.map((mapping) => [mapping.label, mapping.columnA, mapping.columnB]) || []), [], ["Campo", "Archivo A", "Archivo B", "Unidad", "Moneda", "Decimales mostrados", "Vacíos", "Tolerancia"], ...(config?.fields.map((field) => [field.label, field.columnA, field.columnB, field.unit, field.currency, field.decimals, field.blankPolicy, field.tolerance ? `${field.tolerance.kind}${field.tolerance.value == null ? "" : `: ${field.tolerance.value}`}` : "general"]) || []), [], ["Formato A", config?.numericFormatA || ""], ["Formato B", config?.numericFormatB || ""], ["Duplicados", config?.duplicateHandling || ""], ["Tolerancia general", config?.tolerance.kind === "exact" ? "exacta" : `${config?.tolerance.kind}: ${config?.tolerance.value ?? 0}`]]);
      configuration.addRows([
        ["Importación solicitada A", config?.importA ? `${config.importA.encoding} / ${config.importA.delimiter}` : "automática"],
        ["Importación efectiva A", workbookA?.kind === "csv" ? `${workbookA.detectedEncoding} / ${workbookA.delimiter}` : "XLSX"],
        ["Importación solicitada B", config?.importB ? `${config.importB.encoding} / ${config.importB.delimiter}` : "automática"],
        ["Importación efectiva B", workbookB?.kind === "csv" ? `${workbookB.detectedEncoding} / ${workbookB.delimiter}` : "XLSX"],
      ]);
      const anomalies = workbook.addWorksheet("Anomalías");
      anomalies.addRow(["clave", "filas_archivo_a", "filas_archivo_b", "estado", "mayor_diferencia", "campo_mayor_diferencia", "mayor_porcentaje", "cambio_desde_cero", ...fields.flatMap((field) => [`${field.label}_archivo_a`, `${field.label}_archivo_b`, `${field.label}_diferencia`, `${field.label}_porcentaje`, `${field.label}_cambio_desde_cero`, `${field.label}_estado`])]);
      result.rows.filter((row) => row.status !== "SIN_CAMBIO" && row.status !== "DENTRO_TOLERANCIA").forEach((row) => anomalies.addRow([row.key, row.sourceRowsA.join(","), row.sourceRowsB.join(","), row.status, row.maxAbsoluteDifference, row.maxDifferenceField, row.maxPercentage, row.hasZeroBaseChange ? "sí" : "no", ...row.fields.flatMap((field) => [field.amountA, field.amountB, field.difference, field.percentage, field.zeroBaseChange ? "sí" : "no", field.status])]));
      for (const sheet of workbook.worksheets) { sheet.getRow(1).font = { bold: true }; sheet.columns.forEach((column) => { column.width = 20; }); }
      const buffer = await workbook.xlsx.writeBuffer(); const url = URL.createObjectURL(new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })); const link = document.createElement("a"); link.href = url; link.download = "revision-nomina-cuadranomina.xlsx"; link.click(); URL.revokeObjectURL(url); trackEvent("payroll_report_exported", { format: "xlsx", result_bucket: "has_differences" });
    } catch (caught) { setError(caught instanceof Error ? caught.message : "No se pudo generar el informe XLSX."); } finally { setBusy(false); }
  }

  const counts = result?.rows.reduce<Record<string, number>>((summary, row) => { summary[row.status] = (summary[row.status] ?? 0) + 1; return summary; }, {}) ?? {};
  const profileLimit = profileBootstrap?.limits?.comparisonProfileLimit ?? 0;
  const summaryLimit = profileBootstrap?.limits?.comparisonSummaryLimit ?? 0;
  const profileUsage = profileBootstrap?.usage?.comparisonProfiles ?? 0;
  const summaryUsage = profileBootstrap?.usage?.comparisonSummaries ?? 0;
  const canSaveProfiles = profileLimit > 0;
  const canSaveSummaries = summaryLimit > 0;
  const hasMixedDimensions = new Set(fields.map(comparisonDimension)).size > 1;
  const topDifferences = [...(result?.rows.filter((row) => row.status !== "SIN_CAMBIO" && row.status !== "DENTRO_TOLERANCIA") ?? [])].sort((left, right) => hasMixedDimensions ? compareDifferenceSeverity(left, right) : (right.maxAbsoluteDifference ?? -1) - (left.maxAbsoluteDifference ?? -1)).slice(0, 10);
  const matchedRows = useMemo(() => !result || result.blocked ? [] : result.rows.filter((row) => (filter === "TODOS" || row.status === filter) && row.key.toLocaleLowerCase("es").includes(resultQuery.trim().toLocaleLowerCase("es"))).sort((left, right) => sortOrder === "REFERENCE" ? left.key.localeCompare(right.key, "es") : sortOrder === "PERCENTAGE" || hasMixedDimensions ? compareDifferenceSeverity(left, right) : (right.maxAbsoluteDifference ?? -1) - (left.maxAbsoluteDifference ?? -1)), [filter, hasMixedDimensions, result, resultQuery, sortOrder]);
  const totalResultPages = Math.max(1, Math.ceil(matchedRows.length / RESULTS_PER_PAGE));
  const visibleRows = matchedRows.slice((Math.min(resultPage, totalResultPages) - 1) * RESULTS_PER_PAGE, Math.min(resultPage, totalResultPages) * RESULTS_PER_PAGE);

  const mappingRows = (type: "key" | "field") => type === "key" ? keyMappings : fields;
  const formatSelect = (side: "A" | "B") => <div className="field"><label htmlFor={`numeric-format-${side}`}>Formato numérico {side}</label><select id={`numeric-format-${side}`} value={side === "A" ? numericFormatA : numericFormatB} onChange={(event) => { if (side === "A") setNumericFormatA(event.target.value as NumericFormat); else setNumericFormatB(event.target.value as NumericFormat); setResult(null); markProfileDirty(); }}><option value="auto">Detectar automáticamente</option><option value="decimal-comma">1.234,56</option><option value="decimal-dot">1,234.56 / 1234.56</option></select></div>;

  return <div className="panel">
    <fieldset disabled={busy} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
    <div className="privacy-badge">● Procesamiento local: los archivos no salen de tu navegador</div>
    <p><small>Los decimales configurados cambian solo cómo se muestra cada valor; la comparación usa siempre el valor original y la tolerancia indicada.</small></p>
    <div className="compare-upload-grid">{(["A", "B"] as const).map((side) => {
      const workbook = side === "A" ? workbookA : workbookB; const sheet = side === "A" ? sheetA : sheetB; const sheetIndex = side === "A" ? sheetIndexA : sheetIndexB; const headerRow = side === "A" ? headerRowA : headerRowB; const maxHeader = workbook ? Math.max(1, Math.min(25, (workbook.sheets[sheetIndex]?.rows.length ?? 2) - 1)) : 1;
      const csvEncoding = side === "A" ? csvEncodingA : csvEncodingB;
      const csvDelimiter = side === "A" ? csvDelimiterA : csvDelimiterB;
      const setEncoding = side === "A" ? setCsvEncodingA : setCsvEncodingB;
      const setDelimiter = side === "A" ? setCsvDelimiterA : setCsvDelimiterB;
      return <section className="compare-file" key={side}><h3>Archivo {side}</h3><p>{side === "A" ? "Periodo o versión anterior" : "Periodo o versión nueva"}</p><input ref={side === "A" ? fileInputARef : fileInputBRef} aria-label={`Seleccionar archivo ${side}`} type="file" accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" onChange={(event) => load(event, side)} disabled={busy} />{sheet && workbook && <><p className="file-ready"><strong>{sheet.fileName}</strong> · {sheet.rows.length.toLocaleString("es")} filas</p>{workbook.kind === "csv" && <><p><small>Codificación detectada: <strong>{workbook.detectedEncoding === "windows-1252" ? "Windows-1252" : "UTF-8"}</strong> · Separador detectado: <strong>{workbook.delimiter === "\t" ? "tabulación" : workbook.delimiter}</strong></small></p><div className="form-grid"><label className="field"><span>Codificación</span><select value={csvEncoding} onChange={(event) => { const next = event.target.value as CsvEncoding; setEncoding(next); markProfileDirty(); void reloadCsv(side, next, csvDelimiter); }}><option value="auto">Automático</option><option value="utf-8">UTF-8</option><option value="windows-1252">Windows-1252</option></select></label><label className="field"><span>Separador</span><select value={csvDelimiter} onChange={(event) => { const next = event.target.value as CsvDelimiter | "auto"; setDelimiter(next); markProfileDirty(); void reloadCsv(side, csvEncoding, next); }}><option value="auto">Automático</option><option value=",">,</option><option value=";">;</option><option value="\t">Tab</option></select></label></div></>}<div className="field"><label htmlFor={`sheet-${side}`}>Hoja</label><select id={`sheet-${side}`} value={sheetIndex} onChange={(event) => changeSheet(side, Number(event.target.value))}>{workbook.sheets.map((source, index) => <option value={index} key={`${source.name}-${index}`}>{source.name}</option>)}</select></div><div className="field"><label htmlFor={`header-${side}`}>Fila de encabezados</label><input id={`header-${side}`} type="number" min="1" max={maxHeader} value={headerRow + 1} onChange={(event) => changeSheet(side, sheetIndex, Math.min(maxHeader - 1, Math.max(0, Number(event.target.value) - 1)))} /></div></>}</section>;
    })}</div>
    {(headerSuggestionA != null || headerSuggestionB != null) && <section className="notice info"><h3>Encabezados probables</h3><p>La sugerencia no cambia tus archivos ni el mapeo automáticamente.</p><div className="button-row">{headerSuggestionA != null && workbookA && <button className="button secondary small" type="button" onClick={() => changeSheet("A", sheetIndexA, headerSuggestionA)}>Usar fila {headerSuggestionA + 1} en archivo A</button>}{headerSuggestionB != null && workbookB && <button className="button secondary small" type="button" onClick={() => changeSheet("B", sheetIndexB, headerSuggestionB)}>Usar fila {headerSuggestionB + 1} en archivo B</button>}</div></section>}
    <p><small>Formatos admitidos: XLSX y CSV; máximo 10 MB y 20.000 filas por archivo. Elige la hoja y la fila de encabezados reales. No uses nombres ni datos bancarios si una referencia anónima es suficiente.</small></p>
    {(workbookA?.formulaCellCount ?? 0) + (workbookB?.formulaCellCount ?? 0) > 0 && <div className="notice info"><p>Estos archivos contienen {(workbookA?.formulaCellCount ?? 0) + (workbookB?.formulaCellCount ?? 0)} celdas con fórmula. CuadraNómina no ejecuta fórmulas: usa únicamente el resultado guardado por Excel.</p></div>}
    {sheetA && sheetB && <section className="compare-config"><h3>Clave, campos y reglas de comparación</h3><p>Relaciona cada parte de la clave y cada importe entre ambos archivos. El orden de los campos en Excel no cambia la clave.</p><h4>Componentes de clave</h4><div className="compare-mappings">{mappingRows("key").map((mapping, index) => { const key = mapping as KeyMapping; return <div className="compare-mapping" key={`key-${index}`}><div className="field"><label>Nombre</label><input value={key.label} onChange={(event) => updateKey(index, { label: event.target.value })} /></div><div className="field"><label>Archivo A</label><select value={key.keyIndexA} onChange={(event) => updateKey(index, { keyIndexA: Number(event.target.value) })}><option value={-1}>Selecciona una columna</option>{sheetA.headers.map((header, column) => <option value={column} key={`${header}-${column}`}>{header}</option>)}</select></div><div className="field"><label>Archivo B</label><select value={key.keyIndexB} onChange={(event) => updateKey(index, { keyIndexB: Number(event.target.value) })}><option value={-1}>Selecciona una columna</option>{sheetB.headers.map((header, column) => <option value={column} key={`${header}-${column}`}>{header}</option>)}</select></div><button className="button secondary compact-button" type="button" onClick={() => { setKeyMappings((current) => current.filter((_, currentIndex) => currentIndex !== index)); setResult(null); }}>Quitar</button></div>; })}</div><div className="button-row"><button className="button secondary" type="button" onClick={addKey}>Añadir componente de clave</button></div><h4>Campos a comparar</h4><div className="compare-mappings">{mappingRows("field").map((mapping, index) => { const field = mapping as FieldMapping; const customTolerance = field.tolerance?.kind ?? "general"; return <div className="compare-mapping" key={`field-${index}`}><div className="field"><label>Concepto</label><input value={field.label} onChange={(event) => updateField(index, { label: event.target.value })} /></div><div className="field"><label>Archivo A</label><select value={field.amountIndexA} onChange={(event) => updateField(index, { amountIndexA: Number(event.target.value) })}><option value={-1}>Selecciona una columna</option>{sheetA.headers.map((header, column) => <option value={column} key={`${header}-${column}`}>{header}</option>)}</select></div><div className="field"><label>Archivo B</label><select value={field.amountIndexB} onChange={(event) => updateField(index, { amountIndexB: Number(event.target.value) })}><option value={-1}>Selecciona una columna</option>{sheetB.headers.map((header, column) => <option value={column} key={`${header}-${column}`}>{header}</option>)}</select></div><div className="field"><label>Unidad</label><select value={field.unit ?? "amount"} onChange={(event) => updateField(index, { unit: event.target.value as FieldMapping["unit"] })}><option value="amount">Importe</option><option value="hours">Horas</option><option value="factor">Factor</option><option value="quantity">Cantidad</option></select></div><div className="field"><label>Decimales</label><input type="number" min="0" max="6" value={field.decimals ?? 2} onChange={(event) => updateField(index, { decimals: Math.min(6, Math.max(0, Number(event.target.value))) })} /></div><div className="field"><label>Valores vacíos</label><select value={field.blankPolicy ?? "review"} onChange={(event) => updateField(index, { blankPolicy: event.target.value as FieldMapping["blankPolicy"] })}><option value="review">Revisar</option><option value="zero">Tratar como 0</option></select></div><div className="field"><label>Tolerancia</label><select value={customTolerance} onChange={(event) => { const kind = event.target.value; updateField(index, { tolerance: kind === "general" ? undefined : kind === "exact" ? { kind: "exact" } : { kind: kind as "absolute" | "percent", value: field.tolerance?.value ?? 0.01 } }); }}><option value="general">Regla general</option><option value="exact">Exacta</option><option value="absolute">Importe</option><option value="percent">Porcentaje</option></select>{customTolerance === "percent" && <small>Cuando el valor del archivo A es 0, no existe una base porcentual. Cualquier valor distinto de 0 se marca como cambio.</small>}</div>{field.tolerance && field.tolerance.kind !== "exact" && <div className="field"><label>Máximo</label><input inputMode="decimal" value={field.tolerance.value ?? ""} onChange={(event) => updateField(index, { tolerance: parseToleranceInput(field.tolerance!.kind, event.target.value) ?? { kind: field.tolerance!.kind } })} /></div>}<button className="button secondary compact-button" type="button" onClick={() => { setFields((current) => current.filter((_, currentIndex) => currentIndex !== index)); setResult(null); }}>Quitar</button></div>; })}</div><div className="button-row"><button className="button secondary" type="button" onClick={addField}>Añadir campo</button></div><div className="compare-options">{formatSelect("A")}{formatSelect("B")}<div className="field"><label htmlFor="tolerance-kind">Tolerancia general</label><select id="tolerance-kind" value={toleranceKind} onChange={(event) => { setToleranceKind(event.target.value as Tolerance["kind"]); setResult(null); }}><option value="exact">Coincidencia exacta</option><option value="absolute">Importe absoluto</option><option value="percent">Porcentaje sobre archivo A</option></select>{toleranceKind === "percent" && <small>Cuando el valor del archivo A es 0, no existe una base porcentual. Cualquier valor distinto de 0 se marca como cambio.</small>}</div>{toleranceKind !== "exact" && <div className="field"><label htmlFor="tolerance-value">{toleranceKind === "absolute" ? "Importe máximo" : "Porcentaje máximo"}</label><input id="tolerance-value" inputMode="decimal" value={toleranceValue} onChange={(event) => { setToleranceValue(event.target.value); setResult(null); }} /></div>}</div></section>}
    {sheetA && sheetB && fields.some((field) => (field.unit ?? "amount") === "amount") && <section className="mapping-preview"><h3>Moneda de campos de importe</h3><p>La moneda documenta el contexto del informe; CuadraNómina no convierte divisas.</p><div className="form-grid">{fields.map((field, index) => (field.unit ?? "amount") === "amount" && <label className="field" key={`${field.label}-currency`}><span>{field.label}</span><select value={field.currency ?? "unspecified"} onChange={(event) => updateField(index, { currency: event.target.value as FieldMapping["currency"] })}><option value="unspecified">Sin especificar</option><option value="MXN">MXN</option><option value="EUR">EUR</option><option value="COP">COP</option><option value="ARS">ARS</option><option value="PEN">PEN</option><option value="CLP">CLP</option><option value="USD">USD</option><option value="other">Otra</option></select></label>)}</div></section>}
    {qualityA && qualityB && <section className="quality-grid"><QualityPanel label="A" quality={qualityA} /><QualityPanel label="B" quality={qualityB} /></section>}
    {sheetA && sheetB && fields.some((field) => (field.unit ?? "amount") === "amount" && (field.currency ?? "unspecified") === "unspecified") && <div className="notice info"><p>Confirma que ambos archivos usan la misma moneda antes de comparar los campos de importe sin moneda especificada.</p></div>}
    {qualityA && qualityB && <section className="mapping-preview"><h3>Vista previa de la configuración</h3><div className="preview-grid">{(["A", "B"] as const).map((side) => { const quality = side === "A" ? qualityA : qualityB; return <div key={side}><h4>Archivo {side}</h4><div className="table-wrap"><table><thead><tr><th>Fila</th><th>Clave</th>{fields.map((field) => <th key={field.label}>{field.label}</th>)}</tr></thead><tbody>{quality.previews.slice(0, 5).map((row) => <tr key={row.rowNumber}><td>{row.rowNumber}</td><td>{row.key ?? <strong>Clave incompleta</strong>}</td>{row.values.map((value, index) => <td key={index}>{formatAmount(value, fields[index]?.decimals ?? 2)}</td>)}</tr>)}</tbody></table></div></div>; })}</div></section>}
    {sheetA && sheetB && profileBootstrap?.session && <section className="mapping-preview"><h3>Perfil de comparación</h3><p>Guarda solo hoja, encabezados y reglas de comparación. Los archivos y las filas de nómina permanecen en tu navegador.</p>{canSaveProfiles || profiles.length ? <div className="form-grid"><label className="field"><span>Empresa</span><select value={profileCompanyId} onChange={(event) => { setProfileCompanyId(event.target.value); setSelectedProfileId(""); setProfileName(""); setProfileNeedsConfirmation(false); }}>{profileBootstrap.companies?.map((company) => <option key={company.organizationId} value={company.organizationId}>{company.name}</option>)}</select></label><label className="field"><span>Perfil guardado</span><select value={selectedProfileId} onChange={(event) => { const profile = profiles.find((candidate) => candidate.id === event.target.value); setSelectedProfileId(event.target.value); if (profile) { setProfileName(profile.name); if (canSaveProfiles) void applyProfile(profile); } else { setProfileName(""); setProfileNeedsConfirmation(false); } }}><option value="">Nuevo perfil</option>{profiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}</option>)}</select></label>{canSaveProfiles && <label className="field"><span>{selectedProfileId ? "Nombre del perfil" : "Nombre del nuevo perfil"}</span><input value={profileName} maxLength={80} placeholder="Nómina mensual" onChange={(event) => setProfileName(event.target.value)} /></label>}<div className="button-row">{canSaveProfiles && <button className="button secondary small" type="button" disabled={busy || !profileCompanyId || !selectedProfileId && profileUsage >= profileLimit} onClick={selectedProfileId ? updateProfile : saveProfile}>{selectedProfileId ? "Actualizar perfil" : "Guardar perfil"}</button>}{selectedProfileId && <button className="button secondary small" type="button" disabled={busy} onClick={deleteProfile}>Eliminar perfil</button>}</div>{canSaveProfiles ? <p>{profileUsage} de {profileLimit} perfiles usados en tu cuenta.</p> : <p>Tienes {profiles.length} perfiles guardados de un plan anterior. Puedes revisarlos o eliminarlos; su reutilización requiere un plan de pago.</p>}</div> : <div className="notice info"><p>Los perfiles reutilizables están disponibles con Profesional o Despacho.</p><a className="button secondary small" href="/precios/">Ver planes</a></div>}</section>}
    {selectedProfileId && profileDirty && <section className="notice info" aria-live="polite"><p><strong>Cambios sin guardar.</strong> Actualiza el perfil para reutilizar esta configuración. Si guardas un resumen ahora, conservará una configuración independiente.</p></section>}
    {selectedProfileId && canSaveProfiles && <div className="button-row"><button className="button secondary small" type="button" disabled={busy || profileUsage >= profileLimit} onClick={duplicateProfile}>Duplicar perfil</button></div>}
    {profileNeedsConfirmation && <section className="notice" aria-live="polite"><h3>Confirma la hoja sugerida</h3><p>El nombre de la hoja cambió y se seleccionó su posición original. Revisa la vista previa y el mapeo antes de continuar.</p><button className="button secondary small" type="button" onClick={() => { setProfileNeedsConfirmation(false); setError(""); setMessage("Hoja y mapeo confirmados. Ya puedes comparar."); }}>Confirmar hoja y mapeo</button></section>}
    {result && !result.blocked && profileBootstrap?.session && <section className="mapping-preview"><h3>Guardar resumen de revisión</h3><p>Se guardan conteos y configuración, nunca referencias de empleados, filas ni archivos. Los totales de control son opcionales.</p>{canSaveSummaries ? <div className="form-grid"><label className="field"><span>Título</span><input value={summaryTitle} maxLength={80} onChange={(event) => setSummaryTitle(event.target.value)} /></label><label className="field"><span>Periodo A</span><input value={periodA} maxLength={80} placeholder="Agosto 2026" onChange={(event) => setPeriodA(event.target.value)} /></label><label className="field"><span>Periodo B</span><input value={periodB} maxLength={80} placeholder="Septiembre 2026" onChange={(event) => setPeriodB(event.target.value)} /></label><label className="field"><span>Privacidad del resumen</span><select value={summaryPrivacyMode} onChange={(event) => setSummaryPrivacyMode(event.target.value as "counts-only" | "counts-and-control-totals")}><option value="counts-only">Solo conteos</option><option value="counts-and-control-totals">Conteos + totales de control</option></select><small>Solo conteos no guarda importes agregados en tu cuenta.</small></label><div className="button-row"><button className="button secondary small" type="button" disabled={busy || !profileCompanyId || summaryUsage >= summaryLimit} onClick={saveSummary}>Guardar resumen</button></div><p>{summaryUsage} de {summaryLimit} resúmenes usados en tu cuenta.</p></div> : <div className="notice info"><p>Los resúmenes de revisión están disponibles con Profesional o Despacho.</p><a className="button secondary small" href="/precios/">Ver planes</a></div>}</section>}
    {busy && <p role="status">Leyendo el archivo en tu dispositivo…</p>}{error && <p className="error" role="alert">{error}</p>}
    {message && <p className="notice info" role="status">{message}</p>}
    <div className="button-row"><button className="button" type="button" onClick={compare} disabled={!sheetA || !sheetB || busy}>Comparar archivos</button><button className="button secondary" type="button" onClick={clear}>Limpiar datos locales</button>{result && !result.blocked && <><button className="button secondary" type="button" onClick={exportDifferences}>Exportar anomalías CSV</button><button className="button secondary" type="button" disabled={busy} onClick={exportReviewReport}>Exportar informe XLSX</button></>}</div>
    {result?.blocked && (result.invalidKeyRowsA.length || result.invalidKeyRowsB.length ? <section className="notice" aria-live="polite"><h3>La comparación está detenida por claves incompletas</h3><p>Archivo A: {result.invalidKeyRowsA.length} filas; archivo B: {result.invalidKeyRowsB.length} filas. Completa las claves o corrige el mapeo: estas filas no se ignoran.</p></section> : <section className="notice" aria-live="polite"><h3>Se detectaron claves duplicadas: la comparación está detenida</h3><p>Archivo A: {result.duplicateKeysA.length}; archivo B: {result.duplicateKeysB.length}. CuadraNómina no decide por ti cuál fila usar.</p><fieldset className="duplicate-options"><legend>Tratamiento de claves repetidas</legend><label><input type="radio" name="duplicates" checked={duplicateHandling === "block"} onChange={() => setDuplicateHandling("block")} /> Bloquear y corregir los archivos</label><label><input type="radio" name="duplicates" checked={duplicateHandling === "sum"} onChange={() => setDuplicateHandling("sum")} /> Sumar importes por clave</label><label><input type="radio" name="duplicates" checked={duplicateHandling === "last"} onChange={() => setDuplicateHandling("last")} /> Usar la última fila de cada clave</label><label><input type="radio" name="duplicates" checked={duplicateHandling === "separate"} onChange={() => setDuplicateHandling("separate")} /> Comparar filas repetidas por su orden</label></fieldset><button className="button" type="button" onClick={compare} disabled={duplicateHandling === "block"}>Comparar con la opción elegida</button></section>)}
    {result && !result.blocked && <section aria-live="polite">
      <div className="summary-row"><span className="chip diff">{counts.CAMBIO ?? 0} cambios</span><span className="chip review">{counts.DENTRO_TOLERANCIA ?? 0} dentro de tolerancia</span><span className="chip">{counts.SOLO_ARCHIVO_A ?? 0} solo en A</span><span className="chip">{counts.SOLO_ARCHIVO_B ?? 0} solo en B</span><span className="chip ok">{counts.SIN_CAMBIO ?? 0} sin cambio</span><span className="chip review">{counts.IMPORTE_INVALIDO ?? 0} importes por revisar</span></div>
      <section className="control-totals"><h3>Totales efectivos de comparación</h3><p>Aplican la opción elegida para claves repetidas.</p><div className="table-wrap"><table><thead><tr><th>Campo</th><th>Total A</th><th>Total B</th><th>Diferencia</th><th>Valores válidos A/B</th></tr></thead><tbody>{result.controlTotals.map((total, index) => { const partial = controlTotalPartialState(result, index); return <tr key={total.label}><td>{total.label}</td><td>{formatAmount(total.totalA, total.decimals)}{partial.isPartialA ? " parcial" : ""}</td><td>{formatAmount(total.totalB, total.decimals)}{partial.isPartialB ? " parcial" : ""}</td><td>{signedAmount(total.difference, total.decimals)}</td><td>{total.validValuesA} / {total.validValuesB}</td></tr>; })}</tbody></table></div>{result.controlTotals.some((_, index) => { const partial = controlTotalPartialState(result, index); return partial.isPartialA || partial.isPartialB; }) && <p><small>Parcial significa que el total excluye valores que requieren revisión.</small></p>}</section>
      {topDifferences.length > 0 && <div className="top-differences"><h3>{hasMixedDimensions ? "Mayores diferencias porcentuales por revisar" : "Mayores diferencias por revisar"}</h3>{hasMixedDimensions && <p>Los campos usan unidades o monedas distintas; se evita compararlos por importe absoluto.</p>}<ol>{topDifferences.map((row) => { const highlight = differenceHighlight(row, hasMixedDimensions); const field = row.fields.find((candidate) => candidate.label === highlight.field); return <li key={row.key}><strong>{row.key}</strong> · {highlight.field || "Campo por revisar"} · {highlight.reason === "ZERO_BASE" ? "Cambio desde cero" : highlight.reason === "PERCENTAGE" ? formatPercentage(field?.percentage ?? null) : signedAmount(field?.difference ?? null, field?.decimals ?? 2)}</li>; })}</ol></div>}
      <div className="compare-result-controls"><div className="field"><label htmlFor="result-filter">Mostrar</label><select id="result-filter" value={filter} onChange={(event) => { setFilter(event.target.value as ResultFilter); setResultPage(1); }}><option value="TODOS">Todos</option><option value="CAMBIO">Cambios</option><option value="DENTRO_TOLERANCIA">Dentro de tolerancia</option><option value="SOLO_ARCHIVO_A">Solo en A</option><option value="SOLO_ARCHIVO_B">Solo en B</option><option value="IMPORTE_INVALIDO">Importes por revisar</option><option value="SIN_CAMBIO">Sin cambio</option></select></div><div className="field"><label htmlFor="result-sort">Ordenar</label><select id="result-sort" value={sortOrder} onChange={(event) => { setSortOrder(event.target.value as SortOrder); setResultPage(1); }}><option value="DIFFERENCE">{hasMixedDimensions ? "Mayor diferencia porcentual" : "Mayor diferencia"}</option><option value="PERCENTAGE">Mayor diferencia porcentual</option><option value="REFERENCE">Referencia A–Z</option></select></div><div className="field"><label htmlFor="result-query">Buscar clave</label><input id="result-query" value={resultQuery} onChange={(event) => { setResultQuery(event.target.value); setResultPage(1); }} placeholder="EMP-001" /></div></div>
      <div className="table-wrap"><table><thead><tr><th>Referencia</th><th>Filas A</th><th>Filas B</th>{fields.flatMap((field) => [<th key={`${field.label}-a`}>{field.label} A</th>, <th key={`${field.label}-b`}>{field.label} B</th>, <th key={`${field.label}-d`}>Diferencia</th>, <th key={`${field.label}-p`}>%</th>, <th key={`${field.label}-s`}>Estado {field.label}</th>])}<th>Estado general</th></tr></thead><tbody>{visibleRows.map((row) => <tr key={row.key}><td>{row.key}</td><td>{row.sourceRowsA.join(", ") || "—"}</td><td>{row.sourceRowsB.join(", ") || "—"}</td>{row.fields.flatMap((field) => [<td key={`${field.label}-a`}>{formatAmount(field.amountA, field.decimals)}</td>, <td key={`${field.label}-b`}>{formatAmount(field.amountB, field.decimals)}</td>, <td key={`${field.label}-d`}>{signedAmount(field.difference, field.decimals)}</td>, <td key={`${field.label}-p`}>{field.zeroBaseChange ? "Cambio desde cero" : formatPercentage(field.percentage)}</td>, <td key={`${field.label}-s`}><span className={`field-status field-status-${field.status}`}>{statusLabel(field.status)}</span></td>])}<td><strong>{statusLabel(row.status)}</strong></td></tr>)}{visibleRows.length === 0 && <tr><td colSpan={fields.length * 5 + 4}>No hay resultados para este filtro.</td></tr>}</tbody></table></div>
      <div className="pagination" aria-label="Paginación de resultados"><button className="button secondary compact-button" type="button" onClick={() => setResultPage((page) => Math.max(1, page - 1))} disabled={resultPage <= 1}>Anterior</button><span>Página {Math.min(resultPage, totalResultPages)} de {totalResultPages} · {matchedRows.length.toLocaleString("es")} resultados</span><button className="button secondary compact-button" type="button" onClick={() => setResultPage((page) => Math.min(totalResultPages, page + 1))} disabled={resultPage >= totalResultPages}>Siguiente</button></div>
    </section>}
    </fieldset>
  </div>;
}
