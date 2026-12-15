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
const vacationPaths = {
  mx: "/mx/dias-de-vacaciones-mexico/",
  es: "/es/calculadora-vacaciones/",
  co: "/co/calculadora-vacaciones/",
  ar: "/ar/calculadora-vacaciones/",
  pe: "/pe/calculadora-vacaciones/",
  cl: "/cl/calculadora-vacaciones/",
};
const pages = [
  ["index.html", "Encuentra diferencias", `${siteUrl}/`],
  ["validar-nomina-excel/index.html", "Compara dos nóminas", `${siteUrl}/validar-nomina-excel/`],
  ["calculadoras/index.html", "Calculadoras laborales", `${siteUrl}/calculadoras/`],
  ["acerca-de/index.html", "Qué es CuadraNómina", `${siteUrl}/acerca-de/`],
  ["precios/index.html", "Elige el nivel", `${siteUrl}/precios/`],
  ...countryPages.map(([code, name]) => [`${code}/index.html`, `Nómina en ${name}`, `${siteUrl}/${code}/`]),
  ...countryPages.filter(([code]) => code !== "mx").map(([code, name]) => [
    `${code}/calculadora-vacaciones/index.html`, code === "pe" ? "Referencia de duración anual de vacaciones en Perú" : `Calculadora de vacaciones en ${name}`, `${siteUrl}${vacationPaths[code]}`,
  ]),
  ["mx/factor-de-integracion-imss/index.html", "Calculadora de Factor de Integración IMSS y Salario Base de Cotización", `${siteUrl}/mx/factor-de-integracion-imss/`],
  ["mx/dias-de-vacaciones-mexico/index.html", "Días de Vacaciones en México por Antigüedad", `${siteUrl}/mx/dias-de-vacaciones-mexico/`],
  ["mx/tabla-factor-de-integracion/index.html", "Tabla de Factor de Integración IMSS", `${siteUrl}/mx/tabla-factor-de-integracion/`],
  ["mx/plantilla-factor-integracion-imss-excel/index.html", "Plantilla Excel para revisar Factor de Integración y SBC", `${siteUrl}/mx/plantilla-factor-integracion-imss-excel/`],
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
  if (html.includes("CuadraNomina") || html.includes("Cuadra Nómina") || html.includes("Cuadranomina")) throw new Error(`${relative} conserva una variante pública antigua de la marca.`);
  if (titles.has(pageTitle)) throw new Error(`${relative} repite el title de otra página.`);
  titles.add(pageTitle);
  if ((html.match(/<h1(?:\s|>)/g) ?? []).length !== 1) throw new Error(`${relative} debe contener un solo H1.`);
  if (!/<meta name="description" content="[^"]+"/.test(html)) throw new Error(`${relative} no contiene meta description.`);
  if (!html.includes(expectedText)) throw new Error(`${relative} no contiene el texto esperado.`);
  if (!html.includes(`href="${canonical}"`)) throw new Error(`${relative} no contiene el canonical esperado.`);
  if (html.includes('content="noindex')) throw new Error(`${relative} quedó marcado como noindex.`);
  if (!html.includes(`content="${siteUrl}/og-default.png"`)) throw new Error(`${relative} no contiene la imagen social.`);
  if (relative !== "index.html" && !html.includes('"@type":"BreadcrumbList"')) throw new Error(`${relative} no contiene BreadcrumbList.`);
  if (!html.includes('"@type":"WebPage"')) throw new Error(`${relative} no contiene WebPage.`);
  if (relative === "index.html" && !html.includes('"@type":"WebSite"')) throw new Error("La portada no contiene WebSite.");
  if (relative !== "index.html" && html.includes('"@type":"WebSite"')) throw new Error(`${relative} repite WebSite.`);
  if (relative !== "index.html" && html.includes('"@type":"Organization"')) throw new Error(`${relative} repite Organization fuera de la portada.`);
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
  "dist/rules/mx/current.json", "dist/rules/mx/versions.json", `dist/${"48fc803035b248c698cc734d09501de6"}.txt`,
  "dist/downloads/plantilla-factor-integracion.xlsx", "dist/downloads/ejemplo-factor-integracion.xlsx", "dist/downloads/ejemplo-factor-integracion.csv",
  "dist/downloads/tabla-factor-integracion.csv", "dist/downloads/checklist-revision-factor-imss.csv", "dist/images/plantilla-factor-integracion-preview.png",
]) await access(path.join(root, relative));

