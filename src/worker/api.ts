import { toCsv } from "../lib/csv";
import { inferServiceYear, parseIsoDate } from "../lib/dates";
import { calculateFixedFactor } from "../lib/factor";
import { calculateCountryVacation, getCountryRulePack, type CountryCode } from "../lib/country-rules";
import { PLAN_LIMITS, type PlanCode } from "../lib/plans";
import type { SalaryType } from "../lib/rules";
import { createAuth, isAuthConfigured } from "./auth";
import {
  BillingConflictError,
  CheckoutProviderError,
  createCheckout,
  getUserPlan,
  getUserSubscription,
  isBillingConfigured,
} from "./billing";
import type { Env } from "./types";

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
};

export function canManageComparisonProfile(plan: PlanCode): boolean {
  return PLAN_LIMITS[plan].comparisonProfileLimit > 0;
}

class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code = "request_rejected",
    public readonly headers?: Record<string, string>,
  ) {
    super(message);
  }
}

interface MembershipRow {
  organizationId: string;
  name: string;
  slug: string;
  role: string;
  defaultCountry: CountryCode;
}

export interface AccountRun {
  id: string;
  employeeRef: string | null;
  countryCode: CountryCode;
  toolCode: "factor-imss" | "vacaciones";
  serviceYear: number | null;
  startDate: string | null;
  calculationDate: string | null;
  inferredServiceYear: number | null;
  manualServiceYearOverride: number | null;
  vacationYear: number | null;
  previousEmployerYears: number | null;
  referenceDateUsed: string | null;
  resultSummary: string;
  resultStatus: string;
  ruleSetId: string;
  calculatedAt: string;
  createdAt: string;
}

export interface UnifiedRunRow {
  source: "legacy" | "country";
  id: string;
  employeeRef: string | null;
  countryCode: CountryCode;
  toolCode: "factor-imss" | "vacaciones";
  serviceYear: number | null;
  startDate: string | null;
  calculationDate: string | null;
  inferredServiceYear: number | null;
  manualServiceYearOverride: number | null;
  displayedFactor: string | null;
  estimatedFixedSbc: string | null;
  resultStatus: string;
  ruleSetId: string;
  calculatedAt: string;
  createdAt: string;
  inputJson: string | null;
  resultJson: string | null;
}

interface Paginated<T> {
  items: T[];
  hasMore: boolean;
}

interface RunFilters {
  countryCode?: CountryCode;
  toolCode?: "factor-imss" | "vacaciones";
  employeeRef?: string;
  from?: string;
  to?: string;
}

const PRODUCT_RATE_LIMITS = {
  checkout: { maximum: 5, windowMs: 5 * 60_000 },
  export: { maximum: 10, windowMs: 60_000 },
  runWrite: { maximum: 60, windowMs: 60_000 },
  reminderWrite: { maximum: 60, windowMs: 60_000 },
  comparisonProfileWrite: { maximum: 30, windowMs: 60_000 },
  comparisonSummaryWrite: { maximum: 30, windowMs: 60_000 },
} as const;

type ProductRateLimitScope = keyof typeof PRODUCT_RATE_LIMITS;

interface ProductRateLimitRow {
  requestCount: number;
  windowStartedAt: string;
}

interface ComparisonProfileConfiguration {
  version: 3;
  engineVersion?: string;
  sheetAName: string;
  sheetBName: string;
  sheetAIndex?: number;
  sheetBIndex?: number;
  headerRowA: number;
  headerRowB: number;
  importA: { encoding: "auto" | "utf-8" | "windows-1252"; delimiter: "auto" | "," | ";" | "\t" };
  importB: { encoding: "auto" | "utf-8" | "windows-1252"; delimiter: "auto" | "," | ";" | "\t" };
  effectiveImportA?: { kind: "csv"; encoding: "utf-8" | "windows-1252"; delimiter: "," | ";" | "\t" } | { kind: "xlsx" };
  effectiveImportB?: { kind: "csv"; encoding: "utf-8" | "windows-1252"; delimiter: "," | ";" | "\t" } | { kind: "xlsx" };
  keyMappings: Array<{ label: string; columnA: string; columnB: string; columnAIndex?: number; columnBIndex?: number }>;
  fields: Array<{ label: string; columnA: string; columnB: string; columnAIndex?: number; columnBIndex?: number; decimals: number; unit: string; currency: string; blankPolicy: string; tolerance?: { kind: string; value?: number } }>;
  numericFormatA: string;
  numericFormatB: string;
  duplicateHandling: string;
  tolerance: { kind: string; value?: number };
}

interface ComparisonSummaryPayload {
  privacyMode: "counts-only" | "counts-and-control-totals";
  totalRowsA: number;
  totalRowsB: number;
  completeKeysA: number;
  completeKeysB: number;
  incompleteKeysA: number;
  incompleteKeysB: number;
  duplicateKeysA: number;
  duplicateKeysB: number;
  invalidAmountsA: number;
  invalidAmountsB: number;
  counts: Record<string, number>;
  controlTotals: Array<{ label: string; unit: string; currency: string; decimals: number; totalA: number; totalB: number; difference: number; validValuesA: number; validValuesB: number; isPartialA: boolean; isPartialB: boolean }>;
}

function json(data: unknown, status = 200, headers?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), { status, headers: { ...JSON_HEADERS, ...headers } });
}

function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  return Boolean(origin && origin === new URL(request.url).origin);
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const length = Number(request.headers.get("content-length") || "0");
  if (length > 32_768) throw new ApiError(413, "La solicitud supera el límite permitido.");
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    throw new ApiError(415, "Se requiere contenido JSON.");
  }
  let body: unknown;
  try {
    const reader = request.body?.getReader();
    if (!reader) throw new Error("Cuerpo vacío");
    const bytes = new Uint8Array(32_768);
    let received = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (received + value.byteLength > bytes.byteLength) {
        await reader.cancel().catch(() => {});
        throw new ApiError(413, "La solicitud supera el límite permitido.");
      }
      bytes.set(value, received);
      received += value.byteLength;
    }
    body = JSON.parse(new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(bytes.subarray(0, received)));
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(400, "El cuerpo JSON no se puede leer.");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ApiError(400, "El cuerpo de la solicitud no es válido.");
  }
  return body as Record<string, unknown>;
}

function readText(value: unknown, label: string, maxLength: number, required = true): string {
  if (typeof value !== "string") {
    if (!required && value == null) return "";
    throw new ApiError(400, `${label} no es válido.`);
  }
  const normalized = value.trim();
  if (required && !normalized) throw new ApiError(400, `${label} es obligatorio.`);
  if (normalized.length > maxLength) throw new ApiError(400, `${label} supera el límite permitido.`);
  return normalized;
}

function readInteger(value: unknown, label: string, minimum: number, maximum: number): number {
  if (!Number.isInteger(value) || Number(value) < minimum || Number(value) > maximum) {
    throw new ApiError(400, `${label} debe estar entre ${minimum} y ${maximum}.`);
  }
  return Number(value);
}

function readOptionalInteger(value: unknown, label: string, minimum: number, maximum: number): number | undefined {
  if (value == null || value === "") return undefined;
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(parsed) || parsed < minimum || parsed > maximum) {
    throw new ApiError(400, `${label} debe estar entre ${minimum} y ${maximum}.`);
  }
  return parsed;
}

