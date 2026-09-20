# Registro opcional de revisión profesional y lingüística

Este documento es opcional y no bloquea V1. No debe marcarse como aprobado ni copiarse al sitio sin una revisión real. La firma o evidencia privada puede conservarse fuera del repositorio; solo se publican el nombre y las credenciales cuando existe autorización expresa.

## Identificación

- Versión de reglas revisada: `MX-LFT-LSS-2026-09-2`
- Fecha de revisión:
- Nombre del profesional:
- Profesión y credenciales verificables:
- Medio de verificación de credenciales:
- Autorización para publicar nombre y credenciales: Sí / No
- Persona responsable de la corrección es-MX:
- Relación con el proyecto o declaración de independencia:

## Alcance documental

Marcar cada punto como `Aprobado`, `Requiere cambio` o `No aplica`, e incluir una observación cuando corresponda.

| Punto | Resultado | Observaciones o fuente |
|---|---|---|
| Artículos 76, 80 y 87 de la Ley Federal del Trabajo |  |  |
| Artículo 27 de la Ley del Seguro Social |  |  |
| Tabla de vacaciones para años de servicio 1–100 |  |  |
| Fórmula del factor para prestaciones fijas conocidas |  |  |
| Uso explícito del denominador 365, incluido año bisiesto |  |  |
| Interpretación del año de servicio antes y después del aniversario |  |  |
| Prestaciones superiores a los mínimos |  |  |
| Separación de salarios fijo, variable y mixto |  |  |
| Redondeo decimal `half-up` y precisión mostrada |  |  |
| Límites, advertencias y lenguaje de no sustitución profesional |  |  |
| Procesamiento local y ausencia de datos personales necesarios |  |  |

## Casos dorados mínimos

Valores configurados: salario diario MXN 250.00, aguinaldo 15 días y prima vacacional 25%, salvo indicación distinta.

| Caso | Resultado esperado | Confirmado | Observaciones |
|---|---|---|---|
| Primer año, 12 días de vacaciones | Factor 1.0493; SBC fijo estimado MXN 262.33 |  |  |
| Segundo año, 14 días de vacaciones | Factor 1.0507; SBC fijo estimado MXN 262.68 |  |  |
| Quinto año, 20 días de vacaciones | Factor 1.0548; SBC fijo estimado MXN 263.70 |  |  |
| Años 6–10, 22 días de vacaciones | Factor 1.0562 |  |  |
| Años 11–15, 24 días de vacaciones | Factor 1.0575; SBC fijo estimado MXN 264.38 |  |  |
| Fecha de cálculo en 2024 | No cambia automáticamente a denominador 366 |  |  |
| Salario mixto o variable | `REQUIERE_REVISION`; no emite SBC fijo |  |  |
| Prestación contractual inferior al mínimo configurado | Emite advertencia |  |  |
| Importe 10.075 sin prestaciones adicionales | Redondea el importe mostrado a 10.08 |  |  |

## Revisión de español de México

- [ ] Terminología laboral y del IMSS consistente.
- [ ] Preguntas y respuestas escritas en español natural, sin traducciones literales ni repetición forzada de palabras clave.
- [ ] Diferencia clara entre referencia, cálculo matemático y determinación profesional.
- [ ] Fechas, moneda, porcentajes y nombres de autoridades presentados de forma comprensible.
- [ ] Title, H1, descripciones, formularios, errores, avisos y archivos descargables revisados.

## Resolución

- [ ] Aprobado sin cambios.
- [ ] Aprobado sujeto a los cambios enumerados abajo.
- [ ] No aprobado.

Cambios requeridos:

1.
2.
3.

Nombre y firma o referencia de la evidencia:

Fecha:

## Activación opcional

Si se obtiene una revisión externa real, después de cerrar y volver a probar todos los cambios:

1. Crear una nueva identificación de regla sin `DRAFT`; no reutilizar la versión revisada si cambió un criterio.
2. Actualizar los datos reales en `src/config/release.json`.
3. Ejecutar `npm run quality` y `npm run release:check`.
4. Confirmar que `/metodologia-editorial/` ya es indexable y aparece en el sitemap.
5. Conservar la evidencia de aprobación y el resultado de las pruebas junto al registro de la versión.
