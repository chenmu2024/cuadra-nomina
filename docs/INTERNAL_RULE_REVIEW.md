# Revisión interna de reglas V1

Método: AI-assisted internal review. Fecha: 20 de septiembre de 2026. Esta revisión comprueba trazabilidad entre fuente oficial, implementación, UI y pruebas; no es certificación legal, fiscal ni contable externa.

## Criterios de aprobación

1. La fuente es oficial y su artículo o alcance está registrado.
2. El Rule Pack tiene identificador y no contiene `DRAFT`.
3. Existe al menos una herramienta ejecutable y una página de país indexable.
4. Hay casos dorados de normalidad, borde, redondeo, fecha y entrada no soportada.
5. Las pruebas automatizadas pasan y los límites aparecen en la interfaz.
6. El cambio no reutiliza terminología o fórmula de otro país sin justificación.

## Resultado por módulo

- México: factor de integración IMSS y vacaciones auditados hasta el año de servicio 100; `MX-LFT-LSS-2026-09-2`.
- España: mínimo de 30 días naturales por año; `ES-ET-2026-09-1`.
- Colombia: 15 días hábiles por año; `CO-CST-2026-09-1`.
- Argentina: tramos 14/21/28/35 según antigüedad al 31 de diciembre; `AR-LCT-2026-09-2`.
- Perú: 30 días calendario en régimen privado sujeto a récord; `PE-DL713-2026-09-1`.
- Chile: 15 días hábiles y feriado progresivo con hasta 10 años anteriores reconocidos; `CL-CT-2026-09-2`.

La configuración `src/config/release.json` conserva la evidencia resumida; `scripts/release-check.mjs` verifica cada campo por país y emite el país y campo exactos cuando falta algo.