function readPlainObject(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new ApiError(400, `${label} no es válido.`);
  return value as Record<string, unknown>;
}

function readComparisonTolerance(value: unknown, label: string): { kind: "exact" | "absolute" | "percent"; value?: number } {
  const record = readPlainObject(value, label);
  const kind = readText(record.kind, label, 16) as "exact" | "absolute" | "percent";
  if (!( ["exact", "absolute", "percent"] as const).includes(kind)) throw new ApiError(400, `${label} no es válida.`);
  return kind === "exact" ? { kind } : { kind, value: readOptionalNumber(record.value, label, 0, 1_000_000) ?? 0 };
}

function readOptionalNumber(value: unknown, label: string, minimum: number, maximum: number): number | undefined {
  if (value == null || value === "") return undefined;
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed) || parsed < minimum || parsed > maximum) throw new ApiError(400, `${label} debe estar entre ${minimum} y ${maximum}.`);
  return parsed;
}

export function migrateComparisonProfile(value: unknown): ComparisonProfileConfiguration {
  const record = readPlainObject(value, "La configuración");
  const version = record.version == null ? 1 : readInteger(record.version, "La versión del perfil", 1, 3);
  if (version !== 1 && version !== 2 && version !== 3) throw new ApiError(400, "La versión del perfil no está permitida.");
  const keyMappings = Array.isArray(record.keyMappings) ? record.keyMappings : [];
  const fields = Array.isArray(record.fields) ? record.fields : [];
  if (keyMappings.length < 1 || keyMappings.length > 6 || fields.length < 1 || fields.length > 20) throw new ApiError(400, "La configuración debe incluir de 1 a 6 claves y de 1 a 20 campos.");
  const mapping = (item: unknown, label: string) => {
    const entry = readPlainObject(item, label);
    const columnAIndex = readOptionalInteger(entry.columnAIndex, `${label} posición A`, 0, 20_000);
    const columnBIndex = readOptionalInteger(entry.columnBIndex, `${label} posición B`, 0, 20_000);
    return { label: readText(entry.label, `${label} nombre`, 80), columnA: readText(entry.columnA, `${label} columna A`, 160), columnB: readText(entry.columnB, `${label} columna B`, 160), ...(columnAIndex == null ? {} : { columnAIndex }), ...(columnBIndex == null ? {} : { columnBIndex }) };
  };
  const parsedFields = fields.map((item, index) => {
    const entry = readPlainObject(item, `El campo ${index + 1}`);
    const base = mapping(entry, `El campo ${index + 1}`);
    const unit = readText(entry.unit, `La unidad del campo ${index + 1}`, 16);
    const blankPolicy = readText(entry.blankPolicy, `Los vacíos del campo ${index + 1}`, 16);
    if (!( ["amount", "hours", "factor", "quantity"] as const).includes(unit as "amount" | "hours" | "factor" | "quantity") || !( ["review", "zero"] as const).includes(blankPolicy as "review" | "zero")) throw new ApiError(400, "La configuración de campo no está permitida.");
    const currency = entry.currency == null ? "unspecified" : readText(entry.currency, `La moneda del campo ${index + 1}`, 16);
    if (!( ["MXN", "EUR", "COP", "ARS", "PEN", "CLP", "USD", "other", "unspecified"] as const).includes(currency as "MXN" | "EUR" | "COP" | "ARS" | "PEN" | "CLP" | "USD" | "other" | "unspecified")) throw new ApiError(400, "La configuración de moneda no está permitida.");
    const tolerance = entry.tolerance == null ? undefined : readComparisonTolerance(entry.tolerance, `La tolerancia del campo ${index + 1}`);
    return { ...base, decimals: readInteger(entry.decimals, `Los decimales del campo ${index + 1}`, 0, 6), unit, currency: unit === "amount" ? currency : "unspecified", blankPolicy, ...(tolerance ? { tolerance } : {}) };
  });
  const numericFormatA = readText(record.numericFormatA, "El formato del archivo A", 16);
  const numericFormatB = readText(record.numericFormatB, "El formato del archivo B", 16);
  const duplicateHandling = readText(record.duplicateHandling, "El tratamiento de duplicados", 16);
  if (!( ["auto", "decimal-comma", "decimal-dot"] as const).includes(numericFormatA as "auto" | "decimal-comma" | "decimal-dot") || !( ["auto", "decimal-comma", "decimal-dot"] as const).includes(numericFormatB as "auto" | "decimal-comma" | "decimal-dot") || !( ["block", "sum", "last", "separate"] as const).includes(duplicateHandling as "block" | "sum" | "last" | "separate")) throw new ApiError(400, "La configuración de comparación no está permitida.");
  const sheetAIndex = version >= 2 ? readOptionalInteger(record.sheetAIndex, "La posición de hoja A", 0, 100) : undefined;
  const sheetBIndex = version >= 2 ? readOptionalInteger(record.sheetBIndex, "La posición de hoja B", 0, 100) : undefined;
  const importSettings = (value: unknown, label: string) => {
    if (value == null) return { encoding: "auto" as const, delimiter: "auto" as const };
    const entry = readPlainObject(value, label);
    const encoding = readText(entry.encoding, `${label} codificación`, 16) as "auto" | "utf-8" | "windows-1252";
    const delimiter = typeof entry.delimiter === "string" ? entry.delimiter as "auto" | "," | ";" | "\t" : "" as "auto" | "," | ";" | "\t";
    if (!( ["auto", "utf-8", "windows-1252"] as const).includes(encoding) || !( ["auto", ",", ";", "\t"] as const).includes(delimiter)) throw new ApiError(400, "La configuración de importación no está permitida.");
    return { encoding, delimiter };
  };
  const effectiveImport = (value: unknown, label: string) => {
    if (value == null) return undefined;
    const entry = readPlainObject(value, label);
    const kind = readText(entry.kind, `${label} tipo`, 16);
    if (kind === "xlsx") return { kind: "xlsx" as const };
    if (kind !== "csv") throw new ApiError(400, "La importación efectiva no está permitida.");
    const encoding = readText(entry.encoding, `${label} codificación`, 16) as "utf-8" | "windows-1252";
    const delimiter = typeof entry.delimiter === "string" ? entry.delimiter as "," | ";" | "\t" : "" as "," | ";" | "\t";
    if (!( ["utf-8", "windows-1252"] as const).includes(encoding) || !( [",", ";", "\t"] as const).includes(delimiter)) throw new ApiError(400, "La importación efectiva no está permitida.");
    return { kind: "csv" as const, encoding, delimiter };
  };
  const engineVersion = record.engineVersion == null ? undefined : readText(record.engineVersion, "La versión del motor", 64);
  const effectiveImportA = effectiveImport(record.effectiveImportA, "La importación efectiva A");
  const effectiveImportB = effectiveImport(record.effectiveImportB, "La importación efectiva B");
  return { version: 3, ...(engineVersion ? { engineVersion } : {}), sheetAName: readText(record.sheetAName, "La hoja A", 80), sheetBName: readText(record.sheetBName, "La hoja B", 80), ...(sheetAIndex == null ? {} : { sheetAIndex }), ...(sheetBIndex == null ? {} : { sheetBIndex }), headerRowA: readInteger(record.headerRowA, "La fila de encabezados A", 1, 100), headerRowB: readInteger(record.headerRowB, "La fila de encabezados B", 1, 100), importA: importSettings(record.importA, "La importación A"), importB: importSettings(record.importB, "La importación B"), ...(effectiveImportA ? { effectiveImportA } : {}), ...(effectiveImportB ? { effectiveImportB } : {}), keyMappings: keyMappings.map((item, index) => mapping(item, `La clave ${index + 1}`)), fields: parsedFields, numericFormatA, numericFormatB, duplicateHandling, tolerance: readComparisonTolerance(record.tolerance, "La tolerancia general") };
}

