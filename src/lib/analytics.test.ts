import { afterEach, describe, expect, it, vi } from "vitest";

async function loadAnalytics(enabled: boolean, reviewed: boolean) {
  vi.resetModules();
  vi.doMock("../config/release.json", () => ({ default: { analytics: { enabled, reviewed, provider: "cloudflare-zaraz" } } }));
  const track = vi.fn();
  vi.stubGlobal("window", { zaraz: { track } });
  return { ...(await import("./analytics")), track };
}

afterEach(() => { vi.unstubAllGlobals(); vi.doUnmock("../config/release.json"); vi.resetModules(); });

describe("analytics privacy boundary", () => {
  it.each([[false, false], [false, true], [true, false]])("does not send when disabled or unreviewed (%s, %s)", async (enabled, reviewed) => {
    const { trackEvent, initAnalytics, track } = await loadAnalytics(enabled, reviewed);
    trackEvent("payroll_compare_started", { file_format: "csv" });
    initAnalytics();
    expect(track).not.toHaveBeenCalled();
  });
  it("filters unknown properties AND free text inside allowed keys", async () => {
    const { trackEvent, track } = await loadAnalytics(true, true);
    trackEvent("payroll_compare_completed", { country: "mx", tool: "payroll-compare", plan: "email@example.com", salary: 1234, filename: "payroll.csv", metric_id: "employee-1", row_count_bucket: "101-500" } as never);
    expect(track).toHaveBeenCalledWith("payroll_compare_completed", { country: "mx", tool: "payroll-compare", row_count_bucket: "101-500" });
  });
  it("rejects arbitrary event names and nonfinite metrics", async () => {
    const { trackEvent, track } = await loadAnalytics(true, true);
    trackEvent("private@example.com" as never);
    expect(track).not.toHaveBeenCalled();
    trackEvent("web_vital", { metric: "LCP", metric_value: NaN, rating: "good" });
    expect(track).toHaveBeenCalledWith("web_vital", { metric: "LCP", rating: "good" });
  });
});
