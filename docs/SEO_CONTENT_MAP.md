# Mapa de contenido SEO

Fecha de revisión: 2026-09-24

La fuente de los términos, volúmenes, KD y CPC es el apéndice A de `MASTER_SPEC.md`. Antes de usar esos valores como serie histórica todavía se debe registrar la base regional de SEMrush, el dispositivo, la fecha de exportación y la moneda del CPC. Los volúmenes de sinónimos no se suman.

| Intención principal | URL canónica | Términos incorporados de forma natural | Etapa |
|---|---|---|---|
| Comparar archivos | `/validar-nomina-excel` | comparar nóminas Excel, diferencias de nómina, CSV | Herramienta universal |
| Elegir país | `/mx`, `/es`, `/co`, `/ar`, `/pe`, `/cl` | nómina y términos locales por país | Hub regional |
| Calcular y validar México | `/mx/factor-de-integracion-imss` | factor de integración 2026, IMSS, Salario Base de Cotización, SBC, calcular factor, validar SBC Excel | Herramienta principal |
| Consultar vacaciones México | `/mx/dias-de-vacaciones-mexico` | días de vacaciones por año, tabla 2026, prima vacacional | Informativa + herramienta |
| Consultar tabla México | `/mx/tabla-factor-de-integracion` | tabla de factor de integración, días de vacaciones | Referencia |
| Descargar archivo México | `/mx/plantilla-factor-integracion-imss-excel` | plantilla Factor de Integración Excel, salario base de cotización Excel, validar SBC, revisión por lote | Plantilla |
| Aprender método México | `/mx/como-calcular-factor-de-integracion` | cómo calcular, cómo se calcula, qué es | Guía |
| Diagnosticar diferencias México | `/mx/errores-factor-integracion-imss` | errores de antigüedad, prestaciones, redondeo | Lista práctica P1 |
| Revisar aniversarios México | `/mx/sbc-modificacion-aniversario` | cambio de prestación, nuevo factor, SBC | Flujo profesional P1 |

La antigua ruta `/mx/calculadora-vacaciones/` se consolida mediante redirección 301 en `/mx/dias-de-vacaciones-mexico/`. México conserva así una sola URL indexable para la intención de calcular y consultar días de vacaciones; los demás países mantienen su propia calculadora bajo `/{país}/calculadora-vacaciones/`.

## Criterios SEO y recuperación generativa

- Se declara `WebApplication` solo en herramientas funcionales reales. No se publican `aggregateRating`, reseñas ni valoraciones sin evidencia auténtica.
- Las calculadoras ofrecen una respuesta directa, el ámbito territorial, la versión de regla, límites y fuentes oficiales en HTML estático rastreable.
- La portada concentra la identidad `Organization` y `WebSite`; las páginas internas la referencian sin duplicar la entidad completa.
- `/acerca-de/` define la entidad de marca, el alcance, el procesamiento local, los límites y los canales de contacto sin inventar perfiles `sameAs`.
- `content-metadata.json` alimenta `WebPage.dateModified`, la fecha visible de páginas clave y `sitemap lastmod`; solo cambia ante una modificación sustancial.
- Los casos verificados de las seis calculadoras se publican desde la misma colección de casos dorados que ejecutan las pruebas automatizadas.
- No se crea contenido especial para un bot ni archivos con promesas de posicionamiento. La misma información clara, verificable y útil sirve a personas, buscadores y sistemas generativos.

## Decisiones para evitar canibalización

- Cada consulta tiene una sola URL objetivo; no existen páginas distintas para 2023, 2024, 2025 y 2026.
- El calculador resuelve la tarea; la guía explica el método; la tabla facilita la consulta y descarga.
- Las variaciones gramaticales se responden con español natural, no mediante listas visibles de palabras clave.
- Las consultas sobre vacaciones proporcionales, días de descanso y casos legales especiales solo declaran el límite actual. No se publican respuestas concluyentes hasta contar con revisión profesional específica.
- Tras el lanzamiento, Search Console sustituirá las estimaciones como fuente principal para ajustar títulos, enlaces internos y contenido.
- Las dos páginas P1 permanecen con `noindex` y fuera del sitemap hasta completar la revisión profesional, legal y lingüística.

## Auditoría de frases SEMrush

Revisión normalizada (sin distinguir mayúsculas ni acentos) del 2026-09-14:

- 56 de 66 frases aparecen literalmente en el HTML generado, integradas en títulos, preguntas, respuestas o llamadas a la acción pertinentes.
- 7 variantes redundantes o con un orden de palabras poco natural se cubren por intención y semántica, sin forzar su forma literal.
- 3 consultas sobre días de descanso o criterios del IMSS se mantienen fuera de las respuestas concluyentes hasta completar la revisión profesional correspondiente.

El objetivo no es alcanzar 66 de 66 a cualquier coste: se priorizan la utilidad para la persona, la claridad editorial y la ausencia de contenido engañoso o repetitivo.
