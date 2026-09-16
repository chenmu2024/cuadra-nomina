# Lista de salida a producción

La aplicación técnica puede compilarse y probarse y el sitio ya responde en el dominio público, pero declarar V1 aprobado requiere cerrar estos puntos sin inventar información.

Los campos de decisión se registran en `src/config/release.json`. `npm run release:check` falla mientras exista cualquier pendiente; `npm run deploy` ejecuta esa comprobación antes de subir archivos.

## Evidencia profesional y contenido

Usar `docs/LEGAL_AND_MX_SOURCE_AUDIT.md` como comprobación documental interna y `docs/PROFESSIONAL_REVIEW_RECORD.md` para documentar la revisión externa sin inventar nombres, credenciales ni aprobaciones.

- [ ] Revisión escrita de la fórmula, denominador 365, año de servicio, redondeo y aniversarios por un profesional en México.
- [ ] Nombre y credenciales del revisor autorizados para publicación.
- [ ] Casos dorados firmados o confirmados por escrito.
- [ ] Revisión del contenido común en español neutro y revisión local específica para cada zona por país.
- [ ] Retirar `DRAFT` únicamente mediante una nueva versión de regla y nuevas pruebas.
- [ ] Confirmar que `/metodologia-editorial/` muestra al responsable y revisor reales y ya no contiene `noindex`.

## Privacidad y operación

- [x] Nombre del responsable y correos de contacto/privacidad y soporte.
- [x] País de operación del responsable: República Popular China.
- [ ] Confirmar en la revisión legal si debe publicarse la identidad de la persona física o una dirección postal completa según los mercados activados.
- [ ] Aviso de privacidad revisado y proveedores reales documentados.
- [ ] Revisión del panel de red que confirme que XLSX/CSV no sale del dispositivo.
- [ ] Canal Beta con consentimiento, limitación de solicitudes y protección contra bots.
- [ ] Política de conservación e incidentes para los datos de contacto.
- [ ] Revisión de seguridad V1: sesión, CSRF, límites, aislamiento entre empresas y ausencia de datos sensibles en auditoría.
- [ ] Prueba del ciclo de datos: guardar, exportar, eliminar datos del producto y cerrar cuenta.

## Cuenta V1 y cobro

- [x] Precios base mensuales definidos: Gratis 0, Profesional 15 y Despacho 29 USD.
- [x] D1 creada y su identificador configurado en `wrangler.jsonc`.
- [x] Esquema de `0001_auth.sql` y `0002_v1_product.sql` presente en producción; registro de migraciones comprobado el 15 de septiembre de 2026.
- [x] Tres secretos de producción para Better Auth y Google OAuth presentes en el Worker; falta probar el flujo de inicio y cierre de sesión con una cuenta real.
- [x] Guardar la clave privada de producción de Waffo Pancake únicamente como secreto cifrado del Worker.
- [x] Crear tienda y productos de suscripción Profesional y Despacho en Waffo Pancake.
- [x] Verificar en Waffo Pancake que ambos productos sean suscripciones mensuales de 15 y 29 USD; `WAFFO_PRICING_VERIFIED` está en `true`.
- [x] Confirmar el idioma español de la página de pago alojada; `WAFFO_CHECKOUT_SPANISH_VERIFIED` está en `true`.
- [x] Registrar `https://cuadranomina.com/api/v1/billing/webhook` para los eventos de suscripción en producción.
- [x] Configurar el retorno de ambos productos a `https://cuadranomina.com/cuenta/`.
- [ ] Probar Checkout, webhook firmado, reintentos, cancelación y portal del consumidor en modo de prueba.
- [ ] Completar la revisión de comercio, cuenta de cobro y política de reembolsos de Waffo Pancake antes de aceptar dinero real.
- [ ] Confirmar que la tienda y el Checkout de Waffo mantienen los plazos de cancelación y solicitud de reembolso publicados en `/terminos/`, y que el soporte puede tramitar solicitudes y reclamaciones en español.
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

- [ ] Verificar el dominio en Search Console.
- [ ] Enviar `https://cuadranomina.com/sitemap-index.xml`.
- [ ] Inspeccionar las cinco páginas objetivo y confirmar el HTML renderizado.
- [ ] Validar datos estructurados y Core Web Vitals.
- [ ] No volver a declarar `SoftwareApplication` hasta disponer de una oferta real y reseñas auténticas que cumplan los requisitos de Google.
- [ ] Registrar consultas reales y conversiones sin salarios, fechas, referencias ni nombres de archivo.

## Analítica y rendimiento

- [ ] Seguir `docs/ANALYTICS_AND_WEB_VITALS.md` y mantener `analytics.enabled: false` hasta completar la revisión.
- [ ] Configurar en Zaraz únicamente los eventos y propiedades permitidos.
- [ ] Confirmar en el panel de red que no se transmiten entradas de calculadora ni contenido de archivos.
- [ ] Revisar LCP, INP y CLS por plantilla al percentil 75 cuando exista una muestra suficiente.