export const readComparisonConfiguration = migrateComparisonProfile;

export function readComparisonSummary(value: unknown): ComparisonSummaryPayload {
  const record = readPlainObject(value, "El resumen");
  const privacyMode = record.privacyMode == null ? "counts-and-control-totals" : readText(record.privacyMode, "La privacidad del resumen", 32) as ComparisonSummaryPayload["privacyMode"];
  if (!( ["counts-only", "counts-and-control-totals"] as const).includes(privacyMode)) throw new ApiError(400, "La privacidad del resumen no está permitida.");
  const count = (key: string) => readInteger(record[key], `El resumen ${key}`, 0, 20_000);
  const countsRecord = readPlainObject(record.counts, "Los conteos");
  const counts = Object.fromEntries(["CAMBIO", "DENTRO_TOLERANCIA", "SOLO_ARCHIVO_A", "SOLO_ARCHIVO_B", "SIN_CAMBIO", "IMPORTE_INVALIDO"].map((key) => [key, readInteger(countsRecord[key] ?? 0, `El conteo ${key}`, 0, 20_000)]));
  const controlTotals = Array.isArray(record.controlTotals) ? record.controlTotals : [];
  if (controlTotals.length > 20) throw new ApiError(400, "Hay demasiados totales de control.");
  return { privacyMode, totalRowsA: count("totalRowsA"), totalRowsB: count("totalRowsB"), completeKeysA: count("completeKeysA"), completeKeysB: count("completeKeysB"), incompleteKeysA: count("incompleteKeysA"), incompleteKeysB: count("incompleteKeysB"), duplicateKeysA: count("duplicateKeysA"), duplicateKeysB: count("duplicateKeysB"), invalidAmountsA: count("invalidAmountsA"), invalidAmountsB: count("invalidAmountsB"), counts, controlTotals: controlTotals.map((item, index) => { const total = readPlainObject(item, `El total ${index + 1}`); const unit = readText(total.unit, `La unidad del total ${index + 1}`, 16); if (!(["amount", "hours", "factor", "quantity"] as const).includes(unit as "amount" | "hours" | "factor" | "quantity")) throw new ApiError(400, "La unidad de un total de control no está permitida."); const currency = total.currency == null ? "unspecified" : readText(total.currency, `La moneda del total ${index + 1}`, 16); if (!( ["MXN", "EUR", "COP", "ARS", "PEN", "CLP", "USD", "other", "unspecified"] as const).includes(currency as "MXN" | "EUR" | "COP" | "ARS" | "PEN" | "CLP" | "USD" | "other" | "unspecified")) throw new ApiError(400, "La moneda de un total de control no está permitida."); const partialA = total.isPartialA === true; const partialB = total.isPartialB === true; if (total.isPartialA != null && typeof total.isPartialA !== "boolean" || total.isPartialB != null && typeof total.isPartialB !== "boolean") throw new ApiError(400, "El estado parcial de un total de control no es válido."); return { label: readText(total.label, `El total ${index + 1}`, 80), unit, currency: unit === "amount" ? currency : "unspecified", decimals: readInteger(total.decimals, `Los decimales del total ${index + 1}`, 0, 6), totalA: readOptionalNumber(total.totalA, `El total A ${index + 1}`, -1_000_000_000_000, 1_000_000_000_000) ?? 0, totalB: readOptionalNumber(total.totalB, `El total B ${index + 1}`, -1_000_000_000_000, 1_000_000_000_000) ?? 0, difference: readOptionalNumber(total.difference, `La diferencia ${index + 1}`, -1_000_000_000_000, 1_000_000_000_000) ?? 0, validValuesA: readInteger(total.validValuesA, `Los valores válidos A ${index + 1}`, 0, 20_000), validValuesB: readInteger(total.validValuesB, `Los valores válidos B ${index + 1}`, 0, 20_000), isPartialA: partialA, isPartialB: partialB }; }) };
}

export function readQueryInteger(value: string | null, label: string, minimum: number, maximum: number, fallback: number): number {
  if (value == null || value === "") return fallback;
  return readInteger(Number(value), label, minimum, maximum);
}

function readDate(value: unknown, label: string): string {
  const date = readText(value, label, 10);
  try {
    parseIsoDate(date);
  } catch {
    throw new ApiError(400, `${label} debe usar el formato AAAA-MM-DD.`);
  }
  return date;
}

export function readFactorServiceYear(body: Record<string, unknown>) {
  const startDate = readDate(body.startDate, "La fecha de ingreso");
  const calculationDate = readDate(body.calculationDate, "La fecha de cálculo");
  let inferredServiceYear: number;
  try {
    inferredServiceYear = inferServiceYear(startDate, calculationDate);
  } catch (error) {
    throw new ApiError(400, error instanceof Error ? error.message : "No se pudo inferir el año de servicio.");
  }
  const requestedManualOverride = readOptionalInteger(body.manualServiceYearOverride, "El ajuste manual del año de servicio", 1, 100);
  const manualServiceYearOverride = requestedManualOverride === inferredServiceYear ? undefined : requestedManualOverride;
  return { startDate, calculationDate, inferredServiceYear, manualServiceYearOverride, serviceYear: manualServiceYearOverride ?? inferredServiceYear };
}

export function readRunFilters(url: URL): RunFilters {
  const country = readText(url.searchParams.get("country"), "El país", 2, false) as CountryCode | "";
  if (country && !("mx es co ar pe cl".split(" ") as CountryCode[]).includes(country)) {
    throw new ApiError(400, "El país no está permitido.");
  }
  const tool = readText(url.searchParams.get("tool"), "La herramienta", 32, false);
  if (tool && tool !== "factor-imss" && tool !== "vacaciones") {
    throw new ApiError(400, "La herramienta no está permitida.");
  }
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const parsedFrom = from ? readDate(from, "La fecha inicial") : undefined;
  const parsedTo = to ? readDate(to, "La fecha final") : undefined;
  if (parsedFrom && parsedTo && parsedFrom > parsedTo) {
    throw new ApiError(400, "La fecha inicial no puede ser posterior a la fecha final.");
  }
  return {
    countryCode: country || undefined,
    toolCode: tool as RunFilters["toolCode"] | undefined,
    employeeRef: readText(url.searchParams.get("q"), "La referencia", 80, false) || undefined,
    from: parsedFrom,
    to: parsedTo,
  };
}

