import { access, readFile, readdir } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
async function* filesIn(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) yield* filesIn(file);
    else if (entry.isFile()) yield file;
  }
}

for (const directory of ["src", "public", "scripts"]) {
  for await (const file of filesIn(path.join(root, directory))) {
    if (!/\.(?:astro|tsx?|m?js|json|csv|svg|html|txt)$/.test(file)) continue;
    const content = await readFile(file, "utf8");
    if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(content)) {
      throw new Error(`${path.relative(root, file)} contiene escritura ajena al español.`);
    }
  }
}

for await (const file of filesIn(path.join(root, "dist"))) {
  if (!file.endsWith(".html")) continue;
  const html = await readFile(file, "utf8");
  const relative = path.relative(root, file);
  if (!/<html lang="es(?:-[A-Z]{2})?">/.test(html)) throw new Error(`${relative} no declara español.`);
  if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(html)) {
    throw new Error(`${relative} contiene escritura ajena al español.`);
  }
  if (/Merchant of Record|Core Web Vitals|>[^<]*checklist[^<]*</i.test(html)) {
    throw new Error(`${relative} contiene texto visible sin traducir.`);
  }
}

const releaseConfig = JSON.parse(await readFile(path.join(root, "src", "config", "release.json"), "utf8"));
const siteUrl = releaseConfig.site.url;
const requiredCountrySections = ["mx", "es", "co", "ar", "pe", "cl"];
const allCountryContentReviewed = requiredCountrySections.every(
  (country) => releaseConfig.content.countryReviews?.[country] === true,
);
const mexicoTrustReady = Boolean(
  releaseConfig.legalReview.internalReviewed
  && releaseConfig.legal.responsibleName
  && releaseConfig.legal.responsibleAddress
  && releaseConfig.legal.privacyEmail
  && releaseConfig.legalReview.officialSourcesChecked
  && releaseConfig.legalReview.termsReviewed
  && releaseConfig.content.countryReviews?.mx
  && releaseConfig.ruleSet.status === "approved"
  && !/DRAFT/i.test(releaseConfig.ruleSet.id),
);
const globalEditorialReady = Boolean(
  mexicoTrustReady
  && releaseConfig.content.globalSpanishReviewed
  && allCountryContentReviewed,
);

const countryPages = [
  ["mx", "México"], ["es", "España"], ["co", "Colombia"],
  ["ar", "Argentina"], ["pe", "Perú"], ["cl", "Chile"],
];
const pages = [
  ["index.html", "Encuentra diferencias", `${siteUrl}/`],
  ["validar-nomina-excel/index.html", "Compara dos nóminas", `${siteUrl}/validar-nomina-excel/`],
  ...countryPages.flatMap(([code, name]) => [
    [`${code}/index.html`, `Nómina en ${name}`, `${siteUrl}/${code}/`],
    [`${code}/calculadora-vacaciones/index.html`, `Calculadora de vacaciones en ${name}`, `${siteUrl}/${code}/calculadora-vacaciones/`],
  ]),
  ["mx/factor-de-integracion-imss/index.html", "Calculadora y validador", `${siteUrl}/mx/factor-de-integracion-imss/`],
  ["mx/dias-de-vacaciones-mexico/index.html", "Calculadora de días de vacaciones", `${siteUrl}/mx/dias-de-vacaciones-mexico/`],
  ["mx/tabla-factor-de-integracion/index.html", "Tabla de referencia", `${siteUrl}/mx/tabla-factor-de-integracion/`],
  ["mx/plantilla-factor-integracion-imss-excel/index.html", "Plantilla Excel", `${siteUrl}/mx/plantilla-factor-integracion-imss-excel/`],
  ["mx/como-calcular-factor-de-integracion/index.html", "Guía paso a paso", `${siteUrl}/mx/como-calcular-factor-de-integracion/`],
];
if (globalEditorialReady) {
  pages.push(["metodologia-editorial/index.html", "Cómo elaboramos y revisamos", `${siteUrl}/metodologia-editorial/`]);
}
if (mexicoTrustReady) {
  pages.push(["mx/errores-factor-integracion-imss/index.html", "Errores frecuentes", `${siteUrl}/mx/errores-factor-integracion-imss/`]);
  pages.push(["mx/sbc-modificacion-aniversario/index.html", "Revisión del SBC", `${siteUrl}/mx/sbc-modificacion-aniversario/`]);
}

