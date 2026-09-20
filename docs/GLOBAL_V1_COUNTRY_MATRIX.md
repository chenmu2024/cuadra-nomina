# Matriz V1 de países

Última revisión interna: 20 de septiembre de 2026. V1 incluye simultáneamente México, España, Colombia, Argentina, Perú y Chile. Las reglas no se comparten entre módulos.

| País | Regla independiente | Herramienta ejecutable | Fuente primaria | Caso dorado | Limitación visible | Estado interno |
|---|---|---|---|---|---|---|
| México | `MX-LFT-LSS-2026-09-2` | Factor IMSS, vacaciones y comparador | LFT arts. 76/80; LSS art. 27 | 1 año: 12 días; 36–40: 34 días; factor 1.0493 con datos mínimos | Variable/mixto, topes y proporcionalidad requieren revisión adicional | Aprobado internamente |
| España | `ES-ET-2026-09-1` | `/es/calculadora-vacaciones/` | ET art. 38, BOE | 1 año: 30 días naturales | Convenio/contrato puede mejorar el mínimo | Aprobado internamente |
| Colombia | `CO-CST-2026-09-1` | `/co/calculadora-vacaciones/` | CST art. 186, Gestor Normativo | 1 año: 15 días hábiles | No cubre fracciones, compensación ni sector público | Aprobado internamente |
| Argentina | `AR-LCT-2026-09-2` | `/ar/calculadora-vacaciones/` | LCT art. 150, Argentina.gob.ar | 6 años: 21 días corridos | Antigüedad al 31 de diciembre; convenios aparte | Aprobado internamente |
| Perú | `PE-DL713-2026-09-1` | `/pe/calculadora-vacaciones/` | Guía oficial de descanso vacacional, régimen privado | 1 año: referencia de 30 días calendario | Jornada y récord vacacional no se verifican | Aprobado internamente |
| Chile | `CL-CT-2026-09-2` | `/cl/calculadora-vacaciones/` | Código del Trabajo arts. 67–70, LeyChile | 1 año: 15 días hábiles; 13 años reconocidos: 16 | No cubre zona austral ni verifica antigüedad previa | Aprobado internamente |

## Contrato B2B mínimo

Cada módulo muestra su unidad local, versión, alcance, fuentes y límites. El comparador de Excel/CSV procesa en el navegador y no transmite archivos. Ningún cálculo de esta matriz genera declaraciones, comprobantes fiscales, PILA, PLAME, cotizaciones o avisos ante una autoridad.

## Regla de publicación

Un país solo puede indexarse con su herramienta, fuente oficial, casos dorados y pruebas automatizadas. Una actualización normativa exige una nueva versión del Rule Pack, nuevos casos de borde y revisión interna antes de cambiar el estado a `approved`.
