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
