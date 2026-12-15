// Shared V3 rule selection: date-only, scoped, fail closed. No V1 approval inheritance.
export function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(value + "T00:00:00Z");
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}
const nonempty = value => typeof value === "string" && value.trim().length > 0;
const https = value => { try { return new URL(value).protocol === "https:"; } catch { return false; } };
export function approvedRule(rule) {
  return rule?.status === "approved" &&
    nonempty(rule.version) && !/draft/i.test(rule.version) &&
    validDate(rule.effectiveFrom) && validDate(rule.effectiveTo) &&
    rule.effectiveFrom <= rule.effectiveTo &&
    Array.isArray(rule.sources) && rule.sources.length > 0 &&
    rule.sources.every(s => https(s.url) && nonempty(s.article)) &&
    validDate(rule.reviewedOn) && nonempty(rule.reviewEvidence) &&
    nonempty(rule.testEvidence) && rule.goldenCasesPassed === true &&
    rule.automatedTestsPassed === true;
}
export function selectRule(manifest, { toolId, country, branch, date }) {
  if (!validDate(date)) return { status: "invalid_input" };
  const matches = manifest.tools.filter(t => t.id === toolId && t.country === country);
  if (matches.length !== 1) return { status: "rule_unavailable" };
  const tool = matches[0];
  if (!tool.enabled || !tool.requiredBranches.includes(branch)) return { status: "rule_unavailable" };
  const candidates = tool.rules.filter(r => r.branch === branch && validDate(r.effectiveFrom) &&
    validDate(r.effectiveTo) && r.effectiveFrom <= date && date <= r.effectiveTo);
  if (candidates.length !== 1 || !approvedRule(candidates[0])) return { status: "rule_unavailable" };
  return { status: "approved", rule: candidates[0] };
}
export function auditRegistry(manifest, date) {
  const failures = [];
  if (!validDate(date) || manifest?.schemaVersion !== 1 || !Array.isArray(manifest.tools)) return ["Registro V3 inválido."];
  const ids = new Set(), routes = new Set();
  for (const t of manifest.tools) {
    const route = t.country + "/" + t.slug;
    if (!/^(MX0[1-5]|CO0[1-7])$/.test(t.id) || t.id.slice(0,2).toLowerCase() !== t.country ||
        !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(t.slug) || ids.has(t.id) || routes.has(route) ||
        typeof t.enabled !== "boolean" || !Array.isArray(t.requiredBranches) || t.requiredBranches.length === 0 ||
        new Set(t.requiredBranches).size !== t.requiredBranches.length || !t.requiredBranches.every(nonempty) ||
        !Array.isArray(t.rules)) { failures.push("Entrada V3 inválida o duplicada: " + t.id); continue; }
    ids.add(t.id); routes.add(route);
    const versions = new Set();
    for (const r of t.rules) {
      if (!t.requiredBranches.includes(r.branch) || !nonempty(r.version) || versions.has(r.version) ||
          !["draft","approved","expired"].includes(r.status) || !validDate(r.effectiveFrom) ||
          !validDate(r.effectiveTo) || r.effectiveFrom > r.effectiveTo ||
          (r.status === "approved" && !approvedRule(r))) failures.push(t.id + ": regla inválida " + r.version);
      versions.add(r.version);
    }
    for (const branch of t.requiredBranches) {
      const sorted = t.rules.filter(r => r.branch === branch).sort((a,b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
      for (let i=1;i<sorted.length;i++) if (sorted[i].effectiveFrom <= sorted[i-1].effectiveTo)
        failures.push(t.id + ": intervalos superpuestos " + branch);
      if (t.enabled && selectRule(manifest,{toolId:t.id,country:t.country,branch,date}).status !== "approved")
        failures.push(t.id + ": falta aprobación vigente " + branch);
    }
  }
  if (ids.size !== 12) failures.push("Deben registrarse las doce herramientas V3.");
  return failures;
}
