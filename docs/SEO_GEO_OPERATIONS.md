# Operación SEO y recuperación generativa

Estado comprobado el 22 de septiembre de 2026. Este documento separa las verificaciones reproducibles de las tareas que requieren datos de una consola externa. No se debe marcar una tarea de consola como terminada sin evidencia visible en esa cuenta.

## Verificación técnica reproducible

- `https://cuadranomina.com/robots.txt` permite el rastreo público y apunta a `https://cuadranomina.com/sitemap-index.xml`.
- La portada de producción respondió `200` a solicitudes con los agentes `Googlebot`, `bingbot` y `OAI-SearchBot`; esto verifica accesibilidad HTTP, no inclusión ni posicionamiento.
- El Sitemap publica solo URL canónicas e indexables. Después de desplegar este cambio, las páginas editoriales incluirán un `lastmod` derivado de `src/config/content-metadata.json`.
- Las páginas de vacaciones publican versión, ámbito, fuente primaria, límites y casos comprobados por el mismo conjunto de casos dorados que ejecutan las pruebas.
- La entidad de marca y su alcance están documentados en `/acerca-de/`; no se inventan perfiles sociales, reseñas ni credenciales profesionales.

## Google Search Console

- [x] Propiedad de dominio verificada por DNS.
- [x] Sitemap enviado por la persona operadora.
- [ ] Registrar cobertura e indexación de las URL canónicas después del despliegue.
- [ ] Revisar Consultas, Páginas, Países, CTR y posiciones con datos suficientes.
- [ ] Revisar el rendimiento de búsqueda Web; Google incluye el tráfico de AI Overviews y AI Mode en ese informe, sin asumir que existe un informe separado que permita atribuir cada visita.
- [ ] Revisar Core Web Vitals con datos de campo; no sustituirlos por una afirmación basada solo en el build.

## Bing y servicios generativos

- [ ] Importar o verificar el sitio en Bing Webmaster Tools.
- [ ] Enviar el Sitemap y comprobar su aceptación.
- [ ] Comprobar IndexNow desde Bing Webmaster Tools o activar Crawler Hints en Cloudflare.
- [ ] Revisar si las URL importantes están indexadas y si existen errores de rastreo.

## Cloudflare

- [ ] Revisar Security Events y AI Crawl Control para confirmar que no existan bloqueos de `Googlebot`, `bingbot` u `OAI-SearchBot`.
- [ ] Activar Crawler Hints si sigue desactivado; después comprobar en Bing Webmaster Tools que IndexNow recibe URL.
- [ ] No reducir protecciones generales ni crear excepciones amplias sin un bloqueo real documentado.

## Regla de decisión de contenido

No se crean páginas adicionales por país solo por una sugerencia. Una nueva herramienta o clúster necesita demanda trazable, intención diferenciada, fuente oficial primaria, límites explícitos y casos de prueba. Search Console debe sustituir las estimaciones iniciales cuando acumule datos suficientes.

## Actualización editorial del 3 de octubre de 2026

- Las cinco páginas de vacaciones no mexicanas describen las entradas y límites propios de su país, en lugar de presentar todas como un cálculo por años completos.
- El comparador incluye dos CSV ficticios descargables y resultados estáticos reproducibles: tolerancia, cambio desde cero, claves repetidas y totales efectivos. No son casos de clientes ni nóminas reales.
- La fecha visible del comparador se obtiene del mismo registro que `dateModified` y el `lastmod` del Sitemap. Solo cambian las fechas de contenido efectivamente modificado; las fechas de revisión normativa se conservan.
- Google no exige archivos o marcado especiales para aparecer en sus funciones de IA: se mantiene el enfoque en texto útil, rastreable, enlazado y coherente con el schema. Fuente: https://developers.google.com/search/docs/appearance/ai-features
- La lectura de Search Console en el navegador disponible agotó el tiempo de respuesta. Esto no prueba ausencia de permisos; no se obtuvieron métricas reales ni se marcaron inspecciones como completadas. Bing AI Performance sigue sin datos registrados en esta revisión.
- Verificación local: `check` sin errores, 220 pruebas aprobadas, controles de publicación pública y comercial aprobados, 28 páginas compiladas. El build comprueba fechas visibles/schema/Sitemap, ejemplos estáticos y CSV descargables. Se ejecutó completo en una copia temporal para conservar las dos plantillas XLSX modificadas previamente en el directorio de trabajo. Estas verificaciones no confirman un despliegue en producción.

### Evidencia necesaria para la siguiente decisión

Exportar de Search Console consultas y páginas del mismo intervalo de 28 días, con país, impresiones, clics, CTR y posición. Comparar con los 28 días anteriores y priorizar consultas relevantes con posición 8–20 e impresiones suficientes; no atribuir una mejora a estos cambios sin datos posteriores al despliegue.

Registrar de Bing AI Performance únicamente citas, páginas citadas y consultas de grounding visibles en el panel. No inventar cuotas de citas o métricas que la cuenta no ofrezca. No volver a enviar el Sitemap.

Para referencias sectoriales, utilizar el comparador y sus ejemplos ficticios como material demostrativo. No publicar testimonios, logos, avales profesionales o vínculos externos sin procedencia real y autorización. Las correcciones se reciben por los contactos públicos existentes.

## Revisión del 15 de diciembre de 2026 (V7.3)

- Evidencia pública: [CI 49513469177](https://github.com/chenmu2024/cuadra-nomina/actions/runs/49513469177). 36 URLs del sitemap; cero errores de títulos, descripciones, H1, canonicals, JSON-LD, identidad de marca o idioma. Tres títulos largos y una descripción larga eran avisos editoriales, no infracciones; se ajustan sin cambiar la intención, los H1, las rutas ni las reglas laborales. Se conserva la fecha de revisión normativa independiente.
- Pruebas HTTP de agentes declarados: 30/36 respuestas 200; seis solicitudes simuladas como PerplexityBot obtuvieron 403. No representan peticiones verificadas desde las redes del operador. No se deben ampliar excepciones de seguridad basadas solo en User-Agent. Revisar AI Crawl Control y Security Events del dominio, filtrando PerplexityBot y solicitudes verificadas; comprobar acción y regla antes de modificar configuración. Mantener la preferencia de GPTBot de entrenamiento bloqueado. Referencias: https://developers.cloudflare.com/ai-crawl-control/features/manage-ai-crawlers/ y https://developers.cloudflare.com/bots/concepts/bot/verified-bots/.
- El mapeo incremental de IndexNow cubre ahora rutas de herramientas generadas; la prueba no implica envío efectivo. No reenviar repetidamente el sitemap. No existe todavía evidencia de indexación en Search Console, citas en Bing AI Performance ni acceso de bots con identidad verificada.
