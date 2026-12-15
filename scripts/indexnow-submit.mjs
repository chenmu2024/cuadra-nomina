import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import toolRegistry from "../src/config/v3-tool-rules.json" with { type: "json" };

export const INDEXNOW_KEY = "48fc803035b248c698cc734d09501de6";
export const SITE_ORIGIN = "https://cuadranomina.com";

const excludedRoutes = new Set(["/404/", "/cuenta/", "/privacidad/", "/terminos/"]);
const countryCodes = ["mx", "es", "co", "ar", "pe", "cl"];
const countryVacationRoutes = countryCodes.map((code) => code === "mx" ? "/mx/dias-de-vacaciones-mexico/" : `/${code}/calculadora-vacaciones/`);
const mexicoRoutes = [
  "/mx/",
  "/mx/como-calcular-factor-de-integracion/",
  "/mx/dias-de-vacaciones-mexico/",
  "/mx/errores-factor-integracion-imss/",
  "/mx/factor-de-integracion-imss/",
  "/mx/plantilla-factor-integracion-imss-excel/",
  "/mx/sbc-modificacion-aniversario/",
  "/mx/tabla-factor-de-integracion/",
  "/rules/mx/current.json",
  "/rules/mx/versions.json",
];

function normalizeRoute(route) {
  if (route.endsWith(".json")) return route;
  return route === "/" ? route : `${route.replace(/\/+$/, "")}/`;
}

function directPageRoute(file) {
  if (!file.startsWith("src/pages/") || !/\.(?:astro|tsx?|mdx?)$/.test(file)) return null;
  if (file.includes("[")) return null;
  let route = file.slice("src/pages".length).replace(/\\/g, "/").replace(/\.(?:astro|tsx?|mdx?)$/, "");
  route = route.replace(/\/index$/, "/");
  if (route === "/index") route = "/";
  return normalizeRoute(route);
}

export function routesForChangedFiles(files, allPublicRoutes) {
  const routes = new Set();
  const add = (route) => {
    const normalized = normalizeRoute(route);
    if (!excludedRoutes.has(normalized)) routes.add(normalized);
  };
  const addMany = (items) => items.forEach(add);

  const publishedTools = toolRegistry.tools.filter(tool => tool.enabled).map(tool => `/${tool.country}/${tool.slug}/`).filter(route => allPublicRoutes.includes(route));
  for (const file of files) {
    const normalizedFile = file.replace(/\\/g, "/");
    if ([
      "src/layouts/BaseLayout.astro",
      "src/config/release.json",
      "src/lib/seo.ts",
    ].includes(normalizedFile)) {
      addMany(allPublicRoutes);
      continue;
    }
    if (normalizedFile === "src/pages/[country]/index.astro" || normalizedFile === "src/data/countries.ts") {
      addMany(countryCodes.map((code) => `/${code}/`));
      continue;
    }
    if (normalizedFile === "src/pages/[country]/calculadora-vacaciones.astro") {
      addMany(countryVacationRoutes.filter((route) => !route.startsWith("/mx/")));
      continue;
    }
    if (normalizedFile === "src/lib/country-rules.ts") {
      addMany([...countryCodes.map((code) => `/${code}/`), ...countryVacationRoutes, "/metodologia-editorial/"]);
      continue;
    }
    if (["src/lib/rules.ts", "src/lib/factor.ts", "src/lib/machine-rules.ts"].includes(normalizedFile)) {
      addMany(mexicoRoutes);
      continue;
    }
    if (normalizedFile.startsWith("src/components/EditorialMeta.")) {
      addMany(mexicoRoutes.filter((route) => !route.endsWith(".json")));
      continue;
    }
    // Static pages generated through injectRoute are not discoverable from src/pages.
    // Notify only published tools, not preview URLs or disabled candidates.
    if ([
      "src/dev/V6ToolBody.astro", "src/dev/V6PublicToolPage.astro",
      "src/dev/v4-page-content.json", "src/dev/v4-page-faq.json",
      "docs/research/v3-seo-page-drafts.json", "src/dev/v3-preview-forms.mjs",
      "src/dev/V3Preview.jsx", "src/dev/V3Payroll.jsx", "src/dev/V3Result.jsx",
      "src/dev/v3-labels.mjs", "src/dev/v5-reviewed-form-bridge.mjs",
    ].includes(normalizedFile)) {
      addMany(publishedTools);
      continue;
    }
    if (["src/config/v3-tool-rules.json", "src/lib/v5-tool-directory.mjs", "src/components/V5ToolDirectory.astro"].includes(normalizedFile)) {
      addMany(publishedTools);
      addMany(allPublicRoutes.filter(route => ["/", "/calculadoras/", ...countryCodes.map(code => `/${code}/`)].includes(route)));
      continue;
    }
    const route = directPageRoute(normalizedFile);
    if (route) add(route);
  }
  return [...routes].sort();
}

export function buildIndexNowPayload(routes) {
  return {
    host: new URL(SITE_ORIGIN).host,
    key: INDEXNOW_KEY,
    keyLocation: `${SITE_ORIGIN}/${INDEXNOW_KEY}.txt`,
    urlList: routes.map((route) => new URL(route, SITE_ORIGIN).toString()),
  };
}

export function changedMetadataRoutes(previous, current) {
  return [...new Set([...Object.keys(previous), ...Object.keys(current)])]
    .filter((route) => JSON.stringify(previous[route]) !== JSON.stringify(current[route]))
    .map(normalizeRoute)
    .filter((route) => !excludedRoutes.has(route))
    .sort();
}

function changedFiles(base) {
  const output = execFileSync("git", ["diff", "--name-only", base, "--"], { encoding: "utf8" });
  return output.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}

async function run() {
  const root = process.cwd();
  const metadata = JSON.parse(await readFile(path.join(root, "src", "config", "content-metadata.json"), "utf8"));
  const allPublicRoutes = [
    ...Object.keys(metadata).filter((route) => !excludedRoutes.has(normalizeRoute(route))),
    "/rules/mx/current.json",
    "/rules/mx/versions.json",
  ];
  const base = process.env.INDEXNOW_BASE_SHA || "HEAD^";
  const files = changedFiles(base);
  const routes = new Set(routesForChangedFiles(files, allPublicRoutes));
  if (files.includes("src/config/content-metadata.json")) {
    try {
      const previousMetadataText = execFileSync("git", ["show", `${base}:src/config/content-metadata.json`], { encoding: "utf8" });
      for (const route of changedMetadataRoutes(JSON.parse(previousMetadataText), metadata)) routes.add(route);
    } catch {
      for (const route of Object.keys(metadata)) if (!excludedRoutes.has(normalizeRoute(route))) routes.add(normalizeRoute(route));
    }
  }
  if (routes.size === 0) {
    console.log("IndexNow: no hay URL públicas con cambios sustanciales.");
    return;
  }

  const payload = buildIndexNowPayload([...routes].sort());
  if (process.argv.includes("--dry-run") || process.env.INDEXNOW_DRY_RUN === "true") {
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  const response = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(payload),
  });
  if (![200, 202].includes(response.status)) {
    const responseText = await response.text();
    throw new Error(`IndexNow rechazó la solicitud (${response.status}): ${responseText.slice(0, 300)}`);
  }
  console.log(`IndexNow: ${routes.size} URL notificadas (${response.status}).`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
