# Runbook operativo

Este documento cubre la operación de producción de CuadraNómina. No sustituye las condiciones de Waffo Pancake, Google o Cloudflare, ni autoriza cambios sin una copia verificable de los datos.

## Principios de respuesta

1. Registrar fecha, hora UTC, versión de Worker, síntoma y alcance sin copiar salarios, archivos, referencias de personas, correos completos ni claves en tickets o registros.
2. Priorizar la integridad de datos: no ejecutar SQL destructivo, restauraciones ni cambios de esquema como primer paso.
3. Separar un incidente de datos, autenticación o cobro de un problema visual del sitio. Solo los endpoints `/api/*` requieren el Worker y D1.
4. Informar a la persona afectada por `support@cuadranomina.com` cuando una incidencia pueda afectar su acceso o sus datos.

## Incidencia de D1 o datos de cuenta

1. Confirmar el estado de Cloudflare y la versión actualmente desplegada antes de cambiar nada.
2. Comprobar si el fallo afecta a una sola cuenta, una empresa o a todas las solicitudes autenticadas.
3. Exportar una copia de respaldo de D1 antes de cualquier corrección manual. Conservarla en una ubicación cifrada y con acceso restringido.
4. Validar una recuperación sobre una base aislada con cuentas de prueba antes de redirigir producción. No restaurar una copia sobre producción sin esa validación.
5. Documentar la versión de migración aplicada, las consultas usadas y el resultado de la comprobación. Si se corrige una inconsistencia de una cuenta, verificar también pertenencia a empresa y eventos de auditoría.

## Webhook o suscripción de Waffo Pancake

1. Revisar en Waffo Pancake el estado y la entrega del evento; Waffo es la fuente de verdad para cobros, reintentos, cancelación y reactivación.
2. Revisar los registros del Worker usando el identificador del evento o pedido, sin almacenar cuerpos de webhook, datos de pago ni claves.
3. Confirmar que el evento corresponde a la tienda y el entorno de producción configurados antes de corregir cualquier registro.
4. No elevar ni reducir manualmente un plan solo por una captura de pantalla. Si hace falta una corrección, conservar la evidencia del evento y crear una nota de auditoría.
5. Si los webhooks están interrumpidos, informar a clientes afectados, mantener el acceso solo según el último estado confirmado y reanudar la verificación firmada antes de procesar eventos pendientes.

## Rotación de secretos

### Google OAuth

1. Crear una credencial de reemplazo en Google Cloud y conservar los orígenes y callback de producción aprobados.
2. Actualizar primero el secreto en Cloudflare, desplegar y comprobar un inicio y cierre de sesión reales con una cuenta de prueba.
3. Revocar la credencial anterior únicamente cuando la nueva haya quedado confirmada.

### Waffo Pancake

1. Crear o solicitar una clave de reemplazo siguiendo el panel de Waffo Pancake.
2. Guardarla únicamente como Secret de Cloudflare; nunca en Git, documentación, capturas o respuestas de soporte.
3. Desplegar, comprobar la creación de Checkout sin realizar un cobro no autorizado y verificar la firma de un webhook controlado.
4. Revocar la clave anterior después de la validación.

## Despliegue y reversión

1. Ejecutar `npm run quality` y `npm run commercial-release-check` antes de publicar.
2. Revisar las migraciones pendientes. Un rollback de Worker no revierte automáticamente una migración D1.
3. Publicar con Wrangler y registrar el identificador de versión de Cloudflare.
4. Si aparece una regresión, usar la versión anterior con `wrangler rollback` después de confirmar que es compatible con el esquema D1 actual.
5. Verificar en producción las páginas públicas afectadas y el endpoint autenticado pertinente antes de comunicar que el incidente se resolvió.

## Reporte de datos o acceso indebido

1. Pedir a la persona usuaria una hora aproximada, la empresa afectada y una descripción; no solicitar Excel, datos salariales ni identificadores personales salvo que sea estrictamente necesario y exista un canal aprobado.
2. Revisar membresía, eventos de auditoría y respuesta del endpoint afectado con el principio de mínimo acceso.
3. Si existe indicio de exposición, contener el acceso, conservar evidencia técnica mínima y evaluar notificaciones aplicables antes de borrar registros.
4. Registrar causa, alcance, corrección y medidas preventivas sin incluir información personal en el documento del incidente.

## Límites operativos actuales

- Checkout: 5 solicitudes por persona cada 5 minutos.
- Exportación CSV: 10 solicitudes por persona por minuto.
- Guardar cálculos y seguimientos: 60 solicitudes por persona por minuto para cada operación.
- Las respuestas que superen esos límites devuelven `429`; no deben reintentarse automáticamente en bucle.
