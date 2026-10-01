# Auditoría de chunks de producción

Fecha: 21 de septiembre de 2026. Método: inspección de los artefactos de `npm run build`.

| Chunk | Tamaño sin comprimir | Causa | Carga inicial |
|---|---:|---|---|
| `exceljs.min.*.js` | ~930 KB | Lectura local de XLSX | No; importación dinámica tras seleccionar un XLSX |
| `AccountApp.*.js` | ~58 KB | Área privada React | Solo `/cuenta/` |
| `PayrollCompare.*.js` | ~9 KB | Comparador Excel/CSV | Solo la página del comparador, hidratada al ser visible |
| `ExcelValidator.*.js` | ~10 KB | Validador de plantilla | Solo su página de herramienta |

El aviso de Vite de más de 500 KB corresponde a `exceljs`, no al JavaScript inicial de inicio ni de las páginas SEO de país. Las páginas `/`, `/ar/` y `/ar/calculadora-vacaciones/` no hacen referencia al chunk `exceljs` en el HTML construido. Los componentes que usan XLSX lo cargan mediante `import("exceljs")` únicamente cuando la persona selecciona un archivo XLSX.

Decisión: no se modifica el límite de advertencia y no se adelanta ExcelJS a la portada. El aviso es no bloqueante mientras se conserve esa carga diferida. Una futura optimización solo debe partir de una medición de usuarios reales o de una alternativa compatible de lectura XLSX.

## Revalidación del 1 de octubre de 2026

El build actual conserva ExcelJS en un chunk de 929.563 bytes sin comprimir.
El verificador recorre la carga inicial de todas las páginas, incluyendo las
islas React y sus imports estáticos, y rechaza una dependencia inicial de ese
chunk. En Chrome, producción: abrir el comparador y comparar CSV no descargó
ExcelJS; seleccionar un XLSX sí produjo su GET 200, sin subir el archivo.
La tabla anterior es una medición histórica, no los tamaños actuales de las
islas del producto. No se cambia el umbral de 500 KB.
