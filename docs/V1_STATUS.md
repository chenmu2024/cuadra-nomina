# Estado de V1

Fecha de corte: 2026-09-15

## Implementado

- [x] Núcleo global en español separado de las reglas de México, España, Colombia, Argentina, Perú y Chile.
- [x] HTML SEO estático separado del área privada.
- [x] Worker selectivo para `/api/*` y activos estáticos directos.
- [x] Esquema D1 versionado y migraciones reproducibles.
- [x] Better Auth con Google OAuth, sesiones, cierre de cuenta y límites de solicitud.
- [x] Empresas, miembros y comprobación de acceso en el servidor.
- [x] Planes Gratis, Profesional y Despacho con límites finitos.
- [x] Waffo Pancake: Checkout autenticado, suscripciones, webhook firmado e idempotente y portal del consumidor.
- [x] Historial con recálculo de servidor y versión de regla.
- [x] Recordatorios de aniversario dentro de la cuenta.
- [x] Exportación segura y eliminación de datos del producto.
- [x] Auditoría sin entradas de calculadora ni contenido de archivos.
- [x] Protección CSRF y prueba local de aislamiento entre empresas.

## Requiere cuentas o evidencia externa

- [x] Identificador de la base D1 de producción configurado en `wrangler.jsonc`.
- [x] Secretos de Google OAuth presentes en el Worker; el inicio anónimo dirige a Google con el callback de producción correcto. Falta probar el inicio y cierre de sesión con una cuenta real.
- [x] Tienda, productos, secreto de producción, precios, idioma, retorno y webhook de Waffo Pancake configurados; falta la prueba integral con una cuenta real sin completar un cargo.
- [x] Dominio `cuadranomina.com`, DNS y correo entrante en Cloudflare.
- [ ] Revisión independiente de seguridad y privacidad.
- [ ] Responsable legal, profesional revisor y versión de reglas aprobada.
- [ ] Configuración y verificación de Search Console; no consta evidencia de propiedad ni envío del sitemap.

El 15 de septiembre de 2026 se comparó el esquema remoto de D1 con ambas migraciones (28 sentencias coincidentes), se hizo una copia SQL fuera del repositorio y se reparó únicamente el registro `d1_migrations`. Wrangler informa ahora que no hay migraciones pendientes. La base estaba vacía de usuarios y datos de producto al realizar esta operación.

El código no convierte estos pendientes en valores ficticios. `npm run release:check` mantiene bloqueado el despliegue de lanzamiento mediante `npm run deploy` hasta cerrarlos; una actualización puntual del sitio ya público no equivale a aprobar V1.

