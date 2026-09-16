# Operación de V1

V1 mantiene las páginas SEO y el validador Excel como recursos estáticos. Solo `/api/*` pasa por el Worker. Los archivos XLSX/CSV continúan procesándose en el navegador y no se almacenan.

## Servicios y secretos

1. D1 `cuadranomina` ya está vinculada en `wrangler.jsonc`. Antes de cambiar el esquema, confirmar que el registro de migraciones remoto está al día y conservar una exportación SQL fuera del repositorio.
2. Google OAuth dispone de secretos de producción y el callback previsto es `https://cuadranomina.com/api/auth/callback/google`; para desarrollo puede usarse `http://localhost:8799/api/auth/callback/google`. Falta una prueba de inicio y cierre de sesión con cuenta real.
3. La tienda y los dos productos de suscripción de producción (Profesional 15 USD/mes y Despacho 29 USD/mes) ya están creados; sus identificadores públicos constan en `wrangler.jsonc` y la clave privada solo existe como secreto cifrado del Worker.
4. El webhook de producción `https://cuadranomina.com/api/v1/billing/webhook` está registrado para los eventos de suscripción. Falta una prueba integral de duplicados, cancelación y recuperación con una cuenta real sin completar un cargo.
5. `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` y `WAFFO_PRIVATE_KEY` nunca deben escribirse en el repositorio. Para rotar la clave de Waffo, actualiza únicamente el secreto cifrado del Worker y vuelve a desplegar.
6. Aplicar únicamente las migraciones remotas que Wrangler indique como pendientes después de revisar el esquema y hacer respaldo.

## Modelo de privacidad

- El Excel nunca sale del navegador.
- Solo se almacena un cálculo cuando la persona pulsa explícitamente “Guardar cálculo”.
- Se admite únicamente una referencia interna anónima, no nombre, CURP, RFC o NSS.
- Cada consulta de producto exige una sesión y comprueba membresía de la empresa en el servidor.
- Los factores se recalculan en el Worker; no se confía en resultados enviados por el navegador.
- Los eventos de auditoría no contienen salarios, fechas de cálculo ni contenido de archivos.

## Planes y límites iniciales

| Plan | Empresas | Cálculos guardados | Recordatorios |
|---|---:|---:|---:|
| Gratis | 1 | 0 | 0 |
| Profesional | 5 | 500 | 100 |
| Despacho | 20 | 5,000 | 1,000 |

Son límites de protección iniciales, no promesas de capacidad permanente. Los precios base acordados son 0, 15 y 29 USD mensuales; Waffo Pancake muestra la moneda, los impuestos y el total definitivo antes de pagar.

## Verificación antes de producción

- Ejecutar `npm run quality`.
- Ejecutar `npm run db:local:migrate` y probar acceso, empresa, historial, exportación y borrado.
- Confirmar que una sesión de otra empresa recibe 403/400 sin revelar filas.
- Probar Waffo Pancake en modo de prueba, verificar la firma del webhook y confirmar su idempotencia.
- Revisar el panel de red para confirmar que el Excel no sale del dispositivo.
- Ejecutar `npm run deploy:dry-run` y después `npm run deploy`.

