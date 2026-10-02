# Estado operativo GEO V2.0

Fecha de revisión: 2026-09-23

Actualización de código: 2026-10-03. Se añadieron ejemplos ficticios reproducibles al comparador y textos específicos para las cinco páginas de vacaciones no mexicanas. Las fechas editoriales se sincronizan con el registro existente, sin cambiar la revisión normativa. Esta actualización no confirma indexación, citas ni posiciones. El intento de lectura actual de Search Console terminó por timeout del navegador; no permite concluir que falten permisos. Véase `SEO_GEO_OPERATIONS.md` para el protocolo de evidencia.

## Implementado en código

- Marca pública única: `CuadraNómina`.
- Canonical absoluto y único por página indexable.
- Sitemap con `lastmod` editorial por URL; no se usa la fecha de cada despliegue.
- `robots.txt` permite explícitamente Googlebot, Bingbot y OAI-SearchBot, y separa GPTBot como rastreador de entrenamiento no autorizado.
- IndexNow incremental: el despliegue calcula las URL afectadas y no envía el sitio completo salvo que cambie una plantilla o configuración global que afecte a todas las páginas.
- Rule Pack de México legible por máquinas en `/rules/mx/current.json` y registro de versiones publicadas en `/rules/mx/versions.json`.
- IDs estables de schema: `/#organization`, `/#website`, `#webpage`, `#article` y `#application`.

## Verificaciones externas que requieren evidencia real

No se marcan como completadas sin datos visibles en la cuenta correspondiente.

El 23 de septiembre de 2026 se intentó abrir la propiedad de dominio desde la sesión disponible en el navegador. Esa sesión no tenía acceso a la propiedad, por lo que no se registraron estados de indexación ni canonicals de Google.

### Google Search Console — Inspección de URL

| URL | En Google | Último rastreo | Indexación | Canonical de Google | Evidencia |
| --- | --- | --- | --- | --- | --- |
| `/` | Pendiente de lectura | — | — | — | — |
| `/validar-nomina-excel/` | Pendiente de lectura | — | — | — | — |
| `/mx/factor-de-integracion-imss/` | Pendiente de lectura | — | — | — | — |
| `/mx/dias-de-vacaciones-mexico/` | Pendiente de lectura | — | — | — | — |
| `/mx/tabla-factor-de-integracion/` | Pendiente de lectura | — | — | — | — |
| `/mx/como-calcular-factor-de-integracion/` | Pendiente de lectura | — | — | — | — |
| `/mx/errores-factor-integracion-imss/` | Pendiente de lectura | — | — | — | — |
| `/mx/sbc-modificacion-aniversario/` | Pendiente de lectura | — | — | — | — |

El Sitemap ya fue enviado. No debe reenviarse como sustituto de la inspección individual.

### Bing Webmaster Tools — revisión semanal

| Semana | Citations | Grounding queries | Páginas citadas | Tendencia | Acción |
| --- | ---: | ---: | --- | --- | --- |
| 2026-09-21 | Pendiente de lectura | Pendiente de lectura | Pendiente de lectura | Sin datos registrados | Consultar el panel y registrar solo cifras reales |

### Core Web Vitals

La compilación y el control de HTML no sustituyen datos de campo. Registrar LCP, CLS e INP solo desde Search Console, PageSpeed Insights o una traza compatible con Chrome DevTools. No se declara aprobado mientras esa evidencia no exista.

## Criterio semanal

1. Revisar cobertura e inspecciones en Search Console.
2. Registrar consultas, páginas, países, impresiones, CTR y posiciones con datos reales.
3. Revisar Bing AI Performance y anotar únicamente cifras visibles.
4. Priorizar páginas o consultas en posiciones 8–20 antes de crear contenido nuevo.
5. Crear una URL nueva solo cuando la intención sea independiente y exista evidencia suficiente.
