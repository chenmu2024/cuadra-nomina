// Run after the Cloudflare production deployment: node scripts/verify-live-seo.mjs
// These are ordinary HTTP probes, not verification of actual crawler IP access.
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { inspectSeoContent, duplicateMetadata } from "./seo-content-audit.mjs";
const contentAudit = [];
const origin = "https://cuadranomina.com";
const observations = [];
const attributes = tag => Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*["']([^"']*)["']/g)].map(([,key,value]) => [key.toLowerCase(), value]));
const searchBots = ["Googlebot", "Bingbot", "OAI-SearchBot", "ChatGPT-User", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Perplexity-User"];
const failures = [];
const assert = (condition, message) => { if (!condition) failures.push(message); };
async function get(url, options = {}) {
  return fetch(url, { redirect: "manual", signal: AbortSignal.timeout(15000), ...options });
}
async function text(url) {
  const response = await get(url);
  assert(response.status === 200, `${url}: HTTP ${response.status}`);
  return response.text();
}
const robots = await text(origin + "/robots.txt");
for (const bot of searchBots) {
  const rule = new RegExp(`User-agent:\\s*${bot}\\s*\\r?\\nAllow:\\s*/\\s*\\r?\\nDisallow:\\s*/api/`, "i");
  assert(rule.test(robots), `Missing deployed crawl rule: ${bot}`);
}
assert(/User-agent:\s*GPTBot\s*\r?\nDisallow:\s*\//i.test(robots), "Training opt-out changed.");
const sitemapIndexUrl = origin + "/sitemap-index.xml";
assert(robots.includes("Sitemap: " + sitemapIndexUrl), "Sitemap directive missing.");
const locs = xml => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url);
const sitemapIndex = await text(sitemapIndexUrl);
const sitemapUrls = locs(sitemapIndex);
assert(sitemapUrls.length > 0, "No child sitemaps.");
const pageUrls = [];
for (const sitemap of sitemapUrls) {
  assert(sitemap.startsWith(origin + "/"), `Foreign sitemap: ${sitemap}`);
  if (!sitemap.startsWith(origin + "/")) continue;
  pageUrls.push(...locs(await text(sitemap)));
}
assert(pageUrls.length > 0, "No public URLs.");
assert(new Set(pageUrls).size === pageUrls.length, "Duplicate sitemap URL.");
for (const url of pageUrls) {
  if (!url.startsWith(origin + "/")) { failures.push(`Foreign page: ${url}`); continue; }
  const response = await get(url);
  const html = await response.text();
  contentAudit.push(inspectSeoContent(html, url));
  const links = [...html.matchAll(/<link\b[^>]*>/gi)].map(([tag]) => attributes(tag));
  const meta = [...html.matchAll(/<meta\b[^>]*>/gi)].map(([tag]) => attributes(tag));
  const canonical = links.filter(tag => (tag.rel || "").toLowerCase().split(/\s+/).includes("canonical")).map(tag => tag.href || "");
  const robots_meta = meta.filter(tag => ["robots","googlebot"].includes((tag.name || "").toLowerCase())).map(tag => tag.content || "");
  const headerRobots = response.headers.get("x-robots-tag") || "";
  if (headerRobots) robots_meta.push(headerRobots);
  observations.push({ route: new URL(url).pathname, http_status: response.status, final_url: response.url, canonical, robots_meta, sitemap_listed: true });
  assert(response.status === 200, `${url}: HTTP ${response.status}`);
  assert(response.headers.get("content-type")?.includes("text/html"), `${url}: not HTML`);
  assert(!/noindex/i.test(response.headers.get("x-robots-tag") || ""), `${url}: X-Robots-Tag noindex`);
  assert(!/<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(html), `${url}: robots noindex`);
  assert(html.includes(`href="${url}"`) && /rel=["']canonical["']/i.test(html), `${url}: canonical missing`);
}
for (const url of [origin + "/cuenta/", origin + "/privacidad/", origin + "/terminos/"]) {
  assert(!pageUrls.includes(url), `${url}: non-indexable page in sitemap`);
}
const www = await get("https://www.cuadranomina.com/");
assert([301, 308].includes(www.status) && www.headers.get("location") === origin + "/", "www canonical redirect failed");
const notFound = await get(origin + "/seo-validation-nonexistent-20261201/");
assert(notFound.status === 404, "Missing-page HTTP status is not 404.");
const contentErrors = [...contentAudit.flatMap(row=>row.errors.map(error=>row.route+": "+error)), ...duplicateMetadata(contentAudit)];
mkdirSync("qa-seo",{recursive:true});
writeFileSync("qa-seo/seo-content-audit.json",JSON.stringify({status:contentErrors.length?"REVIEW":"PASS",errors:contentErrors,pages:contentAudit},null,2)+"\n");
console.log("SEO_CONTENT_AUDIT",JSON.stringify({pages:contentAudit.length,errors:contentErrors,warnings:contentAudit.flatMap(row=>row.warnings.map(w=>row.route+": "+w))}));
if (failures.length) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
} else {
  console.log(`Public SEO smoke check passed for ${pageUrls.length} sitemap URLs. Verified crawler access and search index coverage still require provider evidence.`);
}

// Advisory projection from the existing sitemap crawl, without new requests.
try {
  const complete = !failures.length && observations.length === pageUrls.length && observations.length > 0 &&
    new Set(observations.map(p => p.route)).size === observations.length &&
    observations.every(p => p.http_status === 200 && p.final_url === origin + p.route &&
      JSON.stringify(p.canonical) === JSON.stringify([origin + p.route]) &&
      !p.robots_meta.some(value => /\b(?:noindex|none)\b/i.test(value)));
  const current = { kind:"seo-live", production:origin, status:complete?"PASS":"PARTIAL", observed_at:new Date().toISOString(), scope:"Existing public sitemap HTTP observations; no account routes, indexation or actual crawler identity claim", pages:observations };
  mkdirSync("qa-seo",{recursive:true});
  writeFileSync("qa-seo/seo-live.json",JSON.stringify(current,null,2)+"\n");
  const baseline = "tests/seo-baseline.live.json";
  if (existsSync(baseline)) {
    const run=spawnSync("python3",["tools/seo_drift.py","--baseline",baseline,"--current","qa-seo/seo-live.json","--output","qa-seo/seo-drift.json"],{stdio:"inherit"});
    if(run.status!==0) console.warn("SEO drift NOT_RUN: comparator unavailable");
  } else console.warn("SEO drift NOT_RUN: no reviewed baseline");
} catch (error) { console.warn("SEO drift NOT_RUN: "+error.message); }
