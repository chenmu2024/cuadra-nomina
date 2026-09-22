# Lista de salida a producción

La aplicación técnica puede compilarse y probarse y el sitio ya responde en el dominio público. V1 cubre simultáneamente los seis países fijados; la puerta interna exige evidencia verificable y no inventa firmas externas.

Los campos de decisión se registran en `src/config/release.json`. `npm run public-release-check` protege la publicación pública y `npm run commercial-release-check` añade la evidencia del ciclo de pago real. Los despliegues y la CI ejecutan la puerta comercial; los apartados posteriores documentan garantías de seguimiento y no vuelven a bloquear una publicación ya aprobada.

## Revisión interna y contenido

Usar `docs/INTERNAL_RULE_REVIEW.md`, `docs/INTERNAL_LEGAL_REVIEW.md` y `docs/GLOBAL_V1_COUNTRY_MATRIX.md`. `docs/PROFESSIONAL_REVIEW_RECORD.md` queda como registro opcional, no como requisito.

- [x] Revisión interna asistida por IA de cada Rule Pack, con fuente, implementación, casos dorados y pruebas.
- [x] Revisión del contenido común en español neutro y revisión local de los seis países.
- [x] Retirar `DRAFT` únicamente mediante una nueva versión de regla y nuevas pruebas.
- [ ] Revisión externa profesional opcional, si se desea como señal adicional.

## Garantías posteriores al lanzamiento

Estas comprobaciones requieren observación humana o coordinación externa. Son importantes para la operación continua, pero no se presentan como falsos bloqueadores automatizados de la publicación comercial.

- [x] Nombre del responsable y correos de contacto/privacidad y soporte.
- [x] País de operación del responsable: República Popular China.
- [ ] Confirmar en la revisión legal si debe publicarse la identidad de la persona física o una dirección postal completa según los mercados activados.
- [x] Aviso de privacidad y proveedores reales documentados en revisión interna.
- [ ] Revisión del panel de red que confirme que XLSX/CSV no sale del dispositivo.
- [ ] Canal Beta con consentimiento, limitación de solicitudes y protección contra bots.
- [ ] Política de conservación e incidentes para los datos de contacto.
- [x] Revisión de seguridad V1: sesión, CSRF, límites, aislamiento entre empresas y ausencia de datos sensibles en auditoría.
- [x] Pruebas del ciclo de datos: guardar, exportar y eliminar datos del producto.

## Cuenta y cobro

- [x] Precios base mensuales definidos: Gratis 0, Profesional 15 y Despacho 29 USD.
- [x] D1 creada y su identificador configurado en `wrangler.jsonc`.
- [x] Esquema base de `0001_auth.sql` y `0002_v1_product.sql` presente en producción; registro de migraciones comprobado el 15 de septiembre de 2026.
- [x] `0003_country_calculations.sql` aplicado en producción el 20 de septiembre de 2026 para historial y recordatorios multipaís.
- [x] `0006_comparison_workflow.sql` aplicado en producción el 21 de septiembre de 2026; crea de forma aditiva los perfiles y resúmenes de comparación.
- [x] `0007_factor_run_dates.sql` aplicado en producción el 21 de septiembre de 2026; añade de forma aditiva las fechas y la trazabilidad del año inferido para los nuevos cálculos de Factor IMSS.
- [x] Tres secretos de producción para Better Auth y Google OAuth presentes en el Worker; inicio, sesión y cierre de sesión comprobados con una cuenta real.
- [x] Guardar la clave privada de producción de Waffo Pancake únicamente como secreto cifrado del Worker.
- [x] Crear tienda y productos de suscripción Profesional y Despacho en Waffo Pancake.
- [x] Verificar en Waffo Pancake que ambos productos sean suscripciones mensuales de 15 y 29 USD; `WAFFO_PRICING_VERIFIED` está en `true`.
- [x] Confirmar el idioma español de la página de pago alojada; `WAFFO_CHECKOUT_SPANISH_VERIFIED` está en `true`.
- [x] Registrar `https://cuadranomina.com/api/v1/billing/webhook` para los eventos de suscripción en producción.
- [x] Configurar el retorno de ambos productos a `https://cuadranomina.com/cuenta/?billing=return`.
- [x] Probar Checkout, webhook firmado, activación de plan, portal del consumidor y cancelación con una operación controlada. La evidencia quedó registrada en `paymentFlowTested` tras completar el ciclo real.
- [ ] Revisar periódicamente la cuenta de cobro y la política de reembolsos de Waffo Pancake.
- [ ] Confirmar periódicamente que la tienda, el Checkout y el portal mantienen condiciones vigentes de cancelación y reembolso, y que el soporte puede tramitar solicitudes y reclamaciones en español.
- [ ] Verificar que una sesión no puede consultar ni modificar empresas ajenas.

## GitHub y Cloudflare

- [x] Dominio `cuadranomina.com` adquirido; nameservers y registros MX en Cloudflare.
- [x] Git configurado, repositorio creado en GitHub y `origin/main` conectado.
- [ ] Conectar el repositorio en Cloudflare Workers Builds.
- [ ] Build command: `npm run release:build`.
- [ ] Deploy command: `npm run deploy`.
- [x] Confirmar el nombre del Worker en `wrangler.jsonc` (`cuadranomina`).
- [x] Configurar dominio canónico y redirección única entre `www` y el dominio raíz.
- [x] Verificar HTTPS, 404, `_headers`, canonical con barra final, sitemap y descargas en producción.
- [x] Ejecutar `npx wrangler deploy --dry-run`; `npm run deploy:dry-run` continúa protegido por la puerta de revisión humana.

## Google Search

- [x] Verificar el dominio en Search Console mediante DNS de Cloudflare.
- [x] Enviar `https://cuadranomina.com/sitemap-index.xml` (confirmado por la persona operadora); observar la aceptación y cobertura sigue pendiente.
- [ ] Inspeccionar las cinco páginas objetivo y confirmar el HTML renderizado.
- [ ] Validar datos estructurados y Core Web Vitals.
- [ ] No declarar `SoftwareApplication` o `WebApplication` hasta disponer de una oferta visible y reseñas auténticas que cumplan los requisitos de Google.
- [ ] Registrar consultas reales y conversiones sin salarios, fechas, referencias ni nombres de archivo.

## Bing, Cloudflare y recuperación generativa

- [x] Confirmar por HTTP que `Googlebot`, `bingbot` y `OAI-SearchBot` reciben `200` en la portada de producción.
- [ ] Importar o verificar el dominio en Bing Webmaster Tools y enviar el Sitemap.
- [ ] Activar Crawler Hints en Cloudflare y comprobar IndexNow en Bing Webmaster Tools.
- [ ] Revisar Security Events y AI Crawl Control antes de crear cualquier excepción de bot.
- [ ] Seguir `docs/SEO_GEO_OPERATIONS.md` y no declarar indexación o impresiones sin evidencia de la consola.

## Analítica y rendimiento

- [ ] Seguir `docs/ANALYTICS_AND_WEB_VITALS.md` y mantener `analytics.enabled: false` hasta completar la revisión.
- [ ] Configurar en Zaraz únicamente los eventos y propiedades permitidos.
- [ ] Confirmar en el panel de red que no se transmiten entradas de calculadora ni contenido de archivos.
- [ ] Revisar LCP, INP y CLS por plantilla al percentil 75 cuando exista una muestra suficiente.

