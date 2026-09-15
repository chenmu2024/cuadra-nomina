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

- [ ] Identificador de la base D1 de producción.
- [ ] Credenciales de Google OAuth para el dominio real.
- [ ] Tienda, productos, secretos y prueba integral de Waffo Pancake.
- [x] Dominio `cuadranomina.com`, DNS y correo entrante en Cloudflare.
- [ ] Revisión independiente de seguridad y privacidad.
- [ ] Responsable legal, profesional revisor y versión de reglas aprobada.
- [ ] Configuración y verificación de Search Console.

El código no convierte estos pendientes en valores ficticios. `npm run release:check` mantiene bloqueado el despliegue real hasta cerrarlos.