export function escapeSqlLike(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

async function requireMembership(env: Env, userId: string, organizationId: string) {
  const member = await env.DB.prepare(
    "SELECT role FROM member WHERE userId = ? AND organizationId = ? LIMIT 1",
  ).bind(userId, organizationId).first<{ role: string }>();
  if (!member) throw new ApiError(403, "No tienes acceso a esta empresa.");
  return member;
}

export function rateLimitRetryAfterSeconds(windowStartedAt: string | undefined, windowMs: number, now = new Date()): number {
  const startedAt = windowStartedAt ? new Date(windowStartedAt).getTime() : Number.NaN;
  return Number.isFinite(startedAt)
    ? Math.max(1, Math.ceil((startedAt + windowMs - now.getTime()) / 1_000))
    : Math.ceil(windowMs / 1_000);
}

async function enforceUserRateLimit(env: Env, userId: string, scope: ProductRateLimitScope): Promise<void> {
  const policy = PRODUCT_RATE_LIMITS[scope];
  const now = new Date();
  const windowStartedAt = now.toISOString();
  const resetBefore = new Date(now.getTime() - policy.windowMs).toISOString();
  const result = await env.DB.prepare(
    `INSERT INTO productRateLimit (userId, scope, windowStartedAt, requestCount)
     VALUES (?, ?, ?, 1)
     ON CONFLICT(userId, scope) DO UPDATE SET
       requestCount = CASE WHEN windowStartedAt <= ? THEN 1 ELSE requestCount + 1 END,
       windowStartedAt = CASE WHEN windowStartedAt <= ? THEN excluded.windowStartedAt ELSE windowStartedAt END
     RETURNING requestCount, windowStartedAt`,
  ).bind(userId, scope, windowStartedAt, resetBefore, resetBefore).first<ProductRateLimitRow>();
  if (!result || Number(result.requestCount) > policy.maximum) {
    const retryAfter = rateLimitRetryAfterSeconds(result?.windowStartedAt, policy.windowMs, now);
    throw new ApiError(429, "Demasiadas solicitudes. Inténtalo de nuevo en unos minutos.", "rate_limited", { "retry-after": String(retryAfter) });
  }
}

function auditStatement(
  env: Env,
  userId: string,
  organizationId: string | null,
  action: string,
  targetType: string,
  targetId: string | null,
) {
  return env.DB.prepare(
    `INSERT INTO auditEvent
      (id, organizationId, userId, action, targetType, targetId, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).bind(crypto.randomUUID(), organizationId, userId, action, targetType, targetId, new Date().toISOString());
}

async function bootstrap(request: Request, env: Env, auth: ReturnType<typeof createAuth>) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return json({
      session: null,
      authAvailable: isAuthConfigured(env),
      billingAvailable: isBillingConfigured(env),
    });
  }

  const [memberships, subscription, usage] = await Promise.all([
    env.DB.prepare(
      `SELECT m.organizationId, o.name, o.slug, m.role, o.defaultCountry
       FROM member m JOIN organization o ON o.id = m.organizationId
       WHERE m.userId = ? ORDER BY o.createdAt ASC`,
    ).bind(session.user.id).all<MembershipRow>(),
    getUserSubscription(env, session.user.id),
    env.DB.prepare(
      `SELECT
        ((SELECT COUNT(*) FROM calculationRun WHERE createdBy = ?)
          + (SELECT COUNT(*) FROM countryCalculationRun WHERE createdBy = ?)) AS savedRuns,
        (SELECT COUNT(*) FROM anniversaryReminder WHERE createdBy = ? AND status = 'pending') AS reminders,
        (SELECT COUNT(*) FROM comparisonProfile WHERE createdBy = ?) AS comparisonProfiles,
        (SELECT COUNT(*) FROM comparisonSummary WHERE createdBy = ?) AS comparisonSummaries`,
    ).bind(session.user.id, session.user.id, session.user.id, session.user.id, session.user.id).first<{ savedRuns: number; reminders: number; comparisonProfiles: number; comparisonSummaries: number }>(),
  ]);
  const plan = subscription?.paidAccess ? subscription.plan : "gratis";

  return json({
    session: { user: { id: session.user.id, name: session.user.name, email: session.user.email } },
    companies: memberships.results,
    plan,
    subscription,
    limits: PLAN_LIMITS[plan],
    usage: {
      savedRuns: Number(usage?.savedRuns || 0),
      reminders: Number(usage?.reminders || 0),
      comparisonProfiles: Number(usage?.comparisonProfiles || 0),
      comparisonSummaries: Number(usage?.comparisonSummaries || 0),
    },
    authAvailable: isAuthConfigured(env),
    billingAvailable: isBillingConfigured(env),
  });
}

async function getRunsForOrganization(
  env: Env,
  organizationId: string,
  limit: number,
  offset: number,
  filters: RunFilters = {},
): Promise<Paginated<AccountRun>> {
  const clauses: string[] = [];
  const values: (string | number)[] = [organizationId, organizationId];
  if (filters.countryCode) {
    clauses.push("countryCode = ?");
    values.push(filters.countryCode);
  }
  if (filters.toolCode) {
    clauses.push("toolCode = ?");
    values.push(filters.toolCode);
  }
  if (filters.employeeRef) {
    clauses.push("employeeRef LIKE ? ESCAPE '\\'");
    values.push(`%${escapeSqlLike(filters.employeeRef)}%`);
  }
  if (filters.from) {
    clauses.push("substr(calculatedAt, 1, 10) >= ?");
    values.push(filters.from);
  }
  if (filters.to) {
    clauses.push("substr(calculatedAt, 1, 10) <= ?");
    values.push(filters.to);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const result = await env.DB.prepare(
    `SELECT * FROM (
       SELECT 'legacy' AS source, id, employeeRef, 'mx' AS countryCode, 'factor-imss' AS toolCode,
         serviceYear, startDate, calculationDate, inferredServiceYear, manualServiceYearOverride, displayedFactor, estimatedFixedSbc, resultStatus, ruleSetId, calculatedAt, createdAt,
         NULL AS inputJson, NULL AS resultJson
       FROM calculationRun WHERE organizationId = ?
       UNION ALL
       SELECT 'country' AS source, id, employeeRef, countryCode, toolCode,
         NULL AS serviceYear, NULL AS startDate, NULL AS calculationDate, NULL AS inferredServiceYear, NULL AS manualServiceYearOverride, NULL AS displayedFactor, NULL AS estimatedFixedSbc, 'CALCULADO' AS resultStatus,
         ruleSetId, calculatedAt, createdAt, inputJson, resultJson
       FROM countryCalculationRun WHERE organizationId = ?
     ) ${where} ORDER BY createdAt DESC LIMIT ? OFFSET ?`,
  ).bind(...values, limit + 1, offset).all<UnifiedRunRow>();
  const items = result.results.slice(0, limit).map(normalizeAccountRun);
  return { items, hasMore: result.results.length > limit };
}

function readStoredObject(value: string | null): Record<string, unknown> {
  try {
    const parsed = JSON.parse(value || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

export function normalizeAccountRun(run: UnifiedRunRow): AccountRun {
  if (run.source === "legacy") return {
    id: run.id, employeeRef: run.employeeRef, countryCode: "mx", toolCode: "factor-imss",
    serviceYear: run.serviceYear, startDate: run.startDate, calculationDate: run.calculationDate,
    inferredServiceYear: run.inferredServiceYear, manualServiceYearOverride: run.manualServiceYearOverride,
    vacationYear: null, previousEmployerYears: null, referenceDateUsed: null,
    resultSummary: run.estimatedFixedSbc ? `Factor ${run.displayedFactor} · SBC ${run.estimatedFixedSbc}` : `Factor ${run.displayedFactor}`,
    resultStatus: run.resultStatus, ruleSetId: run.ruleSetId, calculatedAt: run.calculatedAt, createdAt: run.createdAt,
  };
  const input = readStoredObject(run.inputJson);
  const calculation = readStoredObject(run.resultJson);
  return {
    id: run.id, employeeRef: run.employeeRef, countryCode: run.countryCode, toolCode: "vacaciones",
    serviceYear: typeof input.completedYears === "number" ? input.completedYears : null,
    startDate: typeof input.startDate === "string" ? input.startDate : null,
    calculationDate: typeof input.calculationDate === "string" ? input.calculationDate : null,
    inferredServiceYear: null, manualServiceYearOverride: null,
    vacationYear: typeof input.vacationYear === "number" ? input.vacationYear : null,
    previousEmployerYears: typeof input.previousEmployerYears === "number" ? input.previousEmployerYears : null,
    referenceDateUsed: typeof calculation.referenceDateUsed === "string" ? calculation.referenceDateUsed : null,
    resultSummary: calculation.vacationDays == null ? "Aún no corresponde el mínimo anual" : `${calculation.vacationDays} ${typeof calculation.vacationUnit === "string" ? calculation.vacationUnit : "días"}`,
    resultStatus: run.resultStatus, ruleSetId: run.ruleSetId, calculatedAt: run.calculatedAt, createdAt: run.createdAt,
  };
}

async function getAllRunsForOrganization(env: Env, organizationId: string, filters: RunFilters = {}): Promise<AccountRun[]> {
  const allRuns: AccountRun[] = [];
  const limit = 500;
  let offset = 0;

  while (true) {
    const page = await getRunsForOrganization(env, organizationId, limit, offset, filters);
    allRuns.push(...page.items);
    if (!page.hasMore) return allRuns;
    offset += limit;
  }
}

async function listRuns(request: Request, env: Env, userId: string) {
  const url = new URL(request.url);
  const organizationId = readText(url.searchParams.get("organizationId"), "La empresa", 128);
  await requireMembership(env, userId, organizationId);
  const limit = readQueryInteger(url.searchParams.get("limit"), "El límite", 1, 100, 50);
  const page = readQueryInteger(url.searchParams.get("page"), "La página", 1, 1_000, 1);
  const result = await getRunsForOrganization(env, organizationId, limit, (page - 1) * limit, readRunFilters(url));
  return json({ runs: result.items, page, hasMore: result.hasMore });
}

async function updateOrganizationDefaultCountry(request: Request, env: Env, userId: string, organizationId: string) {
  const body = await readJson(request);
  const membership = await requireMembership(env, userId, organizationId);
  if (membership.role !== "owner") throw new ApiError(403, "Solo la persona propietaria puede cambiar el país predeterminado.");
  const countryCode = readText(body.countryCode, "El país predeterminado", 2) as CountryCode;
  if (!(["mx", "es", "co", "ar", "pe", "cl"] as CountryCode[]).includes(countryCode)) {
    throw new ApiError(400, "El país no está permitido.");
  }
  await env.DB.batch([
    env.DB.prepare("UPDATE organization SET defaultCountry = ? WHERE id = ?").bind(countryCode, organizationId),
    auditStatement(env, userId, organizationId, "organization.default_country_updated", "organization", organizationId),
  ]);
  return json({ success: true, defaultCountry: countryCode });
}

async function saveRun(request: Request, env: Env, userId: string) {
  await enforceUserRateLimit(env, userId, "runWrite");
  const body = await readJson(request);
  const organizationId = readText(body.organizationId, "La empresa", 128);
  await requireMembership(env, userId, organizationId);

  const plan = await getUserPlan(env, userId);
  const limits = PLAN_LIMITS[plan];
  if (limits.savedRunLimit === 0) return json({ error: "paid_plan_required" }, 402);
  const usage = await env.DB.prepare(
    `SELECT ((SELECT COUNT(*) FROM calculationRun WHERE createdBy = ?)
      + (SELECT COUNT(*) FROM countryCalculationRun WHERE createdBy = ?)) AS count`,
  ).bind(userId, userId).first<{ count: number }>();
  if (Number(usage?.count || 0) >= limits.savedRunLimit) {
    return json({ error: "saved_run_limit_reached", limit: limits.savedRunLimit }, 409);
  }

  const toolCode = readText(body.toolCode, "La herramienta", 32, false) || "factor-imss";
  if (toolCode === "vacaciones") {
    const countryCode = readText(body.countryCode, "El país", 2) as CountryCode;
    if (!("mx es co ar pe cl".split(" ") as CountryCode[]).includes(countryCode)) {
      throw new ApiError(400, "El país no está permitido.");
    }
    const startDate = readDate(body.startDate, "La fecha de ingreso");
    const calculationDate = countryCode === "ar" ? undefined : readDate(body.calculationDate, "La fecha de consulta");
    const vacationYear = countryCode === "ar"
      ? readInteger(body.vacationYear, "El año de vacaciones", 1900, 2200)
      : undefined;
    const pack = getCountryRulePack(countryCode);
    const previousEmployerYears = countryCode === "cl"
      ? readOptionalInteger(body.previousEmployerYears, "Los años anteriores reconocidos", 0, 10)
      : undefined;
    let calculation;
    try {
      calculation = calculateCountryVacation({
        countryCode,
        startDate,
        referenceDate: calculationDate,
        vacationYear,
        previousEmployerYears,
      });
    } catch (error) {
      throw new ApiError(400, error instanceof Error ? error.message : "No se pudo calcular la referencia de vacaciones.");
    }
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const employeeRef = readText(body.employeeRef, "La referencia", 80, false) || null;
    const input = JSON.stringify({ startDate, calculationDate, vacationYear, previousEmployerYears, completedYears: calculation.completedYears });
    const result = {
      vacationDays: calculation.vacationDays,
      vacationUnit: pack.vacationUnit,
      referenceDateUsed: calculation.referenceDateUsed,
      referenceDescription: calculation.referenceDescription,
    };
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO countryCalculationRun
          (id, organizationId, createdBy, employeeRef, countryCode, toolCode, inputJson,
           resultJson, ruleSetId, calculatedAt, createdAt)
         VALUES (?, ?, ?, ?, ?, 'vacaciones', ?, ?, ?, ?, ?)`,
      ).bind(id, organizationId, userId, employeeRef, countryCode, input, JSON.stringify(result), pack.ruleSetId, now, now),
      auditStatement(env, userId, organizationId, "calculation.saved", "countryCalculationRun", id),
    ]);
    return json({ id, result: { ...result, completedYears: calculation.completedYears, ruleSetId: pack.ruleSetId } }, 201);
  }
  if (toolCode !== "factor-imss") throw new ApiError(400, "La herramienta no está permitida.");
  const salaryType = readText(body.salaryType, "El tipo de salario", 16) as SalaryType;
  if (!(["fijo", "variable", "mixto"] as const).includes(salaryType)) {
    throw new ApiError(400, "El tipo de salario no está permitido.");
  }
  const { startDate, calculationDate, inferredServiceYear, manualServiceYearOverride, serviceYear } = readFactorServiceYear(body);
  const contractualVacationDays = body.contractualVacationDays == null
    ? undefined
    : readInteger(body.contractualVacationDays, "Los días de vacaciones", 0, 365);
  let result;
  try {
    result = calculateFixedFactor({
      serviceYear,
      salaryType,
      dailySalary: readText(body.dailySalary, "El salario diario", 32),
      aguinaldoDays: readText(body.aguinaldoDays, "Los días de aguinaldo", 32),
      vacationPremiumPct: readText(body.vacationPremiumPct, "La prima vacacional", 32),
      contractualVacationDays,
    });
  } catch (error) {
    throw new ApiError(400, error instanceof Error ? error.message : "No se pudo calcular el factor.");
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const employeeRef = readText(body.employeeRef, "La referencia", 80, false) || null;

  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO calculationRun
        (id, organizationId, createdBy, employeeRef, serviceYear, startDate, calculationDate, inferredServiceYear, manualServiceYearOverride, salaryType, dailySalary,
         aguinaldoDays, vacationPremiumPct, vacationDays, displayedFactor, estimatedFixedSbc,
         resultStatus, ruleSetId, calculatedAt, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      id, organizationId, userId, employeeRef, serviceYear, startDate, calculationDate, inferredServiceYear, manualServiceYearOverride ?? null, salaryType,
      readText(body.dailySalary, "El salario diario", 32), result.aguinaldoDays,
      result.vacationPremiumPct, result.vacationDaysUsed, result.displayedFactor,
      result.estimatedFixedSbc, result.status, result.ruleVersion, now, now,
    ),
    auditStatement(env, userId, organizationId, "calculation.saved", "calculationRun", id),
  ]);
  return json({ id, result, inferredServiceYear, manualServiceYearOverride: manualServiceYearOverride ?? null }, 201);
}

