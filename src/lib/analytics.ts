import releaseConfig from "../config/release.json";

export type AnalyticsEventName =
  | "calculator_started"
  | "calculator_completed"
  | "excel_template_downloaded"
  | "excel_validation_started"
  | "excel_validation_completed"
  | "export_clicked"
  | "signup_clicked"
  | "signup_completed"
  | "plan_selected"
  | "checkout_started"
  | "payroll_compare_started"
  | "payroll_compare_completed"
  | "payroll_report_exported"
  | "comparison_profile_saved"
  | "comparison_profile_updated"
  | "comparison_summary_saved"
  | "subscription_activated"
  | "subscription_canceled"
  | "source_link_clicked"
  | "web_vital";

type SafeAnalyticsProperties = Partial<{
  format: "csv" | "xlsx";
  file_format: "csv" | "xlsx";
  row_count_bucket: "1-100" | "101-500" | "501-2000" | "2001-10000" | "10001+";
  field_count_bucket: "1" | "2-5" | "6-10" | "11+";
  privacy_mode: "counts-only" | "counts-and-control-totals";
  result_bucket: "calculated" | "requires_review" | "all_match" | "has_differences" | "has_errors";
  metric: "CLS" | "INP" | "LCP";
  metric_value: number;
  rating: "good" | "needs-improvement" | "poor";
  country: "mx" | "es" | "co" | "ar" | "pe" | "cl";
  tool: "factor-imss" | "vacaciones" | "excel-validator" | "payroll-compare";
  plan: "profesional" | "despacho";
}>;

declare global {
  interface Window {
    zaraz?: {
      track: (eventName: string, properties?: Record<string, string | number>) => Promise<unknown> | unknown;
    };
  }
}

const enabled = releaseConfig.analytics.enabled && releaseConfig.analytics.reviewed && releaseConfig.analytics.provider === "cloudflare-zaraz";
const allowedValues: Record<string, readonly string[]> = {
  format: ["csv", "xlsx"], file_format: ["csv", "xlsx"],
  row_count_bucket: ["1-100", "101-500", "501-2000", "2001-10000", "10001+"],
  field_count_bucket: ["1", "2-5", "6-10", "11+"],
  privacy_mode: ["counts-only", "counts-and-control-totals"],
  result_bucket: ["calculated", "requires_review", "all_match", "has_differences", "has_errors"],
  metric: ["CLS", "INP", "LCP"], rating: ["good", "needs-improvement", "poor"],
  country: ["mx", "es", "co", "ar", "pe", "cl"],
  tool: ["factor-imss", "vacaciones", "excel-validator", "payroll-compare"],
  plan: ["profesional", "despacho"],
};
const allowedEvents = new Set([
  "calculator_started", "calculator_completed", "excel_template_downloaded",
  "excel_validation_started", "excel_validation_completed", "export_clicked",
  "signup_clicked", "signup_completed", "plan_selected", "checkout_started",
  "payroll_compare_started", "payroll_compare_completed", "payroll_report_exported",
  "comparison_profile_saved", "comparison_profile_updated", "comparison_summary_saved",
  "subscription_activated", "subscription_canceled", "source_link_clicked", "web_vital",
]);

export function trackEvent(name: AnalyticsEventName, properties: SafeAnalyticsProperties = {}): void {
  if (!enabled || !allowedEvents.has(name) || typeof window === "undefined" || !window.zaraz?.track) return;

  const safeProperties = Object.fromEntries(
    Object.entries(properties).filter(([key, value]) => {
      if (key === "metric_value") return name === "web_vital" && typeof value === "number" && Number.isFinite(value) && value >= 0;
      return typeof value === "string" && allowedValues[key]?.includes(value);
    }),
  );

  try {
    const pending = window.zaraz.track(name, safeProperties);
    if (pending instanceof Promise) pending.catch(() => undefined);
  } catch {
    // La analítica nunca debe interrumpir una herramienta ni una navegación.
  }
}

export function initAnalytics(): void {
  if (!enabled || typeof window === "undefined") return;

  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const link = target.closest<HTMLAnchorElement>("a[href]");
    if (!link) return;
    if (link.pathname === "/downloads/plantilla-factor-integracion.xlsx") {
      trackEvent("excel_template_downloaded");
    } else if (link.rel.split(/\s+/).includes("external")) {
      trackEvent("source_link_clicked");
    }
  });

  window.setTimeout(() => {
    void import("web-vitals").then(({ onCLS, onINP, onLCP }) => {
      const report = ({ name, rating, value }: { name: "CLS" | "INP" | "LCP"; rating: "good" | "needs-improvement" | "poor"; value: number }) => {
        trackEvent("web_vital", {
          metric: name,
          metric_value: name === "CLS" ? Math.round(value * 1000) : Math.round(value),
          rating,
        });
      };
      onCLS(report);
      onINP(report);
      onLCP(report);
    }).catch(() => undefined);
  }, 0);
}
