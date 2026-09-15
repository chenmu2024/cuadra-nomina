# Revisión técnica de seguridad V1

Fecha: 2026-09-15. Esta es una autoevaluación técnica, no sustituye la revisión independiente previa al cobro.

## Superficie y controles

| Riesgo | Control implementado | Evidencia local |
|---|---|---|
| Acceso cruzado entre empresas | Cada consulta de producto exige sesión y membresía comprobada en D1 | Un segundo usuario recibió HTTP 403 y ninguna fila |
| CSRF en escrituras | Los métodos mutables exigen `Origin` exactamente igual al origen de la solicitud | Una escritura sin `Origin` recibió HTTP 403 |
| Manipulación de factores | El Worker recalcula con la regla versionada; no acepta factor o SBC del cliente | El caso 250/15/12/25 produjo 1.0493 y 262.33 |
| Fórmulas en CSV | La exportación usa el escape común del proyecto | La referencia `=1+1` se exportó como `'=1+1` |
| Exceso de recursos | Límite de 32 KB de bytes efectivamente recibidos, incluso sin `Content-Length`; cuotas finitas por plan y paginación | Pruebas de 32 KB exactos, 32 KB + 1 byte y UTF-8 multibyte en `src/worker/api.test.ts`; Gratis bloqueó historial con HTTP 402 y una segunda empresa con HTTP 403 |
| Robo o abuso de sesión | Better Auth administra cookies y sesiones; el Worker no implementa contraseñas propias | El inicio anónimo de OAuth en producción devuelve Google como destino y `https://cuadranomina.com/api/auth/callback/google` como callback; falta completar una sesión real |
| Webhook falsificado | El SDK oficial de Waffo Pancake valida la firma; además se comprueban tienda, entorno e idempotencia antes de cambiar permisos | Falta prueba con la tienda y claves reales en modo de prueba |
| Pérdida de control de datos | Exportación CSV, eliminación de datos creados y cierre de cuenta | El cierre eliminó usuario, empresa sin miembros, cálculos y recordatorios; una suscripción activa bloqueó el cierre |
| Fuga del Excel | XLSX/CSV continúa procesándose en el navegador | Falta repetir inspección de red en producción |
| Datos sensibles en auditoría | Auditoría guarda acción, usuario, empresa, tipo, identificador y fecha; no guarda salario ni contenido | Revisado en la migración `0002_v1_product.sql` |

## Decisiones defensivas

- Google es el único acceso de producción previsto; la recuperación de identidad queda en el proveedor.
- El modo email/contraseña existe únicamente con `ALLOW_PASSWORD_AUTH=true` para pruebas locales y no se documenta como secreto de producción.
- Una cuenta con suscripción activa no puede eliminarse hasta cancelarla.
- El propietario no puede cerrar su cuenta si dejaría una empresa compartida sin propietario.
- Gratis puede crear una empresa, pero no guardar cálculos ni recordatorios en la nube.
- Las páginas SEO no pasan por el Worker salvo cuando no existe un activo; `/api/*` sí se ejecuta primero.

## Pendientes externos obligatorios

- Revisión independiente de configuración, permisos y registros.
- Prueba completa de Google OAuth en el dominio real.
- Prueba completa de Waffo Pancake en modo de prueba, incluidos reintentos e idempotencia del webhook.
- Definir conservación, respaldo, incidentes, IVA, facturación y reembolsos.
- Repetir pruebas de aislamiento y panel de red en producción.