async function deleteRun(request: Request, env: Env, userId: string, id: string) {
  const body = await readJson(request);
  const organizationId = readText(body.organizationId, "La empresa", 128);
  await requireMembership(env, userId, organizationId);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM calculationRun WHERE id = ? AND organizationId = ?").bind(id, organizationId),
    env.DB.prepare("DELETE FROM countryCalculationRun WHERE id = ? AND organizationId = ?").bind(id, organizationId),
    auditStatement(env, userId, organizationId, "calculation.deleted", "calculationRun", id),
  ]);
  return json({ success: true });
}

async function listReminders(request: Request, env: Env, userId: string) {
  const url = new URL(request.url);
  const organizationId = readText(url.searchParams.get("organizationId"), "La empresa", 128);
  await requireMembership(env, userId, organizationId);
  const limit = readQueryInteger(url.searchParams.get("limit"), "El límite", 1, 100, 50);
  const page = readQueryInteger(url.searchParams.get("page"), "La página", 1, 1_000, 1);
  const reminders = await env.DB.prepare(
    `SELECT id, employeeRef, dueDate, status, countryCode, ruleSetId, createdAt, updatedAt
     FROM anniversaryReminder WHERE organizationId = ?
     ORDER BY status ASC, dueDate ASC LIMIT ? OFFSET ?`,
  ).bind(organizationId, limit + 1, (page - 1) * limit).all();
  return json({ reminders: reminders.results.slice(0, limit), page, hasMore: reminders.results.length > limit });
}

