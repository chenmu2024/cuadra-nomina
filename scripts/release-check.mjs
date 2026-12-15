import { readFile, access } from "node:fs/promises";
import path from "node:path";
import { auditRegistry } from "../src/lib/v3-rule-registry.mjs";
import {auditOperationCoverage} from "../src/lib/v5-operation-gate.mjs";
import {verifyEngineSnapshot} from "./verify-v5-engine-snapshot.mjs";
import {planPublicRoutes} from "./v6-public-routes.mjs";

const root = process.cwd();
const config = JSON.parse(await readFile(path.join(root, "src", "config", "release.json"), "utf8"));
const wrangler = await readFile(path.join(root, "wrangler.jsonc"), "utf8");
const countryRules = await readFile(path.join(root, "src", "lib", "country-rules.ts"), "utf8");
const countryData = await readFile(path.join(root, "src", "data", "countries.ts"), "utf8");
const failures = [];
const countries = ["mx", "es", "co", "ar", "pe", "cl"];
const vacationToolPaths = {
  mx: "/mx/dias-de-vacaciones-mexico/",
  es: "/es/calculadora-vacaciones/",
  co: "/co/calculadora-vacaciones/",
  ar: "/ar/calculadora-vacaciones/",
  pe: "/pe/calculadora-vacaciones/",
  cl: "/cl/calculadora-vacaciones/",
};
const commercial = process.argv.includes("--commercial");
const v3Complete = process.argv.includes("--v3-complete");

const fail = (message) => failures.push(message);
const requireText = (value, label, minimum = 3) => {
  if (typeof value !== "string" || value.trim().length < minimum) fail(label);
};
const exists = async (relativePath) => {
  try { await access(path.join(root, relativePath)); return true; } catch { return false; }
};

try {
  const siteUrl = new URL(config.site.url);
  if (siteUrl.protocol !== "https:" || siteUrl.pathname !== "/") fail("La URL canónica debe usar HTTPS y no incluir una ruta.");
} catch { fail("La URL canónica no es válida."); }
if (config.site.domainOwnershipConfirmed !== true) fail("Confirma la propiedad y DNS del dominio canónico.");
if (config.audience?.scope !== "global-spanish" || config.audience?.defaultLocale !== "es") fail("La publicación debe conservar el alcance global en español.");
if (config.audience?.countryRulesAreIsolated !== true) fail("Las reglas de país deben permanecer aisladas.");
for (const country of countries) {
  if (!config.audience?.v1Countries?.includes(country)) fail(`País ${country}: falta incluirlo en v1Countries.`);
  if (!config.audience?.activeRuleCountries?.includes(country)) fail(`País ${country}: falta incluirlo en activeRuleCountries.`);
  const review = config.ruleReviews?.[country];
  if (!review) { fail(`País ${country}: falta ruleReviews.${country}.`); continue; }
  for (const field of ["approved", "officialSourcesVerified", "goldenCasesPassed", "automatedTestsPassed"]) {
    if (review[field] !== true) fail(`País ${country}: ruleReviews.${country}.${field} debe ser true.`);
  }
  if (typeof review.ruleSetId !== "string" || !review.ruleSetId || /DRAFT/i.test(review.ruleSetId)) fail(`País ${country}: ruleSetId ausente o en borrador.`);
  if (!countryRules.includes(`code: "${country}"`)) fail(`País ${country}: no existe un Rule Pack independiente.`);
  if (!countryData.includes(`code: "${country}"`)) fail(`País ${country}: falta la página de zona.`);
  if (!countryData.includes(vacationToolPaths[country])) fail(`País ${country}: falta enlazar su herramienta ejecutable.`);
}
if (config.pricing?.currency !== "USD" || config.pricing?.interval !== "month" || config.pricing?.plans?.gratis !== 0 || config.pricing?.plans?.profesional !== 15 || config.pricing?.plans?.despacho !== 29) fail("Mantén los precios: Gratis 0, Profesional 15 y Despacho 29 USD al mes.");
requireText(config.legal?.responsibleName, "Completa la identidad del responsable.");
requireText(config.legal?.responsibleAddress, "Completa el domicilio del responsable.", 10);
for (const field of ["privacyEmail", "supportEmail"]) {
  requireText(config.legal?.[field], `Completa el correo legal ${field}.`, 6);
  if (config.legal?.[field] && !/^\S+@\S+\.\S+$/.test(config.legal[field])) fail(`El correo legal ${field} no tiene un formato válido.`);
}
const legalReview = config.legalReview;
for (const field of ["internalReviewed", "officialSourcesChecked", "privacyReviewed", "termsReviewed", "billingTermsReviewed"]) {
  if (legalReview?.[field] !== true) fail(`Revisión legal interna: ${field} debe ser true.`);
}
if (config.content?.globalSpanishReviewed !== true) fail("Falta la revisión común en español neutro.");
for (const country of countries) if (config.content?.countryReviews?.[country] !== true) fail(`País ${country}: falta revisión editorial específica.`);
if (typeof config.analytics?.enabled !== "boolean") fail("Define si la analítica está activada.");
if (config.analytics?.enabled && config.analytics.reviewed !== true) fail("La analítica activada necesita revisión de privacidad y red.");
if (config.v1?.enabled !== true) fail("La cuenta V1 debe estar habilitada.");
if (config.v1?.authProvider !== "google" || config.v1?.databaseProvider !== "cloudflare-d1" || config.v1?.billingProvider !== "waffo-pancake") fail("La cuenta V1 debe documentar Google, D1 y Waffo Pancake.");
if (config.v1?.securityReviewed !== true) fail("Seguridad V1: falta revisión interna respaldada por pruebas.");
if (config.v1?.dataLifecycleTested !== true) fail("Ciclo de datos V1: falta probar exportación y eliminación.");
if (!/"WAFFO_PRICING_VERIFIED"\s*:\s*"true"/.test(wrangler)) fail("Waffo: verifica productos mensuales de 15 y 29 USD.");
if (!/"WAFFO_CHECKOUT_SPANISH_VERIFIED"\s*:\s*"true"/.test(wrangler)) fail("Waffo: confirma Checkout en español.");
if (/REPLACE_WITH_D1_DATABASE_ID|REPLACE_WITH_WAFFO_(?:STORE|PRODUCT)_ID/.test(wrangler)) fail("Sustituye identificadores pendientes de D1 y Waffo.");
if (/"WAFFO_ENVIRONMENT"\s*:\s*"test"/.test(wrangler)) fail("Waffo debe estar en prod.");
if (commercial) {
  if (config.v1?.paymentFlowTested !== true) fail("Operación comercial pendiente: completa Checkout, webhook, acceso y cancelación en Waffo.");
}
if (config.ruleSet?.status !== "approved" || typeof config.ruleSet?.id !== "string" || /DRAFT/i.test(config.ruleSet.id)) fail("La regla raíz debe tener una identificación aprobada sin DRAFT.");
if (!(await exists("src/pages/[country]/calculadora-vacaciones.astro"))) fail("Falta la ruta ejecutable de calculadora de vacaciones por país.");

