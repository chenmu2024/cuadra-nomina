# Estado de V1

Fecha de corte: 2026-09-17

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
- [x] Rule Packs independientes y calculadora de vacaciones V1 para México, España, Colombia, Argentina, Perú y Chile.
- [x] Historial de cuenta preparado para guardar vacaciones de los seis países con país, herramienta, entrada, resultado y versión de regla; los cálculos anteriores de Factor IMSS siguen siendo compatibles.
- [x] Matriz de fuentes oficiales, casos dorados, límites y versiones por país.
- [x] Revisión legal y de reglas interna asistida por IA; no se declara certificación profesional externa.

## Requiere cuentas o evidencia externa

- [x] Identificador de la base D1 de producción configurado en `wrangler.jsonc`.
- [x] Secretos de Google OAuth presentes en el Worker; el inicio anónimo dirige a Google con el callback de producción correcto. Falta probar el inicio y cierre de sesión con una cuenta real.
- [x] Tienda, productos, secreto de producción, precios, idioma, retorno y webhook de Waffo Pancake configurados; falta la prueba integral con una cuenta real sin completar un cargo.
- [x] Dominio `cuadranomina.com`, DNS y correo entrante en Cloudflare.
- [x] Revisión técnica interna de seguridad, privacidad y ciclo de datos.
- [x] Responsable legal y seis versiones de reglas aprobadas internamente.
- [x] Propiedad del dominio verificada en Google Search Console mediante DNS de Cloudflare.
- [ ] Enviar `https://cuadranomina.com/sitemap-index.xml` y observar la cobertura; la verificación de propiedad no equivale a indexación.

El 15 de septiembre de 2026 se comparó el esquema remoto de D1 con las dos migraciones iniciales, se hizo una copia SQL fuera del repositorio y se reparó únicamente el registro `d1_migrations`. El 20 de septiembre se aplicó de forma aditiva `0003_country_calculations.sql` para el historial y los recordatorios multipaís; no elimina ni transforma registros anteriores.

El código no convierte estos pendientes en valores ficticios. `npm run release:check` mantiene bloqueado el despliegue final hasta completar el ciclo operativo real de Waffo y las comprobaciones de cuenta que requieran paneles externos; las firmas profesionales externas no son una condición de V1.