async function saveReminder(request: Request, env: Env, userId: string) {
  await enforceUserRateLimit(env, userId, "reminderWrite");
  const body = await readJson(request);
  const organizationId = readText(body.organizationId, "La empresa", 128);
  await requireMembership(env, userId, organizationId);
  const plan = await getUserPlan(env, userId);
  const limits = PLAN_LIMITS[plan];
  if (limits.reminderLimit === 0) return json({ error: "paid_plan_required" }, 402);
  const usage = await env.DB.prepare(
    "SELECT COUNT(*) AS count FROM anniversaryReminder WHERE createdBy = ? AND status = 'pending'",
  ).bind(userId).first<{ count: number }>();
  if (Number(usage?.count || 0) >= limits.reminderLimit) {
    return json({ error: "reminder_limit_reached", limit: limits.reminderLimit }, 409);
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const countryCode = readText(body.countryCode, "El país", 2) as CountryCode;
  if (!("mx es co ar pe cl".split(" ") as CountryCode[]).includes(countryCode)) {
    throw new ApiError(400, "El país no está permitido.");
  }
  const ruleSetId = getCountryRulePack(countryCode).ruleSetId;
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO anniversaryReminder
        (id, organizationId, createdBy, employeeRef, dueDate, status, ruleSetId, createdAt, updatedAt, countryCode)
       VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?)`,
    ).bind(
      id, organizationId, userId,
      readText(body.employeeRef, "La referencia", 80),
      readDate(body.dueDate, "La fecha de aniversario"),
      ruleSetId, now, now, countryCode,
    ),
    auditStatement(env, userId, organizationId, "reminder.created", "anniversaryReminder", id),
  ]);
  return json({ id }, 201);
}

async function completeReminder(request: Request, env: Env, userId: string, id: string) {
  const body = await readJson(request);
  const organizationId = readText(body.organizationId, "La empresa", 128);
  await requireMembership(env, userId, organizationId);
  await env.DB.batch([
    env.DB.prepare(
      "UPDATE anniversaryReminder SET status = 'completed', updatedAt = ? WHERE id = ? AND organizationId = ?",
    ).bind(new Date().toISOString(), id, organizationId),
    auditStatement(env, userId, organizationId, "reminder.completed", "anniversaryReminder", id),
  ]);
  return json({ success: true });
}

async function deleteReminder(request: Request, env: Env, userId: string, id: string) {
  const body = await readJson(request);
  const organizationId = readText(body.organizationId, "La empresa", 128);
  await requireMembership(env, userId, organizationId);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM anniversaryReminder WHERE id = ? AND organizationId = ?").bind(id, organizationId),
    auditStatement(env, userId, organizationId, "reminder.deleted", "anniversaryReminder", id),
  ]);
  return json({ success: true });
}

async function exportRuns(request: Request, env: Env, userId: string) {
  const url = new URL(request.url);
  const organizationId = readText(url.searchParams.get("organizationId"), "La empresa", 128);
  await requireMembership(env, userId, organizationId);
  await enforceUserRateLimit(env, userId, "export");
  const result = await getAllRunsForOrganization(env, organizationId, readRunFilters(url));
  const rows = [
    ["referencia", "pais", "herramienta", "antiguedad", "fecha_ingreso", "fecha_calculo_factor", "anio_inferido", "ajuste_manual", "anio_vacaciones", "anios_anteriores_reconocidos", "fecha_referencia_vacaciones", "resultado", "estado", "regla", "fecha_guardado"],
    ...result.map((row) => [row.employeeRef, row.countryCode, row.toolCode, row.serviceYear, row.startDate, row.calculationDate, row.inferredServiceYear, row.manualServiceYearOverride, row.vacationYear, row.previousEmployerYears, row.referenceDateUsed, row.resultSummary, row.resultStatus, row.ruleSetId, row.calculatedAt]),
  ];
  await auditStatement(env, userId, organizationId, "calculations.exported", "organization", organizationId).run();
  return new Response(`\uFEFF${toCsv(rows)}`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": "attachment; filename=historial-cuadranomina.csv",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

async function listComparisonProfiles(request: Request, env: Env, userId: string) {
  const organizationId = readText(new URL(request.url).searchParams.get("organizationId"), "La empresa", 128);
  await requireMembership(env, userId, organizationId);
  const result = await env.DB.prepare(
    "SELECT id, name, configurationJson, createdAt, updatedAt FROM comparisonProfile WHERE organizationId = ? ORDER BY updatedAt DESC LIMIT 100",
  ).bind(organizationId).all<{ id: string; name: string; configurationJson: string; createdAt: string; updatedAt: string }>();
  return json({ profiles: result.results.map((profile) => ({ ...profile, configuration: migrateComparisonProfile(JSON.parse(profile.configurationJson)) })) });
}

async function saveComparisonProfile(request: Request, env: Env, userId: string) {
  await enforceUserRateLimit(env, userId, "comparisonProfileWrite");
  const body = await readJson(request);
  const organizationId = readText(body.organizationId, "La empresa", 128);
  await requireMembership(env, userId, organizationId);
  const plan = await getUserPlan(env, userId);
  const limit = PLAN_LIMITS[plan].comparisonProfileLimit;
  if (limit === 0) return json({ error: "paid_plan_required", message: "Los perfiles reutilizables están disponibles con Profesional o Despacho." }, 402);
  const usage = await env.DB.prepare("SELECT COUNT(*) AS count FROM comparisonProfile WHERE createdBy = ?").bind(userId).first<{ count: number }>();
  if (Number(usage?.count || 0) >= limit) return json({ error: "comparison_profile_limit_reached", limit, message: `Alcanzaste el límite de ${limit} perfiles de tu plan.` }, 409);
  const configuration = readComparisonConfiguration(body.configuration);
  const id = crypto.randomUUID(); const now = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO comparisonProfile (id, organizationId, createdBy, name, configurationJson, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(id, organizationId, userId, readText(body.name, "El nombre del perfil", 80), JSON.stringify(configuration), now, now),
    auditStatement(env, userId, organizationId, "comparison_profile.created", "comparisonProfile", id),
  ]);
  return json({ id, configuration }, 201);
}

async function updateComparisonProfile(request: Request, env: Env, userId: string, id: string) {
  await enforceUserRateLimit(env, userId, "comparisonProfileWrite");
  const body = await readJson(request); const organizationId = readText(body.organizationId, "La empresa", 128);
  await requireMembership(env, userId, organizationId);
  const plan = await getUserPlan(env, userId);
  if (!canManageComparisonProfile(plan)) return json({ error: "paid_plan_required", message: "Actualizar perfiles requiere Profesional o Despacho." }, 402);
  const existing = await env.DB.prepare("SELECT id FROM comparisonProfile WHERE id = ? AND organizationId = ? LIMIT 1").bind(id, organizationId).first<{ id: string }>();
  if (!existing) throw new ApiError(404, "El perfil no existe en esta empresa.");
  const configuration = readComparisonConfiguration(body.configuration); const name = readText(body.name, "El nombre del perfil", 80); const now = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare("UPDATE comparisonProfile SET name = ?, configurationJson = ?, updatedAt = ? WHERE id = ? AND organizationId = ?").bind(name, JSON.stringify(configuration), now, id, organizationId),
    auditStatement(env, userId, organizationId, "comparison_profile.updated", "comparisonProfile", id),
  ]);
  return json({ id, name, configuration, updatedAt: now });
}

async function deleteComparisonProfile(request: Request, env: Env, userId: string, id: string) {
  const body = await readJson(request); const organizationId = readText(body.organizationId, "La empresa", 128);
  await requireMembership(env, userId, organizationId);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM comparisonProfile WHERE id = ? AND organizationId = ?").bind(id, organizationId),
    auditStatement(env, userId, organizationId, "comparison_profile.deleted", "comparisonProfile", id),
  ]);
  return json({ success: true });
}

async function listComparisonSummaries(request: Request, env: Env, userId: string) {
  const url = new URL(request.url);
  const organizationId = readText(url.searchParams.get("organizationId"), "La empresa", 128);
  await requireMembership(env, userId, organizationId);
  const limit = readQueryInteger(url.searchParams.get("limit"), "El límite", 1, 100, 50);
  const page = readQueryInteger(url.searchParams.get("page"), "La página", 1, 1_000, 1);
  const result = await env.DB.prepare(
    "SELECT id, profileId, title, periodA, periodB, summaryJson, configurationJson, createdAt FROM comparisonSummary WHERE organizationId = ? ORDER BY createdAt DESC LIMIT ? OFFSET ?",
  ).bind(organizationId, limit + 1, (page - 1) * limit).all<{ id: string; profileId: string | null; title: string; periodA: string | null; periodB: string | null; summaryJson: string; configurationJson: string; createdAt: string }>();
  const count = await env.DB.prepare("SELECT COUNT(*) AS count FROM comparisonSummary WHERE organizationId = ?").bind(organizationId).first<{ count: number }>();
  return json({ summaries: result.results.slice(0, limit).map((summary) => ({ ...summary, summary: readComparisonSummary(JSON.parse(summary.summaryJson)), configuration: migrateComparisonProfile(JSON.parse(summary.configurationJson)) })), page, hasMore: result.results.length > limit, companyCount: Number(count?.count || 0) });
}

async function saveComparisonSummary(request: Request, env: Env, userId: string) {
  await enforceUserRateLimit(env, userId, "comparisonSummaryWrite");
  const body = await readJson(request); const organizationId = readText(body.organizationId, "La empresa", 128);
  await requireMembership(env, userId, organizationId);
  const plan = await getUserPlan(env, userId); const limit = PLAN_LIMITS[plan].comparisonSummaryLimit;
  if (limit === 0) return json({ error: "paid_plan_required", message: "Los resúmenes de revisión están disponibles con Profesional o Despacho." }, 402);
  const usage = await env.DB.prepare("SELECT COUNT(*) AS count FROM comparisonSummary WHERE createdBy = ?").bind(userId).first<{ count: number }>();
  if (Number(usage?.count || 0) >= limit) return json({ error: "comparison_summary_limit_reached", limit, message: `Alcanzaste el límite de ${limit} resúmenes de tu plan.` }, 409);
  const configuration = readComparisonConfiguration(body.configuration); const summary = readComparisonSummary(body.summary);
  const profileId = readText(body.profileId, "El perfil", 64, false) || null;
  if (profileId) {
    const profile = await env.DB.prepare("SELECT id FROM comparisonProfile WHERE id = ? AND organizationId = ? LIMIT 1").bind(profileId, organizationId).first<{ id: string }>();
    if (!profile) throw new ApiError(400, "El perfil no pertenece a esta empresa.");
  }
  const id = crypto.randomUUID(); const now = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO comparisonSummary (id, organizationId, createdBy, profileId, title, periodA, periodB, summaryJson, configurationJson, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(id, organizationId, userId, profileId, readText(body.title, "El título", 80), readText(body.periodA, "El periodo A", 80, false) || null, readText(body.periodB, "El periodo B", 80, false) || null, JSON.stringify(summary), JSON.stringify(configuration), now),
    auditStatement(env, userId, organizationId, "comparison_summary.saved", "comparisonSummary", id),
  ]);
  return json({ id }, 201);
}

async function deleteComparisonSummary(request: Request, env: Env, userId: string, id: string) {
  const body = await readJson(request); const organizationId = readText(body.organizationId, "La empresa", 128);
  await requireMembership(env, userId, organizationId);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM comparisonSummary WHERE id = ? AND organizationId = ?").bind(id, organizationId),
    auditStatement(env, userId, organizationId, "comparison_summary.deleted", "comparisonSummary", id),
  ]);
  return json({ success: true });
}

export const PRODUCT_DATA_DELETE_TABLES = ["calculationRun", "countryCalculationRun", "anniversaryReminder", "comparisonProfile", "comparisonSummary"] as const;

async function deleteMyProductData(env: Env, userId: string) {
  await env.DB.batch([
    ...PRODUCT_DATA_DELETE_TABLES.map((table) => env.DB.prepare(`DELETE FROM ${table} WHERE createdBy = ?`).bind(userId)),
    env.DB.prepare("DELETE FROM auditEvent WHERE userId = ?").bind(userId),
  ]);
  return json({ success: true });
}

async function startCheckout(request: Request, env: Env, user: { id: string; email: string }) {
  await enforceUserRateLimit(env, user.id, "checkout");
  if (!isBillingConfigured(env)) throw new ApiError(503, "Pancake todavía no está configurado.");
  const body = await readJson(request);
  const plan = readText(body.plan, "El plan", 20);
  if (plan !== "profesional" && plan !== "despacho") {
    throw new ApiError(400, "El plan no está permitido.");
  }
  try {
    const checkoutUrl = await createCheckout(env, new URL(request.url).origin, user, plan);
    return json({ checkoutUrl });
  } catch (error) {
    if (error instanceof BillingConflictError) throw new ApiError(409, error.message);
    if (error instanceof CheckoutProviderError) {
      const messages = {
        waffo_invalid_request: "No se pudo preparar el Checkout. Revisa el plan e inténtalo de nuevo.",
        waffo_auth_failed: "El servicio de Checkout no pudo autenticarse. Inténtalo más tarde.",
        waffo_product_error: "El plan seleccionado no está disponible para Checkout.",
        waffo_checkout_failed: "No se pudo iniciar el Checkout. Inténtalo de nuevo.",
      } as const;
      throw new ApiError(error.httpStatus, messages[error.code], error.code);
    }
    throw error;
  }
}

export async function handleV1Api(request: Request, env: Env): Promise<Response> {
  try {
    const url = new URL(request.url);
    const auth = createAuth(env, url.origin);
    if (url.pathname === "/api/v1/bootstrap" && request.method === "GET") {
      return await bootstrap(request, env, auth);
    }

    const session = await auth.api.getSession({ headers: request.headers });
    if (!session) return json({ error: "unauthorized" }, 401);
    if (request.method !== "GET" && !sameOrigin(request)) {
      return json({ error: "invalid_origin" }, 403);
    }

    if (url.pathname === "/api/v1/billing/checkout" && request.method === "POST") {
      return await startCheckout(request, env, session.user);
    }

    if (url.pathname === "/api/v1/runs" && request.method === "GET") {
      return await listRuns(request, env, session.user.id);
    }
    if (url.pathname === "/api/v1/runs" && request.method === "POST") {
      return await saveRun(request, env, session.user.id);
    }
    const organizationDefaultCountryMatch = url.pathname.match(/^\/api\/v1\/organizations\/([a-f0-9-]+)\/default-country$/i);
    if (organizationDefaultCountryMatch && request.method === "PATCH") {
      return await updateOrganizationDefaultCountry(request, env, session.user.id, organizationDefaultCountryMatch[1]);
    }
    const runMatch = url.pathname.match(/^\/api\/v1\/runs\/([a-f0-9-]+)$/i);
    if (runMatch && request.method === "DELETE") {
      return await deleteRun(request, env, session.user.id, runMatch[1]);
    }
    if (url.pathname === "/api/v1/reminders" && request.method === "GET") {
      return await listReminders(request, env, session.user.id);
    }
    if (url.pathname === "/api/v1/reminders" && request.method === "POST") {
      return await saveReminder(request, env, session.user.id);
    }
    const reminderMatch = url.pathname.match(/^\/api\/v1\/reminders\/([a-f0-9-]+)\/complete$/i);
    if (reminderMatch && request.method === "PATCH") {
      return await completeReminder(request, env, session.user.id, reminderMatch[1]);
    }
    const reminderDeleteMatch = url.pathname.match(/^\/api\/v1\/reminders\/([a-f0-9-]+)$/i);
    if (reminderDeleteMatch && request.method === "DELETE") {
      return await deleteReminder(request, env, session.user.id, reminderDeleteMatch[1]);
    }
    if (url.pathname === "/api/v1/export" && request.method === "GET") {
      return await exportRuns(request, env, session.user.id);
    }
    if (url.pathname === "/api/v1/comparison-profiles" && request.method === "GET") {
      return await listComparisonProfiles(request, env, session.user.id);
    }
    if (url.pathname === "/api/v1/comparison-profiles" && request.method === "POST") {
      return await saveComparisonProfile(request, env, session.user.id);
    }
    const comparisonProfileMatch = url.pathname.match(/^\/api\/v1\/comparison-profiles\/([a-f0-9-]+)$/i);
    if (comparisonProfileMatch && request.method === "DELETE") {
      return await deleteComparisonProfile(request, env, session.user.id, comparisonProfileMatch[1]);
    }
    if (comparisonProfileMatch && request.method === "PATCH") {
      return await updateComparisonProfile(request, env, session.user.id, comparisonProfileMatch[1]);
    }
    if (url.pathname === "/api/v1/comparison-summaries" && request.method === "GET") {
      return await listComparisonSummaries(request, env, session.user.id);
    }
    if (url.pathname === "/api/v1/comparison-summaries" && request.method === "POST") {
      return await saveComparisonSummary(request, env, session.user.id);
    }
    const comparisonSummaryMatch = url.pathname.match(/^\/api\/v1\/comparison-summaries\/([a-f0-9-]+)$/i);
    if (comparisonSummaryMatch && request.method === "DELETE") {
      return await deleteComparisonSummary(request, env, session.user.id, comparisonSummaryMatch[1]);
    }
    if (url.pathname === "/api/v1/my-product-data" && request.method === "DELETE") {
      return await deleteMyProductData(env, session.user.id);
    }
    return json({ error: "not_found" }, 404);
  } catch (error) {
    if (error instanceof ApiError) return json({ error: error.code, message: error.message }, error.status, error.headers);
    console.error("V1 API error", error);
    return json({ error: "internal_error", message: "No se pudo completar la solicitud." }, 500);
  }
}