// V3 tools require their own approval; do not inherit existing V1 flags.
const v3 = JSON.parse(await readFile(path.join(root,"src/config/v3-tool-rules.json"),"utf8"));
const reviewDate=v3.releaseReferenceDate??new Date().toISOString().slice(0,10);
for (const error of auditRegistry(v3,reviewDate)) fail(error);
for (const error of auditOperationCoverage(v3,reviewDate)) fail(error);
if(v3Complete||v3.tools.some(t=>t.enabled))for(const error of await verifyEngineSnapshot(root))fail(error);
let publicPlan=[];
try{publicPlan=planPublicRoutes({registry:v3,metadata:JSON.parse(await readFile(path.join(root,"src/config/content-metadata.json"),"utf8")),packet:JSON.parse(await readFile(path.join(root,"docs/review/v5-operation-review.json"),"utf8")),date:reviewDate});}catch(error){fail(error.message);}
if(!(await exists("src/dev/V6PublicToolPage.astro")))fail("Falta la entrada compartida V3.");
for (const tool of v3.tools) {
  if(v3Complete && !tool.enabled) fail("Expansión V3 pendiente: " + tool.id + " no habilitada.");
  const paths = [`src/pages/${tool.country}/${tool.slug}.astro`,`src/pages/${tool.country}/${tool.slug}/index.astro`,
    `src/pages/[country]/${tool.slug}.astro`,`src/pages/[country]/${tool.slug}/index.astro`];
  const actual = (await Promise.all(paths.map(exists))).some(Boolean);
  if (!tool.enabled && actual) fail("Ruta V3 sin aprobación: " + tool.id);
  if (actual) fail("Ruta V3 individual fuera del generador compartido: " + tool.id);
  if (tool.enabled && !publicPlan.some(p=>p.props.tool.id===tool.id)) fail("Falta ruta V3 habilitada: " + tool.id);
}
if (failures.length > 0) {
  console.error("Publicación bloqueada. Revisión interna V1:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log(v3Complete ? "Las doce rutas V3 superan el control de configuración; se requiere además build y evidencia de aceptación." : commercial
  ? "Configuración comercial aprobada por la revisión interna V1."
  : "Configuración de publicación pública aprobada por la revisión interna V1.");
