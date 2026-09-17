# Cuadra Nómina

Sitio en español para comparar archivos de nómina y consultar recursos separados por país. El contenido SEO se genera como HTML estático con Astro; las herramientas de Excel son islas React que se ejecutan en el navegador y la cuenta V1 usa Cloudflare Workers.

La arquitectura usa un núcleo general y zonas para México, España, Colombia, Argentina, Perú y Chile. Las herramientas legales actuales permanecen bajo `/mx/`; el comparador genérico vive en `/validar-nomina-excel/` y no aplica reglas de un país.

## Desarrollo local

Requiere Node.js 22.12 o posterior.

```bash
npm install
npm run cf:dev
```

## Comprobaciones

```bash
npm run quality
```

`quality` ejecuta comprobación de Astro/TypeScript y Worker, pruebas y la compilación estática con validación de canonicals, sitemap, 404, datos estructurados, activos sociales y descargas.

`npm run cf:dev` aplica las migraciones D1 locales antes de iniciar el Worker. La cuenta de desarrollo requiere copiar `.dev.vars.example` como `.dev.vars`; ese archivo nunca se incluye en Git.

## Configuración de publicación

`src/config/release.json` es la fuente para el dominio, el responsable legal, la revisión interna asistida por IA y el estado independiente de las reglas de México, España, Colombia, Argentina, Perú y Chile. La revisión externa es opcional y nunca se representa como realizada sin evidencia.

Antes de publicar:

1. El dominio, los correos y el país de operación ya están confirmados; valida durante la revisión legal si debe identificarse también a la persona física o publicarse una dirección postal completa.
2. Registra la revisión legal interna, fuentes oficiales, casos dorados y revisión lingüística de los seis países.
3. Crea una versión independiente aprobada para cada país, sin `DRAFT`.
4. Ejecuta `npm run release:check` y después `npm run deploy:dry-run`.

La página `/metodologia-editorial/` muestra el responsable, el proceso de revisión interna y las fuentes. La matriz completa está en `docs/GLOBAL_V1_COUNTRY_MATRIX.md`.

Las páginas mexicanas `/mx/errores-factor-integracion-imss/` y `/mx/sbc-modificacion-aniversario/` siguen la misma puerta editorial. La analítica y Core Web Vitals están documentados en `docs/ANALYTICS_AND_WEB_VITALS.md` y permanecen desactivados hasta revisar privacidad y red.

## Cuenta V1 y Cloudflare Workers

Los activos públicos siguen sirviéndose directamente desde Cloudflare. Solo `/api/*` pasa por el Worker. D1 almacena sesiones, empresas, cálculos guardados expresamente, recordatorios, suscripciones y auditoría; los archivos XLSX/CSV no se suben.

```bash
npm run cf:dev
npm run deploy
```

Antes de desplegar, crea D1, configura Google OAuth y Waffo Pancake, sustituye los identificadores pendientes de `wrangler.jsonc` y guarda los secretos con Wrangler. La guía completa está en `docs/V1_OPERATIONS.md`.

Para Workers Builds usa `npm run release:build` como comando de compilación y `npm run deploy` como comando de despliegue. El segundo aplica migraciones remotas antes de publicar. La puerta de publicación bloquea identificadores provisionales, reglas sin pruebas y operaciones externas imprescindibles; no exige firmas profesionales externas.