const titles = new Set();
for (const [relative, expectedText, canonical] of pages) {
  const html = await readFile(path.join(root, "dist", relative), "utf8");
  const pageTitle = html.match(/<title>(.*?)<\/title>/)?.[1];
  if (!pageTitle) throw new Error(`${relative} no contiene title.`);
  if (titles.has(pageTitle)) throw new Error(`${relative} repite el title de otra página.`);
  titles.add(pageTitle);
  if ((html.match(/<h1(?:\s|>)/g) ?? []).length !== 1) throw new Error(`${relative} debe contener un solo H1.`);
  if (!/<meta name="description" content="[^"]+"/.test(html)) throw new Error(`${relative} no contiene meta description.`);
  if (!html.includes(expectedText)) throw new Error(`${relative} no contiene el texto esperado.`);
  if (!html.includes(`href="${canonical}"`)) throw new Error(`${relative} no contiene el canonical esperado.`);
  if (html.includes('content="noindex')) throw new Error(`${relative} quedó marcado como noindex.`);
  if (!html.includes(`content="${siteUrl}/og-default.png"`)) throw new Error(`${relative} no contiene la imagen social.`);
  if (relative !== "index.html" && !html.includes('"@type":"BreadcrumbList"')) throw new Error(`${relative} no contiene BreadcrumbList.`);
  if (relative === "index.html" && !html.includes('"@type":"WebSite"')) throw new Error("La portada no contiene WebSite.");
  if (relative !== "index.html" && html.includes('"@type":"WebSite"')) throw new Error(`${relative} repite WebSite.`);
}

for (const relative of ["index.html", ...countryPages.map(([code]) => `${code}/index.html`)]) {
  const html = await readFile(path.join(root, "dist", relative), "utf8");
  if (html.includes('rel="alternate" hreflang=')) throw new Error(`${relative} no debe agrupar páginas temáticamente distintas como versiones hreflang.`);
}

const noindexPages = ["privacidad/index.html", "terminos/index.html", "cuenta/index.html", "404.html"];
if (!globalEditorialReady) noindexPages.push("metodologia-editorial/index.html");
if (!mexicoTrustReady) noindexPages.push("mx/errores-factor-integracion-imss/index.html", "mx/sbc-modificacion-aniversario/index.html");
for (const relative of noindexPages) {
  const html = await readFile(path.join(root, "dist", relative), "utf8");
  if (!html.includes('content="noindex, nofollow"')) throw new Error(`${relative} debe permanecer fuera del índice.`);
}
const terms = await readFile(path.join(root, "dist", "terminos", "index.html"), "utf8");
for (const section of ["Incumplimientos y medidas", "Cancelación y reembolsos"]) {
  if (!terms.includes(section)) throw new Error(`Los términos no incluyen ${section}.`);
}

for (const relative of [
  "dist/robots.txt", "dist/sitemap-index.xml", "dist/404.html", "dist/og-default.png", "dist/apple-touch-icon.png", "dist/_redirects",
  "dist/downloads/plantilla-factor-integracion.xlsx", "dist/downloads/ejemplo-factor-integracion.xlsx", "dist/downloads/ejemplo-factor-integracion.csv",
  "dist/downloads/tabla-factor-integracion.csv", "dist/downloads/checklist-revision-factor-imss.csv",
]) await access(path.join(root, relative));

const robots = await readFile(path.join(root, "dist", "robots.txt"), "utf8");
if (!robots.includes(`Sitemap: ${siteUrl}/sitemap-index.xml`)) throw new Error("robots.txt no apunta al sitemap canónico.");

const sitemap = await readFile(path.join(root, "dist", "sitemap-0.xml"), "utf8");
const requiredPaths = ["/validar-nomina-excel/", ...countryPages.flatMap(([code]) => [`/${code}/`, `/${code}/calculadora-vacaciones/`]), "/mx/factor-de-integracion-imss/", "/mx/dias-de-vacaciones-mexico/", "/mx/tabla-factor-de-integracion/", "/mx/plantilla-factor-integracion-imss-excel/", "/mx/como-calcular-factor-de-integracion/"];
for (const required of requiredPaths) if (!sitemap.includes(required)) throw new Error(`El sitemap no incluye ${required}.`);
for (const oldPath of ["/factor-de-integracion-imss/", "/dias-de-vacaciones-mexico/", "/tabla-factor-de-integracion/", "/plantilla-factor-integracion-imss-excel/", "/como-calcular-factor-de-integracion/"]) {
  if (sitemap.includes(`<loc>${siteUrl}${oldPath}</loc>`)) throw new Error(`El sitemap conserva la URL antigua ${oldPath}.`);
}

const redirects = await readFile(path.join(root, "dist", "_redirects"), "utf8");
if (!redirects.includes("/factor-de-integracion-imss /mx/factor-de-integracion-imss/ 301")) throw new Error("Falta el redirect principal de México.");

const toolPage = await readFile(path.join(root, "dist", "validar-nomina-excel", "index.html"), "utf8");
if (!toolPage.includes("los archivos no salen de tu navegador")) throw new Error("El comparador no muestra su garantía de procesamiento local.");
const home = await readFile(path.join(root, "dist", "index.html"), "utf8");
for (const price of ["0 USD al mes", "15 USD al mes", "29 USD al mes"]) {
  if (!home.includes(price)) throw new Error(`La portada no muestra ${price}.`);
}
const mexicoTool = await readFile(path.join(root, "dist", "mx", "factor-de-integracion-imss", "index.html"), "utf8");
if (mexicoTool.includes('"@type":"SoftwareApplication"')) throw new Error("La calculadora no debe declarar SoftwareApplication sin ofertas reales.");

console.log("Build verificado: marca, países, herramienta local, canonicals, sin hreflang cruzado inapropiado, redirects, sitemap, noindex y activos presentes.");
