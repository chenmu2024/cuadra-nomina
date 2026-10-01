# Revisión técnica de CuadraNómina — 2026-10-01

Base: `3eda160`. Alcance: comparación local, cuenta, límites de acceso,
publicación estática y comprobaciones HTTP públicas. No es una certificación
legal ni una garantía de ausencia de errores.

## Correcciones

- Las claves compuestas usan una identidad estructurada, no el separador visible.
  El sufijo de una fila duplicada tampoco puede sobrescribir una clave real.
  Motor: `PAYROLL-COMPARE-2026-10-1`. Los perfiles históricos siguen siendo compatibles.
- CSV conserva líneas vacías antes de los encabezados y números de línea física,
  incluso con campos multilínea. Se omiten únicamente filas totalmente vacías
  del conjunto de datos; no se ignoran claves incompletas con otros valores.
- XLSX interpreta resultados almacenados de fórmulas compartidas y texto enriquecido.
  No ejecuta fórmulas; una fórmula sin resultado almacenado sigue siendo inválida.
- Los controles del comparador quedan bloqueados mientras se lee, se aplica un
  perfil o se exporta, evitando operaciones superpuestas y recuperación de archivos
  después de limpiar. La carga de perfiles se cancela al cambiar de empresa.
- Cambiar de empresa limpia las listas anteriores. Salir limpia también los
  resúmenes y la empresa activa. Las respuestas canceladas no actualizan las listas.

## Verificación

- 183 pruebas en 17 archivos; 10 nuevas respecto a la base de 173.
- Comprobación de tipos y Astro: sin errores ni avisos.
- Public y commercial release checks: aprobados. No se modificó la evidencia
  histórica de validación de pago del operador ni se realizó una transacción nueva.
- 28 páginas construidas; verificador de marca, canonical, sitemap, redirecciones,
  aislamiento de países y activos aprobado.
- Comprobación local de 924 referencias HTML: sin destinos o anclas rotos en
  páginas de producto. La referencia canonical `/404/` de la página de error
  no indexable no se considera una página de producto.
- HTTP de producción: seis calculadoras responden 200 y tienen un H1. Bootstrap
  anónimo responde 200 con `session: null`, `authAvailable: true` y
  `billingAvailable: true`. Runs, reminders, profiles, summaries y export
  responden 401 sin sesión. Una URL inexistente responde 404.

## Límites y decisiones pendientes

- El navegador integrado agotó el tiempo de espera. No se da por completada una
  nueva prueba visual móvil, el panel Network con archivos ni la prueba de dos
  cuentas reales en producción. Los fixtures automatizados son sintéticos.
- `past_due` todavía otorga acceso de pago sin plazo local de gracia. Antes de
  cambiarlo hay que definir la política comercial y comprobar el ciclo de reintentos
  de Waffo. No se impuso una degradación arbitraria en esta revisión.
- Analytics sigue desactivado. No se inventaron métricas de Search Console,
  Bing, citas de IA ni Core Web Vitals.
- ExcelJS conserva el aviso de chunk grande. Sigue siendo una importación dinámica;
  no se aumentó el límite del aviso para ocultarlo.
- No hay nuevas migraciones, cambios de países, precios, Waffo IDs o SDK.
- Las modificaciones locales preexistentes de los dos XLSX se conservan fuera
  del alcance de esta revisión.

Esta revisión no publica automáticamente cambios: comprobar el despliegue de
producción después de la siguiente publicación.

## Seguimiento de las tres mejoras pendientes

- Política `past_due` aprobada: 7 días desde el primer aviso del episodio.
  Código, bootstrap, Cuenta y términos actualizados. Migración aditiva 0008;
  todavía no aplicada en producción por esta revisión. Se probó la SQL real
  en SQLite: reintentos no extienden el plazo, recuperación lo limpia, un nuevo
  episodio vuelve a iniciar plazo. Las APIs vuelven a Gratis sin eliminar datos.
- Navegador Chrome, producción, archivos enteramente ficticios: CSV compara
  1000 frente a 1010 sin nuevas solicitudes; XLSX produce la misma diferencia
  y solo descarga `/_astro/exceljs.min.MyhO6hgf.js` (GET 200). No se detectaron
  envíos de archivos, celdas ni referencias en este flujo público anónimo.
  No se extrapola esta evidencia al guardado voluntario en Cuenta.
- Móvil 390 × 844: se encontró desbordamiento por referencia larga en el
  preview (scrollWidth 457). Corrección local verificada con XLSX: scrollWidth
  390, diferencia +10 visible. Menú abre con `Cerrar menú` y ESC lo cierra.
- Pruebas API locales con dos usuarios y SQL de membresía real: acceso
  extranjero rechazado 403 en runs, reminders, export, país predeterminado,
  perfiles y resúmenes; sin escrituras. La autenticación de estas pruebas es
  simulada: NO equivale a dos sesiones Google reales de producción.
- Dos pestañas de Cuenta están presentes en el navegador integrado, pero
  ambas lecturas agotaron el tiempo de espera. Los correos aportados por el
  operador no son una sesión verificable ni prueba de aislamiento completada.
- Analytics sigue disabled/unreviewed. Se reforzó el filtrado de valores,
  eventos y métricas, además de las claves. Sin identificación de Web Vitals.
  Falta verificar configuración de Zaraz real antes de activar.
- El verificador de build ahora recorre scripts/islas y dependencias estáticas
  de todas las páginas; rechaza una dependencia inicial de ExcelJS. No cambia
  el umbral del aviso de Vite ni convierte un warning diferido en bloqueo.

Los límites de la revisión inicial quedan arriba como registro histórico;
este seguimiento sustituye su estado de navegador y de política pendiente.

Verificación final del seguimiento: 214 pruebas en 21 archivos aprobadas;
check sin errores ni avisos; public/commercial release checks aprobados;
28 páginas construidas y verificador aprobado. Se ejecutó el build sin
prebuild para no regenerar los XLSX que ya tenían modificaciones locales.
No se ha hecho push, despliegue ni migración de producción en este seguimiento.