const robots = await readFile(path.join(root, "dist", "robots.txt"), "utf8");
if (!robots.includes(`Sitemap: ${siteUrl}/sitemap-index.xml`)) throw new Error("robots.txt no apunta al sitemap canónico.");
for (const crawler of ["Googlebot", "Bingbot", "OAI-SearchBot", "ChatGPT-User", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Perplexity-User"]) {
  if (!robots.includes(`User-agent: ${crawler}\nAllow: /\nDisallow: /api/`)) throw new Error(`robots.txt no permite explícitamente ${crawler}.`);
}
if (!robots.includes("User-agent: GPTBot\nDisallow: /")) throw new Error("robots.txt no separa el rastreador de entrenamiento GPTBot.");

const sitemap = await readFile(path.join(root, "dist", "sitemap-0.xml"), "utf8");
if (sitemap.includes("/__v3-preview") || sitemap.includes("/__v3-reviewed")) throw new Error("Vista interna V3 incluida en sitemap.");
for await (const file of filesIn(path.join(root, "dist"))) {
  if (path.relative(path.join(root,"dist"),file).split(path.sep).some(part=>["__v3-preview","__v3-reviewed"].includes(part))) throw new Error("Vista interna V3 incluida en producción.");
}
if (sitemap.includes("/rules/mx/current.json") || sitemap.includes("/rules/mx/versions.json")) throw new Error("El sitemap XML no debe mezclar endpoints JSON con páginas indexables.");
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => loc);
if (new Set(locs).size !== locs.length) throw new Error("El sitemap repite URL canónicas.");
for (const loc of locs) {
  const url = new URL(loc);
  if (url.origin !== siteUrl || url.search || url.hash || !url.pathname.endsWith("/")) throw new Error(`URL inválida en sitemap: ${loc}`);
  const relative = url.pathname === "/" ? "index.html" : `${url.pathname.slice(1)}index.html`;
  const html = await readFile(path.join(root, "dist", relative), "utf8");
  if (!html.includes(`<link rel="canonical" href="${loc}">`) || /<meta name="robots" content="[^"]*noindex/i.test(html)) throw new Error(`URL no indexable o canonical incorrecto: ${loc}`);
}
const sitemapEntries = [...sitemap.matchAll(/<url><loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod><\/url>/g)];
for (const [, loc, lastmod] of sitemapEntries) {
  const pathname = new URL(loc).pathname;
  const metadata = (await import("../src/config/content-metadata.json", { with: { type: "json" } })).default[pathname];
  if (!metadata) throw new Error(`El sitemap incluye ${pathname} sin metadata editorial.`);
  if (lastmod !== `${metadata.contentUpdatedAt}T00:00:00.000Z`) throw new Error(`El lastmod de ${pathname} no coincide con su fecha editorial.`);
  const relativeHtml = pathname === "/" ? "index.html" : `${pathname.replace(/^\//, "")}index.html`;
  const html = await readFile(path.join(root, "dist", relativeHtml), "utf8");
  if (!html.includes(`<link rel="canonical" href="${loc}">`)) throw new Error(`${pathname} no tiene canonical autoconsistente.`);
}
const requiredPaths = ["/validar-nomina-excel/", "/calculadoras/", "/acerca-de/", "/precios/", "/metodologia-editorial/", ...countryPages.map(([code]) => `/${code}/`), ...Object.values(vacationPaths), "/mx/factor-de-integracion-imss/", "/mx/tabla-factor-de-integracion/", "/mx/plantilla-factor-integracion-imss-excel/", "/mx/como-calcular-factor-de-integracion/"];
for (const required of requiredPaths) if (!sitemap.includes(required)) throw new Error(`El sitemap no incluye ${required}.`);
for (const required of requiredPaths) {
  const escaped = required.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (!new RegExp(`<loc>${siteUrl}${escaped}</loc><lastmod>\\d{4}-\\d{2}-\\d{2}T00:00:00\\.000Z</lastmod>`).test(sitemap)) {
    throw new Error(`El sitemap no registra lastmod editorial para ${required}.`);
  }
}
if (sitemap.includes(`<loc>${siteUrl}/mx/calculadora-vacaciones/</loc>`)) throw new Error("El sitemap conserva la URL duplicada de vacaciones en México.");
for (const oldPath of ["/factor-de-integracion-imss/", "/dias-de-vacaciones-mexico/", "/tabla-factor-de-integracion/", "/plantilla-factor-integracion-imss-excel/", "/como-calcular-factor-de-integracion/"]) {
  if (sitemap.includes(`<loc>${siteUrl}${oldPath}</loc>`)) throw new Error(`El sitemap conserva la URL antigua ${oldPath}.`);
}

