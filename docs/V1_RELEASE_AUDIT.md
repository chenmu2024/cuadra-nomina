# Auditoría interna de publicación V1

Fecha: 17 de septiembre de 2026. Alcance fijo: México, España, Colombia, Argentina, Perú y Chile.

## Evidencia ejecutada

- `npm run check`: sin errores Astro/TypeScript.
- `npm test`: pruebas unitarias y de Worker, incluyendo aislamiento de empresa, autenticación, CSRF, límites de payload, facturación, exportación/eliminación y Rule Packs de seis países.
- `npm run build`: generación estática y verificación de artefactos.
- `npm run quality`: reúne las tres comprobaciones anteriores.
- `npx wrangler deploy --dry-run`: bindings y variables de producción válidos.
- Producción: HTTPS, canonical, sitemap, robots, 404, endpoint bootstrap y webhook sin firma (401) verificados previamente.

## Operaciones que siguen requiriendo acción real

La prueba de punta a punta de pago no se marca como realizada sin completar en Waffo un ciclo controlado de Checkout, webhook, acceso y cancelación. No se usa una tarjeta real ni se inventa un evento. La cuenta Google OAuth y la eliminación de datos deben comprobarse también con una cuenta de prueba antes de retirar el bloqueo operativo.

## Decisión

El código y la revisión interna de seis países están preparados para V1. El único bloqueo de publicación automática que puede quedar es la operación real de pago/cancelación y cualquier comprobación de cuenta que el operador deba ejecutar en los paneles externos.

## Apertura pública del 20 de septiembre de 2026

- Versión de Cloudflare Worker: `5bbc7b81-a7bb-44dd-a704-dcbbc555af59`.
- Commit publicado en GitHub: `d840d3cd7a2710892aff2f0b44c04dd44d68311c`.
- Inicio, comparador, cuenta, seis portadas de país, seis calculadoras de vacaciones, `robots.txt` y sitemap respondieron con estado 200.
- `www.cuadranomina.com` redirigió de forma permanente al dominio canónico `https://cuadranomina.com/`.
- Se comprobaron en producción idioma español, separación visible por país, precios de 0/15/29 USD y botones de acceso a cuenta desde los tres planes.
- La respuesta de producción incluyó CSP, HSTS, protección contra inclusión en marcos, política de referencia y bloqueo de detección de tipos.
- La auditoría visual cubrió inicio, cuenta y calculadora de España. No se observó texto chino perteneciente al sitio; la etiqueta china del selector de fecha procede de la interfaz local del navegador.
- La medición cuantitativa de Core Web Vitals queda como mejora no bloqueante porque el entorno de auditoría no dispone del servidor Chrome DevTools MCP.

La apertura pública no cambia `paymentFlowTested` a `true`: el alta, cobro, webhook, concesión de acceso y cancelación deben verificarse con una operación real controlada antes de declarar validado el V1 comercial completo.

## Optimización multipaís del 20 de septiembre de 2026

- Versión de Cloudflare Worker: `046a0e62-f8e0-4c54-810e-bc4193afff28`.
- El nombre público se normalizó como `CuadraNómina`; el dominio canónico sigue siendo `https://cuadranomina.com/`.
- La regla mexicana `MX-LFT-LSS-2026-09-2` amplía la escala legal hasta el año de servicio 100 y prueba expresamente los años 36, 40, 41, 50 y 100.
- El Sitemap usa la revisión interna vigente y contiene 22 URL, incluidas metodología editorial, errores de Factor IMSS y modificación por aniversario.
- Cada calculadora de vacaciones enlaza la fuente oficial específica de su Rule Pack, no las fuentes generales de la portada del país.
- La portada presenta herramientas de los seis países con el mismo nivel visual; México conserva su herramienta adicional de Factor IMSS dentro de su módulo.
- D1 recibió la migración aditiva `0003_country_calculations.sql`. La cuenta puede guardar vacaciones y recordatorios por país sin alterar los registros históricos de Factor IMSS.
- Auditoría visual: inicio, calculadora de España y entrada de cuenta se mostraron estables en una ventana estrecha, con jerarquía legible, botones visibles y marca consistente.
- Verificación técnica: 0 diagnósticos de Astro/TypeScript, 80 pruebas automatizadas y 26 páginas construidas.

Límites de la auditoría visual: la pantalla posterior al inicio de sesión no se capturó porque requiere una sesión real de Google; el cobro y la cancelación siguen sin marcarse como probados.

## Corrección de reglas y puerta comercial del 20 de septiembre de 2026

- Versión de Cloudflare Worker publicada: `76bbef56-8870-4d81-aede-064b6cfdccc0`.
- D1 recibió la migración aditiva `0004_organization_default_country.sql`; no quedaron migraciones pendientes.
- La apertura de Checkout requiere credenciales de producción y verificaciones de precio e idioma. La recepción de webhooks usa el mismo límite de credenciales y firma.
- Argentina usa `AR-LCT-2026-09-2`: la antigüedad se calcula al 31 de diciembre del año indicado en la consulta.
- Chile usa `CL-CT-2026-09-2`: admite de 0 a 10 años anteriores reconocidos para el feriado progresivo; no verifica certificados ni la excepción de zona austral.
- Perú conserva una referencia anual de 30 días, pero la interfaz y la fuente declaran que la jornada y el récord vacacional deben validarse por separado.
- Las organizaciones guardan un país predeterminado, usado al abrir cálculos y recordatorios sin impedir que cada registro elija otro país.
- La verificación de publicación pública se separó de la comercial. La comprobación comercial seguirá fallando hasta completar un ciclo real controlado de Checkout, webhook, acceso y cancelación; el indicador `paymentFlowTested` no se actualiza mediante pruebas automatizadas.
