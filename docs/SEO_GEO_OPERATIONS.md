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
- [ ] Revisar el informe de rendimiento de funciones generativas cuando la propiedad tenga impresiones suficientes.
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
