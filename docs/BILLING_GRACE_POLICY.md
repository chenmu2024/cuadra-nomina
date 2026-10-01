# Gracia de pago pendiente

Política aprobada por el operador el 1 de octubre de 2026: 7 días completos
desde la primera recepción del episodio `past_due`. El plazo no se reinicia
con entregas repetidas o reintentos. Exactamente al vencimiento se aplican
los límites de Gratis; no se elimina historial, perfiles ni resúmenes.
Un webhook de recuperación restaura permisos y limpia el inicio de gracia.
Una nueva mora después de recuperarse inicia otro episodio.

La suscripción pendiente permanece visible y se administra desde el portal;
no se invita a abrir un segundo Checkout para la misma suscripción.

## Publicación

Aplicar `migrations/0008_billing_grace.sql` antes de desplegar el Worker.
El despliegue habitual del proyecto ya ejecuta las migraciones antes del deploy.
La migración es aditiva y no elimina datos. En filas antiguas `past_due`,
sin fecha de primera transición registrada, usa `updatedAt` como aproximación
documentada una sola vez. No se afirma disponer de su fecha histórica exacta.

No depende de cron: cada consulta de permisos compara el plazo con la hora
del servidor. Bootstrap y los endpoints protegidos comparten el mismo criterio.
No se cambian los precios, los IDs de Waffo, su SDK ni la evidencia de pago real.
