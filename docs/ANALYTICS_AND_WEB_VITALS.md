# Analítica anónima y Core Web Vitals

La integración está preparada para Cloudflare Zaraz y permanece desactivada en `src/config/release.json`. No transmite eventos mientras `analytics.enabled` o `analytics.reviewed` sea `false`.

## Activación controlada

1. Completar la revisión legal y actualizar el aviso de privacidad con la configuración real.
2. En Cloudflare Zaraz, crear disparadores cuyo `Event Name` coincida con los nombres de la tabla siguiente.
3. Confirmar que ninguna acción de Zaraz añade propiedades, cookies o proveedores no documentados.
4. Cambiar `analytics.enabled` a `true` y `analytics.reviewed` a `true` únicamente después de revisar el panel de red.
5. Ejecutar `npm run quality` y `npm run release:check`.

Referencia de la API utilizada: <https://developers.cloudflare.com/zaraz/web-api/track/>.

## Eventos permitidos

| Evento | Propiedades permitidas | Uso |
|---|---|---|
| `calculator_started` | Ninguna | Inicio de interacción con el cálculo individual |
| `calculator_completed` | `result_bucket` | Finalización calculada o separada para revisión |
| `excel_template_downloaded` | Ninguna | Descarga de la plantilla principal |
| `excel_validation_started` | `format` | Inicio de lectura local CSV o XLSX |
| `excel_validation_completed` | `result_bucket` | Lote sin diferencias, con diferencias o con errores |
| `export_clicked` | Ninguna | Exportación local del resultado |
| `signup_clicked` | Ninguna | Inicio voluntario de Google OAuth |
| `signup_completed` | Ninguna | Retorno de OAuth después del inicio iniciado desde el sitio |
| `plan_selected` | `plan` | Selección de Profesional o Despacho |
| `checkout_started` | `plan` | Checkout creado y redirección a Waffo Pancake |
| `subscription_activated` | `plan` | Evento de suscripción activa, preparado desde el webhook firmado |
| `subscription_canceled` | `plan` | Evento de suscripción cancelada, preparado desde el webhook firmado |
| `source_link_clicked` | Ninguna | Apertura de una fuente oficial |
| `payroll_compare_started` / `payroll_compare_completed` | `file_format`, `row_count_bucket`, `field_count_bucket`, `result_bucket` | Uso del comparador sin datos de celdas |
| `payroll_report_exported` | `file_format`, `row_count_bucket`, `field_count_bucket` | Exportación local |
| `comparison_profile_saved` / `comparison_profile_updated` | `plan`, `field_count_bucket` | Plantillas reutilizables |
| `comparison_summary_saved` | `plan`, `privacy_mode`, `row_count_bucket`, `field_count_bucket` | Resumen voluntario |
| `web_vital` | `metric`, `metric_value`, `rating` | Distribución real de LCP, INP y CLS; sin identificador de medición |

Las dimensiones de negocio son `country`, `tool` y `plan`, junto con categorías cerradas de formato, privacidad y tamaño. Los tamaños se agrupan, nunca se envían recuentos exactos. El código valida los nombres de evento, las claves y sus valores en tiempo de ejecución; no permite texto libre dentro de una clave válida. No se permite enviar salarios, factores introducidos, SBC, fechas, referencias, nombres de archivo, correo, CURP, RFC, NSS, empresas ni contenido de celdas. Los cambios de suscripción permanecen únicamente como eventos de auditoría internos: no se afirma que ya exista una medición de conversión del webhook.

## Evidencia del 1 de octubre de 2026

Con archivos sintéticos, el comparador público no emitió solicitudes durante la importación y comparación CSV. XLSX solo solicitó el script ExcelJS del propio dominio. No se detectó `window.zaraz` en la portada. Esto confirma el comportamiento observado con analítica desactivada, no audita las acciones futuras de Zaraz. La activación sigue pendiente de comprobar la configuración real del proveedor y sus solicitudes; no se han cambiado los dos indicadores a `true`.

## Interpretación de rendimiento

Evaluar el percentil 75 por dispositivo y plantilla de página. Objetivos iniciales:

- LCP: hasta 2.5 segundos.
- INP: hasta 200 milisegundos.
- CLS: hasta 0.1. El valor enviado por esta integración se multiplica por 1000 para conservarlo como entero; 0.1 aparece como `100`.

No tomar decisiones con una muestra pequeña. Comparar los datos propios con Search Console y PageSpeed Insights después de que exista tráfico de producción.

Referencia de medición: <https://web.dev/articles/vitals>.
