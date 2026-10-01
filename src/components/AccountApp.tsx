import { useCallback, useEffect, useMemo, useRef, useState, type SyntheticEvent } from "react";
import { authClient } from "../lib/auth-client";
import { trackEvent } from "../lib/analytics";
import { inferServiceYear, toLocalIsoDate } from "../lib/dates";
import { PLAN_LIMITS, type PlanCode } from "../lib/plans";
import { readVacationSaveDraft } from "../lib/vacation-save-draft";

const COUNTRY_OPTIONS = [
  ["mx", "México"], ["es", "España"], ["co", "Colombia"],
  ["ar", "Argentina"], ["pe", "Perú"], ["cl", "Chile"],
] as const;
const BILLING_PORTAL_URL = "https://pancake.waffo.ai/consumer/portal/login";
const BILLING_RETURN_DELAYS = [0, 1_000, 2_000, 4_000, 3_000];
const FACTOR_DRAFT_STORAGE_KEY = "cn-factor-save-draft";
const VACATION_DRAFT_STORAGE_KEY = "cn-vacation-save-draft";
type CountryCode = (typeof COUNTRY_OPTIONS)[number][0];

interface Company {
  organizationId: string;
  name: string;
  slug: string;
  role: string;
  defaultCountry: CountryCode;
}

interface BootstrapData {
  session: { user: { id: string; name: string; email: string } } | null;
  companies?: Company[];
  plan?: PlanCode;
  subscription?: { plan: Exclude<PlanCode, "gratis">; status: string; currentPeriodEnd: string | null; gracePeriodEnd?: string | null; paidAccess?: boolean } | null;
  limits?: (typeof PLAN_LIMITS)[PlanCode];
  usage?: { savedRuns: number; reminders: number; comparisonProfiles: number; comparisonSummaries: number };
  authAvailable: boolean;
  billingAvailable: boolean;
}

interface Run {
  id: string;
  employeeRef: string | null;
  serviceYear: number | null;
  startDate: string | null;
  calculationDate: string | null;
  inferredServiceYear: number | null;
  manualServiceYearOverride: number | null;
  vacationYear: number | null;
  previousEmployerYears: number | null;
  referenceDateUsed: string | null;
  countryCode: CountryCode;
  toolCode: "factor-imss" | "vacaciones";
  resultSummary: string;
  resultStatus: string;
  ruleSetId: string;
  calculatedAt: string;
}

interface Reminder {
  id: string;
  employeeRef: string;
  dueDate: string;
  status: string;
  countryCode: CountryCode;
  ruleSetId: string;
}

interface ComparisonSummary {
  id: string;
  title: string;
  periodA: string | null;
  periodB: string | null;
  createdAt: string;
  summary: { privacyMode?: "counts-only" | "counts-and-control-totals"; totalRowsA: number; totalRowsB: number; completeKeysA: number; completeKeysB: number; incompleteKeysA: number; incompleteKeysB: number; duplicateKeysA: number; duplicateKeysB: number; invalidAmountsA: number; invalidAmountsB: number; counts: Record<string, number>; controlTotals: Array<{ label: string; currency?: string; totalA: number; totalB: number; difference: number; decimals: number; validValuesA?: number; validValuesB?: number; isPartialA?: boolean; isPartialB?: boolean }> };
  configuration: { engineVersion?: string; sheetAName: string; sheetBName: string; headerRowA: number; headerRowB: number; keyMappings: Array<{ label: string; columnA: string; columnB: string }>; fields: Array<{ label: string; columnA: string; columnB: string; decimals: number; unit: string; currency?: string; blankPolicy: string; tolerance?: { kind: string; value?: number } }>; importA?: { encoding: string; delimiter: string }; importB?: { encoding: string; delimiter: string }; effectiveImportA?: { kind: "csv"; encoding: string; delimiter: string } | { kind: "xlsx" }; effectiveImportB?: { kind: "csv"; encoding: string; delimiter: string } | { kind: "xlsx" }; numericFormatA: string; numericFormatB: string; duplicateHandling: string; tolerance: { kind: string; value?: number } };
}

interface PageResult<T> {
  page: number;
  hasMore: boolean;
  [key: string]: T[] | number | boolean;
}

type RunFilterCountry = CountryCode | "";
type RunFilterTool = "" | "factor-imss" | "vacaciones";

function isExpectedAbort(error: unknown): boolean {
  return (
    error instanceof DOMException &&
    error.name === "AbortError"
  ) || (
    error instanceof Error &&
    (
      error.name === "AbortError" ||
      error.message.toLowerCase().includes("signal is aborted")
    )
  );
}

interface FactorDraft {
  startDate: string;
  calculationDate: string;
  manualServiceYearOverride?: number;
  salaryType: "fijo" | "variable" | "mixto";
  dailySalary: string;
  aguinaldoDays: string;
  vacationPremiumPct: string;
  vacationDays: string;
}

interface VacationDraft {
  countryCode: CountryCode;
  startDate: string;
  calculationDate: string;
  vacationYear: string;
  previousEmployerYears: string;
}

function defaultFactorDraft(): FactorDraft {
  return { startDate: "", calculationDate: toLocalIsoDate(), salaryType: "fijo", dailySalary: "", aguinaldoDays: "15", vacationPremiumPct: "25", vacationDays: "" };
}

function readFactorDraft(): FactorDraft | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(FACTOR_DRAFT_STORAGE_KEY) || "null") as Partial<FactorDraft> | null;
    if (!value || typeof value.startDate !== "string" || typeof value.calculationDate !== "string" || !["fijo", "variable", "mixto"].includes(value.salaryType || "")) return null;
    const draft = { ...defaultFactorDraft(), ...value };
    if ([draft.startDate, draft.calculationDate, draft.dailySalary, draft.aguinaldoDays, draft.vacationPremiumPct, draft.vacationDays].some((item) => typeof item !== "string" || item.length > 32)) return null;
    if (draft.manualServiceYearOverride != null && (!Number.isInteger(draft.manualServiceYearOverride) || draft.manualServiceYearOverride < 1 || draft.manualServiceYearOverride > 100)) return null;
    return draft;
  } catch { return null; }
}

function defaultVacationDraft(countryCode: CountryCode = "mx"): VacationDraft {
  return { countryCode, startDate: "", calculationDate: toLocalIsoDate(), vacationYear: String(new Date().getFullYear()), previousEmployerYears: "0" };
}

function readVacationDraft(): VacationDraft | null {
  try {
    const value = readVacationSaveDraft(JSON.parse(sessionStorage.getItem(VACATION_DRAFT_STORAGE_KEY) || "null"));
    if (!value) return null;
    return { ...defaultVacationDraft(value.countryCode), startDate: value.startDate, ...(value.calculationDate ? { calculationDate: value.calculationDate } : {}), ...(value.vacationYear ? { vacationYear: String(value.vacationYear) } : {}), ...(value.previousEmployerYears != null ? { previousEmployerYears: String(value.previousEmployerYears) } : {}) };
  } catch { return null; }
}

async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    credentials: "same-origin",
    ...options,
    headers: options?.body
      ? { "content-type": "application/json", ...options.headers }
      : options?.headers,
  });
  const payload = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) {
    const message = typeof payload.message === "string" ? payload.message : "No se pudo completar la solicitud.";
    throw new Error(message);
  }
  return payload as T;
}

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
}

function displayDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("es", { dateStyle: "medium" }).format(date);
}

