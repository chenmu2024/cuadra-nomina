// Run after the Cloudflare production deployment: node scripts/verify-live-seo.mjs
// These are ordinary HTTP probes, not verification of actual crawler IP access.
const origin = "https://cuadranomina.com";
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
if (failures.length) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
} else {
  console.log(`Public SEO smoke check passed for ${pageUrls.length} sitemap URLs. Verified crawler access and search index coverage still require provider evidence.`);
}
