# Analítica anónima y Core Web Vitals

La integración está preparada para Cloudflare Zaraz y permanece desactivada en `src/config/release.json`. No transmite eventos mientras `analytics.enabled` sea `false`.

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
| `web_vital` | `metric`, `metric_id`, `metric_value`, `rating` | Distribución real de LCP, INP y CLS |

Las únicas dimensiones de negocio permitidas son `country`, `tool` y `plan`; los eventos de alta y suscripción no añaden identificadores. El código filtra las propiedades en tiempo de ejecución. No se permite enviar salarios, factores introducidos, SBC, fechas, referencias, número de filas, nombres de archivo, correo, CURP, RFC, NSS, empresas ni contenido de celdas. Mientras `analytics.enabled` sea `false`, estos eventos no se transmiten; los cambios de suscripción permanecen únicamente como eventos de auditoría internos.

## Interpretación de rendimiento

Evaluar el percentil 75 por dispositivo y plantilla de página. Objetivos iniciales:

- LCP: hasta 2.5 segundos.
- INP: hasta 200 milisegundos.
- CLS: hasta 0.1. El valor enviado por esta integración se multiplica por 1000 para conservarlo como entero; 0.1 aparece como `100`.

No tomar decisiones con una muestra pequeña. Comparar los datos propios con Search Console y PageSpeed Insights después de que exista tráfico de producción.

Referencia de medición: <https://web.dev/articles/vitals>.
