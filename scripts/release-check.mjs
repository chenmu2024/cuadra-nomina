import { readFile } from "node:fs/promises";
import path from "node:path";

const configPath = path.join(process.cwd(), "src", "config", "release.json");
const config = JSON.parse(await readFile(configPath, "utf8"));
const wrangler = await readFile(path.join(process.cwd(), "wrangler.jsonc"), "utf8");
const failures = [];

const requireText = (value, label, minimum = 3) => {
  if (typeof value !== "string" || value.trim().length < minimum) failures.push(label);
};

try {
  const siteUrl = new URL(config.site.url);
  if (siteUrl.protocol !== "https:" || siteUrl.pathname !== "/") {
    failures.push("La URL canónica debe usar HTTPS y no incluir una ruta.");
  }
} catch {
  failures.push("La URL canónica no es válida.");
}

if (config.site.domainOwnershipConfirmed !== true) failures.push("Confirma la propiedad y DNS del dominio canónico.");
if (config.audience?.scope !== "global-spanish" || config.audience?.defaultLocale !== "es") {
  failures.push("La publicación debe conservar el alcance global en español y el español neutro como idioma común.");
}
const requiredCountrySections = ["mx", "es", "co", "ar", "pe", "cl"];
if (
  config.audience?.countryRulesAreIsolated !== true
  || !Array.isArray(config.audience?.countrySections)
  || requiredCountrySections.some((country) => !config.audience.countrySections.includes(country))
) {
  failures.push("Mantén aisladas las reglas y zonas de México, España, Colombia, Argentina, Perú y Chile.");
}
if (
  config.pricing?.currency !== "USD"
  || config.pricing?.interval !== "month"
  || config.pricing?.plans?.gratis !== 0
  || config.pricing?.plans?.profesional !== 15
  || config.pricing?.plans?.despacho !== 29
) failures.push("Mantén los precios acordados: Gratis 0, Profesional 15 y Despacho 29 USD al mes.");
requireText(config.legal.responsibleName, "Completa la identidad legal del responsable.");
requireText(config.legal.responsibleAddress, "Completa el domicilio del responsable.", 10);
requireText(config.legal.privacyEmail, "Completa el correo para ejercer derechos de privacidad.", 6);
if (config.legal.privacyEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(config.legal.privacyEmail)) {
  failures.push("El correo de privacidad no tiene un formato válido.");
}
requireText(config.legal.supportEmail, "Completa el correo de soporte.", 6);
if (config.legal.supportEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(config.legal.supportEmail)) {
  failures.push("El correo de soporte no tiene un formato válido.");
}
if (config.legal.reviewed !== true) failures.push("Falta la revisión legal del aviso de privacidad y los términos.");
if (config.professionalReview.approved !== true) failures.push("Falta la aprobación profesional de las reglas y casos dorados.");
requireText(config.professionalReview.reviewerName, "Completa el nombre autorizado del revisor profesional.");
requireText(config.professionalReview.credentials, "Completa las credenciales autorizadas del revisor profesional.");
requireText(config.professionalReview.reviewedAt, "Completa la fecha de revisión profesional.", 10);
if (config.content.globalSpanishReviewed !== true) failures.push("Falta la revisión del contenido común en español neutro.");
for (const country of requiredCountrySections) {
  if (config.content.countryReviews?.[country] !== true) {
    failures.push(`Falta la revisión lingüística y editorial específica de /${country}/.`);
  }
}
if (typeof config.analytics?.enabled !== "boolean") failures.push("Define si la analítica está activada.");
if (config.analytics?.enabled) {
  if (config.analytics.provider !== "cloudflare-zaraz") failures.push("La analítica activada debe usar el proveedor documentado.");
  if (config.analytics.reviewed !== true) failures.push("Falta revisar la privacidad y la carga de red de la analítica.");
}
if (config.v1?.enabled !== true) failures.push("La cuenta V1 debe estar habilitada para esta publicación.");
if (config.v1?.authProvider !== "google") failures.push("La cuenta V1 debe documentar Google como proveedor de acceso.");
if (config.v1?.databaseProvider !== "cloudflare-d1") failures.push("La cuenta V1 debe documentar Cloudflare D1.");
if (config.v1?.billingProvider !== "waffo-pancake") failures.push("La cuenta V1 debe documentar Waffo Pancake.");
if (config.v1?.securityReviewed !== true) failures.push("Falta la revisión de seguridad y aislamiento entre empresas de V1.");
if (config.v1?.paymentFlowTested !== true) failures.push("Falta probar Checkout, webhook y cancelación en Waffo Pancake.");
if (!/"WAFFO_PRICING_VERIFIED"\s*:\s*"true"/.test(wrangler)) {
  failures.push("Verifica en Waffo Pancake los productos mensuales de 15 y 29 USD antes de habilitar el cobro.");
}
if (!/"WAFFO_CHECKOUT_SPANISH_VERIFIED"\s*:\s*"true"/.test(wrangler)) {
  failures.push("Confirma que el Checkout alojado de Waffo Pancake se muestra en español antes de habilitar el cobro.");
}
if (config.v1?.dataLifecycleTested !== true) failures.push("Falta probar exportación, eliminación y conservación de datos de V1.");
if (/REPLACE_WITH_D1_DATABASE_ID|REPLACE_WITH_WAFFO_(?:STORE|PRODUCT)_ID/.test(wrangler)) {
  failures.push("Sustituye los identificadores pendientes de D1 y Waffo Pancake en wrangler.jsonc.");
}
if (/"WAFFO_ENVIRONMENT"\s*:\s*"test"/.test(wrangler)) failures.push("Cambia Waffo Pancake a prod después de completar sus pruebas.");
if (config.ruleSet.status !== "approved") failures.push("La versión de reglas debe tener estado approved.");
if (typeof config.ruleSet.id !== "string" || /DRAFT/i.test(config.ruleSet.id)) {
  failures.push("Publica una nueva identificación de reglas sin la marca DRAFT.");
}

if (failures.length > 0) {
  console.error("Publicación bloqueada. Completa src/config/release.json:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log("Configuración de publicación aprobada.");