const redirects = await readFile(path.join(root, "dist", "_redirects"), "utf8");
if (!redirects.includes("/factor-de-integracion-imss /mx/factor-de-integracion-imss/ 301")) throw new Error("Falta el redirect principal de México.");
if (!redirects.includes("/mx/calculadora-vacaciones /mx/dias-de-vacaciones-mexico/ 301")) throw new Error("Falta consolidar la calculadora duplicada de vacaciones en México.");

const toolPage = await readFile(path.join(root, "dist", "validar-nomina-excel", "index.html"), "utf8");
const editorialMetadata = JSON.parse(await readFile(path.join(root, "src", "config", "content-metadata.json"), "utf8"));
for (const route of ["/validar-nomina-excel/", ...Object.values(vacationPaths).filter((route) => !route.startsWith("/mx/"))]) {
  const html = await readFile(path.join(root, "dist", route, "index.html"), "utf8");
  const date = editorialMetadata[route].contentUpdatedAt;
  const visibleDate = new Intl.DateTimeFormat("es", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`)).replaceAll(".", "");
  if (!html.includes(`contenido actualizado el ${visibleDate}`) || !html.includes(`"dateModified":"${date}"`)) throw new Error(`Las fechas visibles y de schema no coinciden en ${route}.`);
}
for (const expected of ["Resultados reproducibles", "Cambio desde cero", "Comparación bloqueada", "DENTRO_TOLERANCIA", "Totales efectivos:"]) {
  if (!toolPage.includes(expected)) throw new Error(`El HTML estático del comparador no contiene ${expected}.`);
}
for (const side of ["A", "B"]) {
  const download = `/downloads/ejemplo-comparacion-${side}.csv`;
  if (!toolPage.includes(download)) throw new Error(`Falta el enlace al CSV ficticio ${side}.`);
  await access(path.join(root, "dist", download));
}
if (!toolPage.includes("los archivos no salen de tu navegador")) throw new Error("El comparador no muestra su garantía de procesamiento local.");
const spanishVacationPage = await readFile(path.join(root, "dist", "es", "calculadora-vacaciones", "index.html"), "utf8");
if (!spanishVacationPage.includes("1 año completo") || spanishVacationPage.includes("1 años completos")) throw new Error("Los casos verificados no respetan el singular de antigüedad.");
const home = await readFile(path.join(root, "dist", "index.html"), "utf8");
if (!home.includes('"areaServed":["México","España","Colombia","Argentina","Perú","Chile"]')) throw new Error("Organization no declara los seis ámbitos cubiertos.");
for (const price of ["0 USD al mes", "15 USD al mes", "29 USD al mes"]) {
  if (!home.includes(price)) throw new Error(`La portada no muestra ${price}.`);
}
for (const expected of [
  "<title>CuadraNómina | Compara nóminas en Excel y revisa por país</title>",
  "Encuentra diferencias <span>sin mezclar países</span>",
  "Vacaciones, IMSS y prestaciones laborales.",
  "Vacaciones, prestaciones, liquidación y revisión de nómina.",
  'href="/calculadoras/">Ver calculadoras</a>',
  'href="/mx/dias-de-vacaciones-mexico/">Días de vacaciones por año en México →</a>',
  'href="/mx/factor-de-integracion-imss/">Factor de Integración IMSS →</a>',
]) {
  if (!home.includes(expected)) {
    throw new Error(`La portada no contiene el contenido esperado: ${expected}`);
  }
}
for (const country of ["España", "Colombia", "Argentina", "Perú", "Chile"]) {
  const expected = `Calcular vacaciones en ${country} →`;
  if (!home.includes(expected)) throw new Error(`La tarjeta de ${country} cambió de forma inesperada.`);
}
const mexicoTool = await readFile(path.join(root, "dist", "mx", "factor-de-integracion-imss", "index.html"), "utf8");
for (const expected of [
  `<title>Calculadora de Factor de Integración IMSS y SBC ${releaseConfig.ruleSet.year} | CuadraNómina</title>`,
  `Actualizado para ${releaseConfig.ruleSet.year}`,
  "¿Qué es el Salario Base de Cotización?",
  "¿Cómo calcular el Salario Base de Cotización?",
  "Validador Excel de Factor de Integración y SBC",
  releaseConfig.ruleSet.id,
]) {
  if (!mexicoTool.includes(expected)) throw new Error(`La página principal de Factor/SBC no contiene: ${expected}`);
}
for (const relative of [
  "mx/factor-de-integracion-imss/index.html",
  "mx/dias-de-vacaciones-mexico/index.html",
  "mx/tabla-factor-de-integracion/index.html",
  "mx/plantilla-factor-integracion-imss-excel/index.html",
]) {
  const html = await readFile(path.join(root, "dist", relative), "utf8");
  if (!html.includes(`${releaseConfig.ruleSet.year}`) || !html.includes(releaseConfig.ruleSet.id)) throw new Error(`${relative} no muestra año y versión de regla revisados.`);
}
const templatePage = await readFile(path.join(root, "dist", "mx", "plantilla-factor-integracion-imss-excel", "index.html"), "utf8");
if (!templatePage.includes("/images/plantilla-factor-integracion-preview.png")) throw new Error("La página de plantilla no muestra la vista previa real del libro.");
for (const [relative, html] of [["validar-nomina-excel", toolPage], ["factor-de-integracion-imss", mexicoTool], ["vacaciones-mexico", await readFile(path.join(root, "dist", "mx", "dias-de-vacaciones-mexico", "index.html"), "utf8")]]) {
  if (!html.includes('"@type":"WebApplication"')) throw new Error(`${relative} no declara WebApplication.`);
  if (html.includes('"aggregateRating"') || html.includes('"review"')) throw new Error(`${relative} inventa reseñas o valoraciones.`);
  if (!html.includes('#application"')) throw new Error(`${relative} no usa un @id estable para la aplicación.`);
}
for (const relative of ["mx/como-calcular-factor-de-integracion/index.html", "mx/errores-factor-integracion-imss/index.html", "mx/sbc-modificacion-aniversario/index.html"]) {
  const html = await readFile(path.join(root, "dist", relative), "utf8");
  if (!html.includes('"@type":"Article"') || !html.includes('#article"')) throw new Error(`${relative} no declara Article con @id estable.`);
  if (!html.includes('"author":{"@id":"https://cuadranomina.com/#organization"}')) throw new Error(`${relative} no enlaza la autoría editorial.`);
}

const machineRule = JSON.parse(await readFile(path.join(root, "dist", "rules", "mx", "current.json"), "utf8"));
if (machineRule.rulePack?.id !== releaseConfig.ruleSet.id) throw new Error("El Rule Pack JSON no coincide con la versión activa.");
if (machineRule.rules?.factorIntegration?.yearDays !== 365) throw new Error("El Rule Pack JSON no conserva el denominador de la calculadora.");

// Include hydrated islands in the initial graph, but not dynamic import() edges.
// ExcelJS must stay behind actual workbook/report use, never eager page loading.
async function checkInitialExcelDependencies(htmlPath) {
  const html = await readFile(htmlPath, "utf8");
  const queue = [...html.matchAll(/(?:src|component-url|renderer-url|href)="(\/_astro\/[^"?#]+\.js)"/g)]
    .map((match) => path.join(root, "dist", match[1]));
  const visited = new Set();
  while (queue.length) {
    const file = queue.pop();
    if (visited.has(file)) continue;
    visited.add(file);
    if (/exceljs/i.test(path.basename(file))) throw new Error(`${htmlPath} carga ExcelJS de forma inicial.`);
    if (htmlPath.includes("plantilla-nomina-excel") && /V3Preview[.\-]/i.test(path.basename(file))) throw new Error(`${htmlPath} carga el banco de cálculo innecesariamente.`);
    const source = await readFile(file, "utf8");
    for (const match of source.matchAll(/\b(?:import|export)(?:[^;"']*?\bfrom\s*)?["'](\.[^"']+)["']/g)) {
      queue.push(path.resolve(path.dirname(file), match[1]));
    }
  }
}
for await (const file of filesIn(path.join(root, "dist"))) {
  if (file.endsWith(".html")) await checkInitialExcelDependencies(file);
}


const v3ReleaseManifest = JSON.parse(await readFile(path.join(root,"src/config/v3-tool-rules.json"),"utf8"));
for (const tool of v3ReleaseManifest.tools) {
  const route = `/${tool.country}/${tool.slug}/`;
  const candidates = [path.join(root,"dist",tool.country,tool.slug,"index.html"),path.join(root,"dist",tool.country,tool.slug+".html")];
  const present = [];
  for (const candidate of candidates) {
    try { await access(candidate); present.push(candidate); } catch (error) { if (error?.code !== "ENOENT") throw error; }
  }
  const inSitemap = locs.some(loc => new URL(loc).pathname === route);
  if (!tool.enabled && (present.length || inSitemap)) throw new Error(`Ruta V3 sin aprobación en build: ${route}`);
  if (!tool.enabled) {
    for (const relative of ["calculadoras/index.html",tool.country+"/index.html"]) {
      const html=await readFile(path.join(root,"dist",relative),"utf8");
      if(html.includes('href="'+route+'"')||(html.includes('href="/__v3-preview')||html.includes('href="/__v3-reviewed')))throw new Error("Navegación a ruta V3 no publicada: "+route);
    }
  }
  if (tool.enabled) {
    for (const relative of ["index.html","calculadoras/index.html",tool.country+"/index.html"]) {
      const directoryHtml=await readFile(path.join(root,"dist",relative),"utf8");
      const mainHtml=directoryHtml.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1]??"";
      if (!mainHtml.includes('href="'+route+'"')) throw new Error("Falta enlace directo a herramienta publicada: "+relative+" / "+route);
    }
    if (present.length !== 1 || !inSitemap || !editorialMetadata[route]) throw new Error(`Ruta V3 habilitada sin página, sitemap o metadata: ${route}`);
    const html = await readFile(present[0],"utf8");
    if (html.includes('href="/__v3-preview') || html.includes('href="/__v3-reviewed') || !html.includes('data-reviewed-mode="true"') || !html.includes(`<link rel="canonical" href="${siteUrl}${route}">`) || /<meta name="robots" content="[^"]*noindex/i.test(html) ||
        (html.match(/<h1(?:\s|>)/g)??[]).length!==1 || !html.includes('"@type":"BreadcrumbList"') ||
        !html.includes('"@type":"WebApplication"')) throw new Error(`SEO V3 incompleto: ${route}`);
  }
}

console.log("Build verificado: marca, países, herramienta local, canonicals, sin hreflang cruzado inapropiado, redirects, sitemap, noindex y activos presentes. ExcelJS fuera de la carga inicial.");