function subscriptionLabel(status: string): string {
  if (status === "active" || status === "trialing") return "Activo";
  if (status === "canceling") return "Cancelación programada";
  if (status === "past_due") return "Pago pendiente";
  return "Estado de suscripción pendiente";
}

function importLabel(value: ComparisonSummary["configuration"]["effectiveImportA"]): string {
  if (!value) return "No registrada";
  return value.kind === "xlsx" ? "XLSX" : `${value.encoding} / ${value.delimiter}`;
}

export default function AccountApp() {
  const [bootstrap, setBootstrap] = useState<BootstrapData | null>(null);
  const [activeCompanyId, setActiveCompanyId] = useState("");
  const [runs, setRuns] = useState<Run[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [comparisonSummaries, setComparisonSummaries] = useState<ComparisonSummary[]>([]);
  const [runPage, setRunPage] = useState(1);
  const [reminderPage, setReminderPage] = useState(1);
  const [comparisonSummaryPage, setComparisonSummaryPage] = useState(1);
  const [runsHaveMore, setRunsHaveMore] = useState(false);
  const [remindersHaveMore, setRemindersHaveMore] = useState(false);
  const [comparisonSummariesHaveMore, setComparisonSummariesHaveMore] = useState(false);
  const [comparisonSummaryCompanyCount, setComparisonSummaryCompanyCount] = useState(0);
  const [runSearchInput, setRunSearchInput] = useState("");
  const [runSearch, setRunSearch] = useState("");
  const [runCountry, setRunCountry] = useState<RunFilterCountry>("");
  const [runTool, setRunTool] = useState<RunFilterTool>("");
  const [runFrom, setRunFrom] = useState("");
  const [runTo, setRunTo] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [countryCode, setCountryCode] = useState<CountryCode>("mx");
  const [reminderCountry, setReminderCountry] = useState<CountryCode>("mx");
  const [newCompanyCountry, setNewCompanyCountry] = useState<CountryCode>("mx");
  const [toolCode, setToolCode] = useState<"factor-imss" | "vacaciones">("factor-imss");
  const [factorDraft, setFactorDraft] = useState<FactorDraft>(defaultFactorDraft);
  const [factorServiceYearOverride, setFactorServiceYearOverride] = useState("");
  const [factorManualAdjustment, setFactorManualAdjustment] = useState(false);
  const [factorDraftRestored, setFactorDraftRestored] = useState(false);
  const [vacationDraft, setVacationDraft] = useState<VacationDraft>(defaultVacationDraft);
  const [vacationDraftRestored, setVacationDraftRestored] = useState(false);
  const restoredCalculationDraft = useRef(false);
  const [billingReturn, setBillingReturn] = useState(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("billing") === "return");
  const [billingRefreshAvailable, setBillingRefreshAvailable] = useState(false);
  const [planIntent] = useState<"profesional" | "despacho" | null>(() => {
    if (typeof window === "undefined") return null;
    const plan = new URLSearchParams(window.location.search).get("plan");
    return plan === "profesional" || plan === "despacho" ? plan : null;
  });

  const runFilters = useMemo(() => ({
    q: runSearch.trim(), country: runCountry, tool: runTool, from: runFrom, to: runTo,
  }), [runCountry, runFrom, runSearch, runTo, runTool]);
  const hasRunFilters = Object.values(runFilters).some(Boolean);
  const inferredFactorServiceYear = useMemo(() => {
    try { return factorDraft.startDate ? inferServiceYear(factorDraft.startDate, factorDraft.calculationDate) : null; }
    catch { return null; }
  }, [factorDraft.calculationDate, factorDraft.startDate]);

  function exportUrl(includeFilters: boolean): string {
    const query = new URLSearchParams({ organizationId: activeCompanyId });
    if (includeFilters) {
      for (const [key, value] of Object.entries(runFilters)) if (value) query.set(key, value);
    }
    return `/api/v1/export?${query}`;
  }

  const refreshBootstrap = useCallback(async () => {
    const data = await api<BootstrapData>("/api/v1/bootstrap");
    setBootstrap(data);
    setActiveCompanyId((current) => current || data.companies?.[0]?.organizationId || "");
    return data;
  }, []);

  const refreshRuns = useCallback(async (
    organizationId: string,
    requestedRunPage = 1,
    filters = { q: "", country: "", tool: "", from: "", to: "" },
    signal?: AbortSignal,
  ) => {
    if (!organizationId) {
      setRuns([]);
      setRunsHaveMore(false);
      return;
    }
    const runQuery = new URLSearchParams({ organizationId, limit: "50", page: String(requestedRunPage) });
    for (const [key, value] of Object.entries(filters)) if (value) runQuery.set(key, value);
    const runData = await api<PageResult<Run> & { runs: Run[] }>(`/api/v1/runs?${runQuery}`, { signal });
    if (signal?.aborted) return;
    setRuns(runData.runs);
    setRunsHaveMore(runData.hasMore);
  }, []);

  const refreshReminders = useCallback(async (
    organizationId: string,
    requestedReminderPage = 1,
    signal?: AbortSignal,
  ) => {
    if (!organizationId) {
      setReminders([]);
      setRemindersHaveMore(false);
      return;
    }
    const reminderQuery = new URLSearchParams({ organizationId, limit: "50", page: String(requestedReminderPage) });
    const reminderData = await api<PageResult<Reminder> & { reminders: Reminder[] }>(`/api/v1/reminders?${reminderQuery}`, { signal });
    if (signal?.aborted) return;
    setReminders(reminderData.reminders);
    setRemindersHaveMore(reminderData.hasMore);
  }, []);

  const refreshComparisonSummaries = useCallback(async (organizationId: string, requestedPage = 1, signal?: AbortSignal) => {
    if (!organizationId) { setComparisonSummaries([]); setComparisonSummariesHaveMore(false); setComparisonSummaryCompanyCount(0); return; }
    const data = await api<PageResult<ComparisonSummary> & { summaries: ComparisonSummary[]; companyCount: number }>(`/api/v1/comparison-summaries?${new URLSearchParams({ organizationId, limit: "50", page: String(requestedPage) })}`, { signal });
    if (signal?.aborted) return;
    setComparisonSummaries(data.summaries);
    setComparisonSummariesHaveMore(data.hasMore);
    setComparisonSummaryCompanyCount(data.companyCount);
  }, []);

  useEffect(() => {
    refreshBootstrap().catch((error) => setMessage(error instanceof Error ? error.message : "No se pudo abrir la cuenta."));
  }, [refreshBootstrap]);

  useEffect(() => {
    if (!billingReturn) return;
    let cancelled = false;

    const verifySubscription = async () => {
      setMessage("Estamos verificando tu suscripción…");
      setBillingRefreshAvailable(false);
      for (const delay of BILLING_RETURN_DELAYS) {
        if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
        if (cancelled) return;
        try {
          const data = await refreshBootstrap();
          if (data.plan && data.plan !== "gratis") {
            window.history.replaceState({}, "", "/cuenta/");
            setBillingReturn(false);
            setMessage(`Tu plan ${PLAN_LIMITS[data.plan].label} ya está activo.`);
            return;
          }
        } catch {
          // The normal account bootstrap effect reports a persistent error.
        }
      }
      if (!cancelled) {
        setMessage("El pago fue recibido, pero la activación puede tardar unos segundos.");
        setBillingRefreshAvailable(true);
      }
    };

    void verifySubscription();
    return () => { cancelled = true; };
  }, [billingReturn, refreshBootstrap]);

  useEffect(() => {
    if (!bootstrap?.session || sessionStorage.getItem("cn-signup-intent") !== "1") return;
    sessionStorage.removeItem("cn-signup-intent");
    trackEvent("signup_completed");
  }, [bootstrap?.session]);

  useEffect(() => {
    if (!bootstrap?.session || typeof window === "undefined" || new URLSearchParams(window.location.search).get("vacation") !== "save") return;
    const draft = readVacationDraft();
    if (!draft) return;
    restoredCalculationDraft.current = true;
    setCountryCode(draft.countryCode);
    setToolCode("vacaciones");
    setVacationDraft(draft);
    setVacationDraftRestored(true);
    window.history.replaceState({}, "", "/cuenta/");
  }, [bootstrap?.session]);

  useEffect(() => {
    if (!bootstrap?.session || typeof window === "undefined" || new URLSearchParams(window.location.search).get("factor") !== "save") return;
    const draft = readFactorDraft();
    if (!draft) return;
    restoredCalculationDraft.current = true;
    setCountryCode("mx");
    setToolCode("factor-imss");
    setFactorDraft(draft);
    setFactorServiceYearOverride(draft.manualServiceYearOverride?.toString() || "");
    setFactorManualAdjustment(draft.manualServiceYearOverride != null);
    setFactorDraftRestored(true);
    window.history.replaceState({}, "", "/cuenta/");
  }, [bootstrap?.session]);

  useEffect(() => {
    if (!bootstrap?.session) return;
    const controller = new AbortController();
    refreshRuns(activeCompanyId, runPage, runFilters, controller.signal).catch((error) => {
      if (isExpectedAbort(error)) return;
      setMessage(error instanceof Error ? error.message : "No se pudieron cargar los cálculos.");
    });
    return () => controller.abort();
  }, [activeCompanyId, bootstrap?.session, refreshRuns, runFilters, runPage]);

  useEffect(() => {
    if (!bootstrap?.session) return;
    const controller = new AbortController();
    refreshReminders(activeCompanyId, reminderPage, controller.signal).catch((error) => {
      if (isExpectedAbort(error)) return;
      setMessage(error instanceof Error ? error.message : "No se pudieron cargar los seguimientos.");
    });
    return () => controller.abort();
  }, [activeCompanyId, bootstrap?.session, refreshReminders, reminderPage]);

  useEffect(() => {
    if (!bootstrap?.session) return;
    const controller = new AbortController();
    refreshComparisonSummaries(activeCompanyId, comparisonSummaryPage, controller.signal).catch((error) => {
      if (isExpectedAbort(error)) return;
      setMessage(error instanceof Error ? error.message : "No se pudieron cargar las revisiones.");
    });
    return () => controller.abort();
  }, [activeCompanyId, bootstrap?.session, comparisonSummaryPage, refreshComparisonSummaries]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setRunSearch(runSearchInput);
      setRunPage(1);
    }, 400);
    return () => window.clearTimeout(timeout);
  }, [runSearchInput]);

  const activeCompany = useMemo(
    () => bootstrap?.companies?.find((company) => company.organizationId === activeCompanyId),
    [activeCompanyId, bootstrap?.companies],
  );

  useEffect(() => {
    if (!activeCompany) return;
    if (restoredCalculationDraft.current) {
      setReminderCountry(activeCompany.defaultCountry);
      return;
    }
    setCountryCode(activeCompany.defaultCountry);
    setReminderCountry(activeCompany.defaultCountry);
  }, [activeCompany]);

  useEffect(() => {
    if (!bootstrap?.session || !planIntent) return;
    document.getElementById("planes")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [bootstrap?.session, planIntent]);

  async function signIn() {
    setMessage("");
    sessionStorage.setItem("cn-signup-intent", "1");
    trackEvent("signup_clicked");
    const query = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams();
    const saveIntent = query.get("factor") === "save" ? "/cuenta/?factor=save" : query.get("vacation") === "save" ? "/cuenta/?vacation=save" : null;
    await authClient.signIn.social({ provider: "google", callbackURL: saveIntent || (planIntent ? `/cuenta/?plan=${planIntent}` : "/cuenta/") });
  }

  async function signOut() {
    await authClient.signOut();
    setActiveCompanyId("");
    setRuns([]);
    setReminders([]);
    setComparisonSummaries([]);
    setComparisonSummaryCompanyCount(0);
    await refreshBootstrap();
  }

  async function createCompany(event: SyntheticEvent<HTMLFormElement, SubmitEvent>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const name = String(form.get("companyName") || "").trim();
    if (!name) return;
    setBusy(true);
    setMessage("");
    try {
      const result = await authClient.organization.create({ name, slug: `${slugify(name)}-${Date.now().toString(36)}` });
      if (result.error) throw new Error(result.error.message || "No se pudo crear la empresa.");
      if (!result.data?.id) throw new Error("No se recibió la empresa creada.");
      await api(`/api/v1/organizations/${result.data.id}/default-country`, {
        method: "PATCH",
        body: JSON.stringify({ countryCode: newCompanyCountry }),
      });
      setActiveCompanyId(result.data.id);
      setRunPage(1);
      setReminderPage(1);
      setComparisonSummaryPage(1);
      await refreshBootstrap();
      formElement.reset();
      setMessage("Empresa creada.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo crear la empresa.");
    } finally {
      setBusy(false);
    }
  }

  async function updateCompanyDefaultCountry(next: CountryCode) {
    if (!activeCompanyId) return;
    setBusy(true);
    setMessage("");
    try {
      await api(`/api/v1/organizations/${activeCompanyId}/default-country`, {
        method: "PATCH",
        body: JSON.stringify({ countryCode: next }),
      });
      setBootstrap((current) => current ? {
        ...current,
        companies: current.companies?.map((company) => company.organizationId === activeCompanyId ? { ...company, defaultCountry: next } : company),
      } : current);
      setMessage("País predeterminado actualizado.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo actualizar el país predeterminado.");
    } finally {
      setBusy(false);
    }
  }

  function selectActiveCompany(organizationId: string) {
    setRuns([]);
    setRunsHaveMore(false);
    setReminders([]);
    setRemindersHaveMore(false);
    setComparisonSummaries([]);
    setComparisonSummariesHaveMore(false);
    setComparisonSummaryCompanyCount(0);
    setActiveCompanyId(organizationId);
    setRunPage(1);
    setReminderPage(1);
    setComparisonSummaryPage(1);
  }

  async function saveCalculation(event: SyntheticEvent<HTMLFormElement, SubmitEvent>) {
    event.preventDefault();
    if (!activeCompanyId) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setBusy(true);
    setMessage("");
    try {
      const common = {
        organizationId: activeCompanyId,
        employeeRef: String(form.get("employeeRef") || ""),
        countryCode,
        toolCode,
      };
      const payload = toolCode === "vacaciones"
        ? {
            ...common,
            startDate: vacationDraft.startDate,
            calculationDate: countryCode === "ar" ? undefined : vacationDraft.calculationDate,
            vacationYear: countryCode === "ar" ? Number(vacationDraft.vacationYear) : undefined,
            previousEmployerYears: countryCode === "cl" ? Number(vacationDraft.previousEmployerYears || 0) : undefined,
          }
        : {
            ...common,
            startDate: factorDraft.startDate,
            calculationDate: factorDraft.calculationDate,
            manualServiceYearOverride: factorManualAdjustment && factorServiceYearOverride ? Number(factorServiceYearOverride) : undefined,
            salaryType: factorDraft.salaryType,
            dailySalary: factorDraft.dailySalary,
            aguinaldoDays: factorDraft.aguinaldoDays,
            vacationPremiumPct: factorDraft.vacationPremiumPct,
            contractualVacationDays: factorDraft.vacationDays ? Number(factorDraft.vacationDays) : null,
          };
      await api("/api/v1/runs", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      formElement.reset();
      if (toolCode === "factor-imss") {
        sessionStorage.removeItem(FACTOR_DRAFT_STORAGE_KEY);
        setFactorDraft(defaultFactorDraft());
        setFactorServiceYearOverride("");
        setFactorManualAdjustment(false);
        setFactorDraftRestored(false);
        restoredCalculationDraft.current = false;
      } else {
        sessionStorage.removeItem(VACATION_DRAFT_STORAGE_KEY);
        setVacationDraft(defaultVacationDraft(countryCode));
        setVacationDraftRestored(false);
        restoredCalculationDraft.current = false;
      }
      setRunPage(1);
      await Promise.all([refreshRuns(activeCompanyId, 1, runFilters), refreshBootstrap()]);
      setMessage("Cálculo guardado con una nueva ejecución de la regla vigente.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo guardar el cálculo.");
    } finally {
      setBusy(false);
    }
  }

  async function addReminder(event: SyntheticEvent<HTMLFormElement, SubmitEvent>) {
    event.preventDefault();
    if (!activeCompanyId) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setBusy(true);
    setMessage("");
    try {
      await api("/api/v1/reminders", {
        method: "POST",
        body: JSON.stringify({
          organizationId: activeCompanyId,
          employeeRef: String(form.get("reminderRef")),
          dueDate: String(form.get("dueDate")),
          countryCode: String(form.get("reminderCountry")),
        }),
      });
      formElement.reset();
      setReminderPage(1);
      await Promise.all([refreshReminders(activeCompanyId, 1), refreshBootstrap()]);
      setMessage("Seguimiento de fecha guardado.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo guardar el seguimiento de fecha.");
    } finally {
      setBusy(false);
    }
  }

  async function completeReminder(id: string) {
    setBusy(true);
    try {
      await api(`/api/v1/reminders/${id}/complete`, {
        method: "PATCH",
        body: JSON.stringify({ organizationId: activeCompanyId }),
      });
      await Promise.all([refreshReminders(activeCompanyId, reminderPage), refreshBootstrap()]);
    } finally {
      setBusy(false);
    }
  }

  async function deleteRun(id: string) {
    if (!activeCompanyId || !window.confirm("¿Eliminar este cálculo guardado? Esta acción no se puede deshacer.")) return;
    setBusy(true);
    setMessage("");
    try {
      await api(`/api/v1/runs/${id}`, {
        method: "DELETE",
        body: JSON.stringify({ organizationId: activeCompanyId }),
      });
      const nextPage = runs.length === 1 && runPage > 1 ? runPage - 1 : runPage;
      setRunPage(nextPage);
      await Promise.all([refreshRuns(activeCompanyId, nextPage, runFilters), refreshBootstrap()]);
      setMessage("Cálculo eliminado.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo eliminar el cálculo.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteReminder(id: string) {
    if (!activeCompanyId || !window.confirm("¿Eliminar este seguimiento de fecha? Esta acción no se puede deshacer.")) return;
    setBusy(true);
    setMessage("");
    try {
      await api(`/api/v1/reminders/${id}`, {
        method: "DELETE",
        body: JSON.stringify({ organizationId: activeCompanyId }),
      });
      const nextPage = reminders.length === 1 && reminderPage > 1 ? reminderPage - 1 : reminderPage;
      setReminderPage(nextPage);
      await Promise.all([refreshReminders(activeCompanyId, nextPage), refreshBootstrap()]);
      setMessage("Seguimiento de fecha eliminado.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo eliminar el seguimiento de fecha.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteComparisonSummary(id: string) {
    if (!activeCompanyId || !window.confirm("¿Eliminar este resumen de revisión? Esta acción no se puede deshacer.")) return;
    setBusy(true); setMessage("");
    try {
      await api(`/api/v1/comparison-summaries/${id}`, { method: "DELETE", body: JSON.stringify({ organizationId: activeCompanyId }) });
      const nextPage = comparisonSummaries.length === 1 && comparisonSummaryPage > 1 ? comparisonSummaryPage - 1 : comparisonSummaryPage;
      setComparisonSummaryPage(nextPage);
      await Promise.all([refreshComparisonSummaries(activeCompanyId, nextPage), refreshBootstrap()]);
      setMessage("Resumen de revisión eliminado.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "No se pudo eliminar el resumen."); } finally { setBusy(false); }
  }

  async function exportComparisonSummary(summary: ComparisonSummary) {
    try {
      setBusy(true);
      const excelModule = await import("exceljs");
      const workbook = new excelModule.Workbook();
      const overview = workbook.addWorksheet("Resumen");
      overview.addRows([
        ["CuadraNómina · resumen de revisión"], ["Fecha de guardado", summary.createdAt], ["Motor de comparación", summary.configuration.engineVersion || "Versión no registrada"], ["Periodo A", summary.periodA || ""], ["Periodo B", summary.periodB || ""], ["Privacidad", summary.summary.privacyMode || "counts-and-control-totals"], [], ["Registros A", summary.summary.totalRowsA], ["Registros B", summary.summary.totalRowsB], ["Claves incompletas A", summary.summary.incompleteKeysA], ["Claves incompletas B", summary.summary.incompleteKeysB], ["Importes por revisar A", summary.summary.invalidAmountsA], ["Importes por revisar B", summary.summary.invalidAmountsB], [], ["Estado", "Cantidad"], ...Object.entries(summary.summary.counts),
        ...(summary.summary.controlTotals.length ? [[], ["Campo", "Total A", "Total B", "Diferencia", "Valores válidos A/B"], ...summary.summary.controlTotals.map((total) => [`${total.label}${total.currency && total.currency !== "unspecified" ? ` · ${total.currency}` : ""}`, total.totalA, total.totalB, total.difference, `${total.validValuesA ?? "—"}${total.isPartialA ? " parcial" : ""}/${total.validValuesB ?? "—"}${total.isPartialB ? " parcial" : ""}`])] : []),
      ]);
      const configuration = workbook.addWorksheet("Configuración");
      configuration.addRows([["Motor de comparación", summary.configuration.engineVersion || "Versión no registrada"], ["Hoja A", summary.configuration.sheetAName], ["Fila de encabezados A", summary.configuration.headerRowA], ["Hoja B", summary.configuration.sheetBName], ["Fila de encabezados B", summary.configuration.headerRowB], ["Importación solicitada A", summary.configuration.importA ? `${summary.configuration.importA.encoding} / ${summary.configuration.importA.delimiter}` : "automática"], ["Importación efectiva A", importLabel(summary.configuration.effectiveImportA)], ["Importación solicitada B", summary.configuration.importB ? `${summary.configuration.importB.encoding} / ${summary.configuration.importB.delimiter}` : "automática"], ["Importación efectiva B", importLabel(summary.configuration.effectiveImportB)], [], ["Clave", "Archivo A", "Archivo B"], ...summary.configuration.keyMappings.map((mapping) => [mapping.label, mapping.columnA, mapping.columnB]), [], ["Campo", "Archivo A", "Archivo B", "Unidad", "Moneda", "Decimales", "Vacíos", "Tolerancia"], ...summary.configuration.fields.map((field) => [field.label, field.columnA, field.columnB, field.unit, field.currency || "Sin especificar", field.decimals, field.blankPolicy, field.tolerance ? `${field.tolerance.kind}${field.tolerance.value == null ? "" : `: ${field.tolerance.value}`}` : "general"]), [], ["Formato numérico A", summary.configuration.numericFormatA], ["Formato numérico B", summary.configuration.numericFormatB], ["Duplicados", summary.configuration.duplicateHandling], ["Tolerancia general", summary.configuration.tolerance.kind === "exact" ? "exacta" : `${summary.configuration.tolerance.kind}: ${summary.configuration.tolerance.value ?? 0}`]]);
      for (const sheet of workbook.worksheets) { sheet.getRow(1).font = { bold: true }; sheet.columns.forEach((column) => { column.width = 24; }); }
      const buffer = await workbook.xlsx.writeBuffer(); const url = URL.createObjectURL(new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })); const link = document.createElement("a"); link.href = url; link.download = "resumen-revision-cuadranomina.xlsx"; link.click(); URL.revokeObjectURL(url);
    } catch (error) { setMessage(error instanceof Error ? error.message : "No se pudo exportar el resumen."); } finally { setBusy(false); }
  }

  async function upgrade(plan: "profesional" | "despacho") {
    setBusy(true);
    setMessage("");
    try {
      trackEvent("plan_selected", { plan });
      const result = await api<{ checkoutUrl: string }>("/api/v1/billing/checkout", {
        method: "POST",
        body: JSON.stringify({ plan }),
      });
      trackEvent("checkout_started", { plan });
      window.location.assign(result.checkoutUrl);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo abrir el pago.");
      setBusy(false);
    }
  }

  async function deleteProductData() {
    if (!window.confirm("Se eliminarán permanentemente:\n\n- cálculos guardados\n- seguimientos\n- perfiles de comparación\n- resúmenes de revisión\n\nEsta acción no se puede deshacer.\n\n¿Quieres continuar?")) return;
    setBusy(true);
    try {
      await api("/api/v1/my-product-data", { method: "DELETE", body: "{}" });
      setRunPage(1);
      setReminderPage(1);
      setComparisonSummaries([]);
      setComparisonSummaryPage(1);
      setComparisonSummaryCompanyCount(0);
      setComparisonSummariesHaveMore(false);
      await Promise.all([refreshRuns(activeCompanyId, 1, runFilters), refreshReminders(activeCompanyId, 1), refreshComparisonSummaries(activeCompanyId, 1), refreshBootstrap()]);
      setMessage("Tus cálculos, seguimientos, perfiles y resúmenes de revisión fueron eliminados.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteAccount() {
    if (!window.confirm("¿Eliminar definitivamente tu cuenta? Debes cancelar antes cualquier suscripción activa. Esta acción no se puede deshacer.")) return;
    setBusy(true);
    try {
      const result = await authClient.deleteUser({ callbackURL: "/" });
      if (result.error) throw new Error(result.error.message || "No se pudo eliminar la cuenta.");
      window.location.assign("/");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo eliminar la cuenta.");
      setBusy(false);
    }
  }

  if (!bootstrap) {
    return <div className="account-state" role="status">Cargando cuenta…</div>;
  }

  if (!bootstrap.session) {
    return (
      <section className="account-login" aria-labelledby="account-login-title">
        <p className="eyebrow">Cuenta</p>
        <h2 id="account-login-title">Historial y seguimiento de fechas sin subir tu Excel</h2>
        <p>El acceso usa Google. Solo se guardan los cálculos que elijas registrar expresamente; el validador Excel sigue funcionando de forma local.</p>
        <button className="button" type="button" disabled={!bootstrap.authAvailable} onClick={signIn}>
          Continuar con Google
        </button>
        {!bootstrap.authAvailable && <p className="notice">El acceso se habilitará al configurar las credenciales de producción.</p>}
        {message && <p className="error" role="alert">{message}</p>}
      </section>
    );
  }

  const plan = bootstrap.plan || "gratis";
  const limits = bootstrap.limits || PLAN_LIMITS[plan];
  const companyCount = bootstrap.companies?.length || 0;
  const companyLimitReached = companyCount >= limits.companyLimit;
  const retainedPaidData = plan === "gratis" && (
    companyCount > limits.companyLimit
    || (bootstrap.usage?.savedRuns || 0) > 0
    || (bootstrap.usage?.reminders || 0) > 0
    || (bootstrap.usage?.comparisonProfiles || 0) > 0
    || (bootstrap.usage?.comparisonSummaries || 0) > 0
  );

  return (
    <div className="account-app">
      <div className="account-toolbar">
        <div>
          <p className="eyebrow">Área privada</p>
          <h2>{bootstrap.session.user.name}</h2>
          <p>{bootstrap.session.user.email} · Plan {limits.label}</p>
          {bootstrap.subscription && <p>{subscriptionLabel(bootstrap.subscription.status)}{bootstrap.subscription.currentPeriodEnd && ` · ${bootstrap.subscription.status === "canceling" ? "Acceso hasta" : "Próxima renovación"}: ${displayDate(bootstrap.subscription.currentPeriodEnd)}`}</p>}
          {bootstrap.subscription?.status === "past_due" && <p><strong>Pago pendiente.</strong> {bootstrap.subscription.paidAccess ? `Conservas el acceso de pago hasta ${displayDate(bootstrap.subscription.gracePeriodEnd || "")} (7 días de gracia).` : "El período de gracia terminó. Se aplican los límites de Gratis; tus datos guardados se conservan."} Actualiza tu método de pago desde el <a href={BILLING_PORTAL_URL} target="_blank" rel="noopener noreferrer">portal de facturación</a> para recuperar la suscripción.</p>}
          {retainedPaidData && <p className="account-lock">Tu información existente sigue disponible en modo de consulta. Puedes verla, filtrarla, exportarla o eliminarla; actualiza tu plan para crear nuevos registros, seguimientos o empresas.</p>}
        </div>
        <button className="button secondary small" type="button" onClick={signOut}>Cerrar sesión</button>
      </div>

      {message && <div className="notice info" role="status"><p>{message}</p>{billingRefreshAvailable && <button className="button secondary small" type="button" onClick={() => window.location.reload()}>Actualizar estado</button>}</div>}

      <section className="account-card">
        <div className="account-card-head">
          <div><h3>Empresas</h3><p>{companyCount > limits.companyLimit ? `${companyCount} existentes · límite de Gratis: ${limits.companyLimit}` : `${companyCount} de ${limits.companyLimit}`}</p></div>
          <form className="inline-form" onSubmit={createCompany}>
            <label className="sr-only" htmlFor="company-name">Nombre de la empresa</label>
            <input id="company-name" name="companyName" maxLength={80} placeholder="Nueva empresa" disabled={busy || companyLimitReached} required />
            <label className="sr-only" htmlFor="company-country">País predeterminado</label>
            <select id="company-country" value={newCompanyCountry} disabled={busy || companyLimitReached} onChange={(event) => setNewCompanyCountry(event.target.value as CountryCode)}>{COUNTRY_OPTIONS.map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select>
            <button className="button small" disabled={busy || companyLimitReached} type="submit">Agregar</button>
          </form>
        </div>
        {companyLimitReached && <p className="account-lock">{retainedPaidData ? "Las empresas existentes se conservan; actualiza tu plan para añadir otra." : "Has alcanzado el límite de empresas de tu plan."}</p>}
        {(bootstrap.companies?.length || 0) > 0 ? (
          <>
            <label className="field account-company-select">
              <span>Empresa activa</span>
              <select value={activeCompanyId} disabled={busy} onChange={(event) => selectActiveCompany(event.target.value)}>
                {bootstrap.companies?.map((company) => <option key={company.organizationId} value={company.organizationId}>{company.name}</option>)}
              </select>
            </label>
            {activeCompany?.role === "owner" && <label className="field account-company-select"><span>País predeterminado</span><select value={activeCompany.defaultCountry} disabled={busy} onChange={(event) => void updateCompanyDefaultCountry(event.target.value as CountryCode)}>{COUNTRY_OPTIONS.map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select><small>Se aplica al abrir los cálculos y seguimientos de fechas de esta empresa; cada registro puede usar otro país.</small></label>}
          </>
        ) : <p>Crea una empresa para organizar tus revisiones.</p>}
      </section>

      {activeCompany && (
        <div className="account-columns">
          <section className="account-card">
            <h3>Guardar cálculo</h3>
            <p>Elige el país y la herramienta. Los datos se vuelven a calcular en el servidor con la versión de regla correspondiente.</p>
            <form className="form-grid" onSubmit={saveCalculation}>
              <label className="field"><span>País</span><select value={countryCode} onChange={(event) => { const next = event.target.value as CountryCode; setCountryCode(next); setReminderCountry(next); setVacationDraft((current) => ({ ...current, countryCode: next })); if (next !== "mx") setToolCode("vacaciones"); }}>{COUNTRY_OPTIONS.map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select></label>
              <label className="field"><span>Herramienta</span><select value={toolCode} onChange={(event) => setToolCode(event.target.value as "factor-imss" | "vacaciones")}><option value="vacaciones">Vacaciones</option>{countryCode === "mx" && <option value="factor-imss">Factor de Integración IMSS</option>}</select></label>
              <label className="field"><span>Referencia anónima</span><input name="employeeRef" maxLength={80} placeholder="EMP-001" /></label>
              {toolCode === "vacaciones" ? <>
                <label className="field"><span>Fecha de ingreso</span><input name="startDate" type="date" value={vacationDraft.startDate} onChange={(event) => setVacationDraft((current) => ({ ...current, startDate: event.target.value }))} required /></label>
                {countryCode === "ar"
                  ? <label className="field"><span>Año de vacaciones</span><input name="vacationYear" type="number" min="1900" max="2200" value={vacationDraft.vacationYear} onChange={(event) => setVacationDraft((current) => ({ ...current, vacationYear: event.target.value }))} required /><small>La antigüedad se calcula al 31 de diciembre de ese año.</small></label>
                  : <label className="field"><span>Fecha de consulta</span><input name="calculationDate" type="date" value={vacationDraft.calculationDate} onChange={(event) => setVacationDraft((current) => ({ ...current, calculationDate: event.target.value }))} required /></label>}
                {countryCode === "cl" && <label className="field"><span>Años anteriores reconocidos</span><input name="previousEmployerYears" type="number" min="0" max="10" value={vacationDraft.previousEmployerYears} onChange={(event) => setVacationDraft((current) => ({ ...current, previousEmployerYears: event.target.value }))} required /><small>Hasta 10 años acreditados con empleadores anteriores.</small></label>}
                {countryCode === "pe" && <p className="notice info">La referencia de 30 días no verifica jornada, récord vacacional ni regímenes especiales.</p>}
                {vacationDraftRestored && <p className="notice info">Recuperamos tu cálculo local. Revisa los datos y pulsa Guardar cálculo para enviarlo; no se guarda automáticamente.</p>}
              </> : <>
                <label className="field"><span>Fecha de ingreso</span><input name="factorStartDate" type="date" value={factorDraft.startDate} onChange={(event) => setFactorDraft((current) => ({ ...current, startDate: event.target.value }))} required /></label>
                <label className="field"><span>Fecha de cálculo</span><input name="factorCalculationDate" type="date" value={factorDraft.calculationDate} onChange={(event) => setFactorDraft((current) => ({ ...current, calculationDate: event.target.value }))} required /></label>
                <div className="field"><span>Año inferido</span><strong>{inferredFactorServiceYear ?? "—"}</strong><label><input type="checkbox" checked={factorManualAdjustment} onChange={(event) => { setFactorManualAdjustment(event.target.checked); if (!event.target.checked) setFactorServiceYearOverride(""); }} /> Ajustar manualmente</label>{factorManualAdjustment && <><label><span>Año aplicable</span><input type="number" value={factorServiceYearOverride || inferredFactorServiceYear || ""} min="1" max="100" onChange={(event) => setFactorServiceYearOverride(event.target.value)} required /></label><small>Indica un año distinto solo para una antigüedad reconocida o una corrección administrativa.</small></>}</div>
                <label className="field"><span>Tipo de salario</span><select name="salaryType" value={factorDraft.salaryType} onChange={(event) => setFactorDraft((current) => ({ ...current, salaryType: event.target.value as FactorDraft["salaryType"] }))}><option value="fijo">Fijo</option><option value="variable">Variable</option><option value="mixto">Mixto</option></select></label>
                <label className="field"><span>Salario diario</span><input name="dailySalary" inputMode="decimal" value={factorDraft.dailySalary} onChange={(event) => setFactorDraft((current) => ({ ...current, dailySalary: event.target.value }))} required /></label>
                <label className="field"><span>Aguinaldo</span><input name="aguinaldoDays" inputMode="decimal" value={factorDraft.aguinaldoDays} onChange={(event) => setFactorDraft((current) => ({ ...current, aguinaldoDays: event.target.value }))} required /></label>
                <label className="field"><span>Prima vacacional (%)</span><input name="vacationPremiumPct" inputMode="decimal" value={factorDraft.vacationPremiumPct} onChange={(event) => setFactorDraft((current) => ({ ...current, vacationPremiumPct: event.target.value }))} required /></label>
                <label className="field"><span>Vacaciones contractuales</span><input name="vacationDays" type="number" min="0" max="365" value={factorDraft.vacationDays} placeholder="Usar mínimo" onChange={(event) => setFactorDraft((current) => ({ ...current, vacationDays: event.target.value }))} /></label>
                {factorDraftRestored && <p className="notice info">Recuperamos tu cálculo local. Revisa los datos y pulsa Guardar cálculo para enviarlo; no se guarda automáticamente.</p>}
              </>}
              <button className="button" disabled={busy || limits.savedRunLimit === 0} type="submit">Guardar cálculo</button>
            </form>
            {limits.savedRunLimit === 0 && <p className="account-lock">{retainedPaidData ? "Tu historial existente sigue disponible para consulta, exportación y eliminación. Profesional o Despacho permite guardar nuevos cálculos." : "El historial en la nube requiere Profesional o Despacho."}</p>}
          </section>

          <section className="account-card">
            <h3>Seguimiento de fecha de aniversario</h3>
            <p>{retainedPaidData ? `${bootstrap.usage?.reminders || 0} pendientes conservados` : `${bootstrap.usage?.reminders || 0} de ${limits.reminderLimit} pendientes`}</p>
            <p>Guarda una fecha y consúltala desde esta cuenta. No se envían correos ni notificaciones automáticas.</p>
            <form className="form-grid" onSubmit={addReminder}>
              <label className="field"><span>País</span><select name="reminderCountry" value={reminderCountry} onChange={(event) => setReminderCountry(event.target.value as CountryCode)}>{COUNTRY_OPTIONS.map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select></label>
              <label className="field"><span>Referencia</span><input name="reminderRef" maxLength={80} placeholder="EMP-001" required /></label>
              <label className="field"><span>Fecha</span><input name="dueDate" type="date" required /></label>
              <button className="button" disabled={busy || limits.reminderLimit === 0} type="submit">Guardar seguimiento</button>
            </form>
            {limits.reminderLimit === 0 && <p className="account-lock">{retainedPaidData ? "Puedes consultar, completar o eliminar los seguimientos existentes. Un plan de pago permite crear nuevos." : "Los seguimientos de fechas requieren un plan de pago."}</p>}
            <div className="account-list">
              {reminders.map((reminder) => (
                <div className="account-list-row" key={reminder.id}>
                  <div><strong>{reminder.employeeRef}</strong><span>{reminder.countryCode.toUpperCase()} · {reminder.dueDate} · {reminder.status === "pending" ? "Pendiente" : reminder.status === "completed" ? "Completado" : "Estado desconocido"}</span></div>
                  <div className="account-list-actions">
                    {reminder.status === "pending" && <button type="button" disabled={busy} onClick={() => completeReminder(reminder.id)}>Completar</button>}
                    <button type="button" disabled={busy} onClick={() => deleteReminder(reminder.id)}>Eliminar</button>
                  </div>
                </div>
              ))}
              {reminders.length === 0 && <p>No hay seguimientos de fechas.</p>}
            </div>
            <div className="button-row">
              <button type="button" className="button secondary small" disabled={busy || reminderPage === 1} onClick={() => setReminderPage((page) => page - 1)}>Anterior</button>
              <span>Página {reminderPage}</span>
              <button type="button" className="button secondary small" disabled={busy || !remindersHaveMore} onClick={() => setReminderPage((page) => page + 1)}>Siguiente</button>
            </div>
          </section>
        </div>
      )}

      <section className="account-card">
        <div className="account-card-head">
          <div><h3>Historial</h3><p>{retainedPaidData ? `${bootstrap.usage?.savedRuns || 0} cálculos conservados` : `${bootstrap.usage?.savedRuns || 0} de ${limits.savedRunLimit} guardados`}</p></div>
          {activeCompanyId && <div className="button-row">
            {hasRunFilters && <a className="button secondary small" href={exportUrl(true)}>Exportar resultados filtrados</a>}
            <a className="button secondary small" href={exportUrl(false)}>Exportar todo el historial</a>
          </div>}
        </div>
        <div className="form-grid history-filters">
          <label className="field"><span>Buscar referencia</span><input value={runSearchInput} maxLength={80} placeholder="EMP-001" onChange={(event) => setRunSearchInput(event.target.value)} /></label>
          <label className="field"><span>País</span><select value={runCountry} onChange={(event) => { setRunCountry(event.target.value as RunFilterCountry); setRunPage(1); }}><option value="">Todos</option>{COUNTRY_OPTIONS.map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select></label>
          <label className="field"><span>Herramienta</span><select value={runTool} onChange={(event) => { setRunTool(event.target.value as RunFilterTool); setRunPage(1); }}><option value="">Todas</option><option value="vacaciones">Vacaciones</option><option value="factor-imss">Factor de Integración IMSS</option></select></label>
          <label className="field"><span>Desde</span><input value={runFrom} type="date" onChange={(event) => { setRunFrom(event.target.value); setRunPage(1); }} /></label>
          <label className="field"><span>Hasta</span><input value={runTo} type="date" onChange={(event) => { setRunTo(event.target.value); setRunPage(1); }} /></label>
          <div className="button-row"><button className="button secondary small" type="button" onClick={() => { setRunSearchInput(""); setRunSearch(""); setRunCountry(""); setRunTool(""); setRunFrom(""); setRunTo(""); setRunPage(1); }}>Limpiar filtros</button></div>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Referencia</th><th>País</th><th>Herramienta</th><th>Antigüedad</th><th>Resultado</th><th>Regla</th><th>Fecha</th><th>Acciones</th></tr></thead>
            <tbody>
              {runs.map((run) => <tr key={run.id}><td>{run.employeeRef || "—"}</td><td>{run.countryCode.toUpperCase()}</td><td>{run.toolCode === "factor-imss" ? "Factor IMSS" : "Vacaciones"}</td><td>{run.serviceYear ?? "—"}</td><td>{run.resultSummary}</td><td>{run.ruleSetId}</td><td>{displayDate(run.calculatedAt)}</td><td>{run.toolCode === "factor-imss" ? <details><summary>Ver detalle</summary><dl><div><dt>Fecha de ingreso</dt><dd>{run.startDate || "No disponible"}</dd></div><div><dt>Fecha de cálculo</dt><dd>{run.calculationDate || "No disponible"}</dd></div><div><dt>Año inferido</dt><dd>{run.inferredServiceYear ?? "No disponible"}</dd></div><div><dt>Ajuste manual</dt><dd>{run.manualServiceYearOverride ?? "No"}</dd></div><div><dt>Año usado</dt><dd>{run.serviceYear ?? "—"}</dd></div></dl></details> : <details><summary>Ver detalle</summary><dl><div><dt>Fecha de ingreso</dt><dd>{run.startDate || "No disponible"}</dd></div><div><dt>Fecha de referencia</dt><dd>{run.referenceDateUsed || run.calculationDate || "No disponible"}</dd></div>{run.vacationYear != null && <div><dt>Año de vacaciones</dt><dd>{run.vacationYear}</dd></div>}{run.previousEmployerYears != null && <div><dt>Años anteriores reconocidos</dt><dd>{run.previousEmployerYears}</dd></div>}<div><dt>Antigüedad calculada</dt><dd>{run.serviceYear ?? "—"}</dd></div></dl></details>}<button type="button" disabled={busy} onClick={() => deleteRun(run.id)}>Eliminar</button></td></tr>)}
              {runs.length === 0 && <tr><td colSpan={8}>No hay cálculos guardados para esta empresa.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="button-row">
          <button type="button" className="button secondary small" disabled={busy || runPage === 1} onClick={() => setRunPage((page) => page - 1)}>Anterior</button>
          <span>Página {runPage}</span>
          <button type="button" className="button secondary small" disabled={busy || !runsHaveMore} onClick={() => setRunPage((page) => page + 1)}>Siguiente</button>
        </div>
      </section>

      <section className="account-card">
        <div className="account-card-head"><div><h3>Revisiones de nómina</h3><p>{comparisonSummaryCompanyCount} resúmenes en esta empresa · {bootstrap.usage?.comparisonSummaries || 0} de {bootstrap.limits?.comparisonSummaryLimit || 0} usados en tu cuenta</p></div><a className="button secondary small" href="/validar-nomina-excel/">Abrir comparador</a></div>
        <p>Los resúmenes conservan conteos, configuración y totales por campo; no contienen archivos ni referencias de personas.</p>
        <div className="account-list">
          {comparisonSummaries.map((summary) => <div className="account-list-row" key={summary.id}><div><strong>{summary.title}</strong><span>{summary.periodA || "Archivo A"} → {summary.periodB || "Archivo B"} · {summary.summary.counts.CAMBIO || 0} cambios · {displayDate(summary.createdAt)}</span><details><summary>Ver detalle</summary><dl><div><dt>Registros A / B</dt><dd>{summary.summary.totalRowsA} / {summary.summary.totalRowsB}</dd></div><div><dt>Claves completas A / B</dt><dd>{summary.summary.completeKeysA} / {summary.summary.completeKeysB}</dd></div><div><dt>Claves incompletas A / B</dt><dd>{summary.summary.incompleteKeysA} / {summary.summary.incompleteKeysB}</dd></div><div><dt>Claves duplicadas A / B</dt><dd>{summary.summary.duplicateKeysA} / {summary.summary.duplicateKeysB}</dd></div><div><dt>Importes por revisar A / B</dt><dd>{summary.summary.invalidAmountsA} / {summary.summary.invalidAmountsB}</dd></div><div><dt>Motor de comparación</dt><dd>{summary.configuration.engineVersion || "Versión no registrada"}</dd></div><div><dt>Hojas</dt><dd>{summary.configuration.sheetAName} (fila {summary.configuration.headerRowA}) → {summary.configuration.sheetBName} (fila {summary.configuration.headerRowB})</dd></div><div><dt>Importación CSV A / B</dt><dd>{summary.configuration.importA ? `${summary.configuration.importA.encoding} / ${summary.configuration.importA.delimiter}` : "automática"} · {summary.configuration.importB ? `${summary.configuration.importB.encoding} / ${summary.configuration.importB.delimiter}` : "automática"}</dd></div><div><dt>Formato numérico A / B</dt><dd>{summary.configuration.numericFormatA} / {summary.configuration.numericFormatB}</dd></div><div><dt>Duplicados</dt><dd>{summary.configuration.duplicateHandling}</dd></div><div><dt>Tolerancia general</dt><dd>{summary.configuration.tolerance.kind === "exact" ? "exacta" : `${summary.configuration.tolerance.kind}: ${summary.configuration.tolerance.value ?? 0}`}</dd></div></dl><div className="table-wrap"><table><thead><tr><th>Clave</th><th>Archivo A</th><th>Archivo B</th></tr></thead><tbody>{summary.configuration.keyMappings.map((mapping) => <tr key={mapping.label}><td>{mapping.label}</td><td>{mapping.columnA}</td><td>{mapping.columnB}</td></tr>)}</tbody></table></div><div className="table-wrap"><table><thead><tr><th>Campo</th><th>Archivo A</th><th>Archivo B</th><th>Unidad</th><th>Moneda</th><th>Decimales</th><th>Vacíos</th><th>Tolerancia</th></tr></thead><tbody>{summary.configuration.fields.map((field) => <tr key={field.label}><td>{field.label}</td><td>{field.columnA}</td><td>{field.columnB}</td><td>{field.unit}</td><td>{field.currency || "Sin especificar"}</td><td>{field.decimals}</td><td>{field.blankPolicy}</td><td>{field.tolerance ? `${field.tolerance.kind}${field.tolerance.value == null ? "" : `: ${field.tolerance.value}`}` : "general"}</td></tr>)}</tbody></table></div><div className="table-wrap"><table><thead><tr><th>Campo</th><th>Total A</th><th>Total B</th><th>Diferencia</th><th>Valores válidos A / B</th></tr></thead><tbody>{summary.summary.controlTotals.map((total) => <tr key={total.label}><td>{total.label}{total.currency && total.currency !== "unspecified" ? ` · ${total.currency}` : ""}</td><td>{total.totalA}</td><td>{total.totalB}</td><td>{total.difference}</td><td>{total.validValuesA ?? "—"}{total.isPartialA ? " parcial" : ""} / {total.validValuesB ?? "—"}{total.isPartialB ? " parcial" : ""}</td></tr>)}</tbody></table></div></details></div><div className="account-list-actions"><button type="button" disabled={busy} onClick={() => exportComparisonSummary(summary)}>Exportar resumen XLSX</button><button type="button" disabled={busy} onClick={() => deleteComparisonSummary(summary.id)}>Eliminar</button></div></div>)}
          {comparisonSummaries.some((summary) => summary.configuration.effectiveImportA || summary.configuration.effectiveImportB) && <div className="notice info"><p><strong>Trazabilidad de importación.</strong> {comparisonSummaries.map((summary) => <span key={summary.id}><br />{summary.title}: A {importLabel(summary.configuration.effectiveImportA)} · B {importLabel(summary.configuration.effectiveImportB)}</span>)}</p></div>}
          {comparisonSummaries.length === 0 && <p>No hay resúmenes de comparación para esta empresa.</p>}
        </div>
        <div className="button-row">
          <button type="button" className="button secondary small" disabled={busy || comparisonSummaryPage === 1} onClick={() => setComparisonSummaryPage((page) => page - 1)}>Anterior</button>
          <span>Página {comparisonSummaryPage}</span>
          <button type="button" className="button secondary small" disabled={busy || !comparisonSummariesHaveMore} onClick={() => setComparisonSummaryPage((page) => page + 1)}>Siguiente</button>
        </div>
      </section>

      <section className="account-card" id="planes">
        <h3>Planes y precios</h3>
        <p>La comparación universal es gratuita. Los planes de pago añaden perfiles reutilizables, resúmenes de revisión, historial y seguimientos de fechas en la cuenta.</p>
        <div className="plan-grid">
          {(["profesional", "despacho"] as const).map((code) => {
            const option = PLAN_LIMITS[code];
            const value = code === "profesional"
              ? "10 perfiles reutilizables, resúmenes de revisión, historial, empresas, seguimientos de fechas y exportación por empresa."
              : "100 perfiles y límites altos para gestionar varias empresas o clientes, con resúmenes, historial, seguimientos y exportación por empresa.";
            const isCurrentPlan = plan === code;
            const hasPaidPlan = Boolean(bootstrap.subscription) || plan !== "gratis";
            return <article className={planIntent === code ? "selected-plan" : undefined} key={code}><strong>{option.label}</strong><span>{option.monthlyPriceUsd} USD al mes</span><p>{option.companyLimit} empresas · {option.savedRunLimit} cálculos · {option.reminderLimit} seguimientos · {option.comparisonProfileLimit} perfiles</p><p>{value}</p><p>Precio base mensual; los impuestos y el total definitivo se muestran antes de pagar.</p>{isCurrentPlan ? <button className="button small" type="button" disabled>Plan actual</button> : hasPaidPlan ? <a className="button secondary small" href={BILLING_PORTAL_URL} target="_blank" rel="noopener noreferrer">Administrar suscripción</a> : <button className="button small" type="button" disabled={!bootstrap.billingAvailable || busy} onClick={() => upgrade(code)}>Elegir plan</button>}</article>;
          })}
        </div>
        {!bootstrap.billingAvailable && <p className="account-lock">El pago se habilitará al verificar que los productos de Waffo Pancake coincidan con estos precios.</p>}
        {bootstrap.billingAvailable && plan !== "gratis" && <p>Los cambios de plan y la cancelación se gestionan desde el portal de facturación.</p>}
      </section>

      <section className="account-card danger-zone">
        <h3>Privacidad y control</h3>
        <p>Puedes eliminar los datos del producto creados por tu cuenta: cálculos guardados, seguimientos, perfiles de comparación y resúmenes de revisión.</p>
        <button type="button" disabled={busy} onClick={deleteProductData}>Eliminar mis datos del producto</button>
        <p>Para cerrar toda la cuenta, primero cancela cualquier suscripción activa.</p>
        <button type="button" disabled={busy} onClick={deleteAccount}>Eliminar mi cuenta</button>
      </section>
    </div>
  );
}
