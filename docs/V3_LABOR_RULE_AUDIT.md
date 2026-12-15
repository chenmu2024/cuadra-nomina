# CuadraNómina V3.1 — auditoría previa de reglas laborales
Fecha de consulta: 2026-12-15. Estado: borrador de investigación, NO aprobado para producción. Revisión asistida por IA, sin dictamen profesional externo. No modifica el alcance ni la aprobación de las herramientas V1.
## Fuentes primarias consultadas
- MX DOF 2026-05-01, arts. 58–71 y transitorios: https://dof.gob.mx/nota_detalle_popup.php?codigo=5786537
- MX PROFEDET prima vacacional: https://profedet.gob.mx/micrositio/index.php/prima-vacacional
- MX PROFEDET aguinaldo 2026: https://www.gob.mx/profedet/documentos/preguntas-frecuentes-aguinaldo-2026
- MX PROFEDET renuncia y despido, 2026: https://www.gob.mx/profedet/es/articulos/sabes-cuales-son-tus-derechos-en-caso-de-renuncia-o-despido-injustificado?idiom=es
- MX SAT RMF: https://www.sat.gob.mx/minisitio/NormatividadRMFyRGCE/ (Anexo 8 2026 localizado; 2027 no verificado).
- CO CST consolidado: https://cancilleria.gov.co/normograma/compilacion/docs/codigo_sustantivo_trabajo.htm
- CO Ley 2101: https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=166506
- CO Ley 2466: https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=260676 (resultados de búsqueda oficial; acceso completo falló en esta revisión).
- CO Decreto 116/1976: https://www1.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=3285
- CO Ministerio de Justicia: https://www.minjusticia.gov.co/programas-co/LegalApp/Paginas/Como-liquidar-un-contrato-de-trabajo.aspx
- CO jurisprudencia SL913-2026: localizada en https://archivodigitalapi.cortesuprema.gov.co/share/2026/9/Sentencias/SL913-2026.pdf ; revisión íntegra pendiente. No implementar sanción moratoria con esta referencia parcial.

## Registro por herramienta
| ID | Evidencia y alcance candidato | Bloqueo de aprobación |
|---|---|---|
| MX01 | Prima vacacional adicional mínima del 25%; caso fijo con días previamente determinados; salario de vacaciones separado | Proporcionalidad, días computables, salario variable, fiscalidad, revisión de LFT consolidada |
| MX02 | Aguinaldo anual mínimo 15 días; proporcional si no completa año según PROFEDET | Cómputo inclusivo de días, ausencias, año bisiesto, salario variable, ISR/exención y parámetros anuales |
| MX03 | SAT Anexo 8 2026 localizado | Tablas por periodo, subsidio, IMSS, UMA, topes, redondeo, método inverso, 2027; no reutilizar parámetros vencidos |
| MX04 | DOF 2026-05-01: semana ordinaria 48/46/44/42/40 para 2026–2030; tramo art.66 9/9/10/11/12. Adicionales art.66 100%, art.68 200%; límite de tramo excedente 4 h/semana y jornada total 12 h/día según texto reformado | Interpretación transición 2026, distribución diaria, descansos, prima dominical y combinaciones, cómputo de horas pagadas. No declarar cumplimiento del registro electrónico |
| MX05 | Finiquito: separar adeudos y prestaciones proporcionales; indemnización según supuesto | Arts.48/50/89/162, salarios base distintos, antigüedad y excepciones, litigios y fiscalidad |
| CO01 | CST 168: recargos nocturno 35%, extra diurna 25%, extra nocturna 75%, mutuamente excluyentes entre sí. Ley 2101 y 2466: 42 h semanales desde 2026-07-15, descanso obligatorio 90% desde 2026-07-01 y 100% desde 2027-07-01; nocturno 19:00–06:00 tras vigencia diferida. Art.167A: 2 h extras/día y 12/semana, excepciones sectoriales | Confirmar fecha exacta de transición nocturna con texto íntegro; divisor mensual, combinación recargo descanso, horas ordinarias ya pagadas, calendarios y jornadas especiales |
| CO02 | Ministerio Justicia: salarios, prestaciones pendientes e indemnizaciones cuando corresponda | Cada obligación por periodo y base propia; evitar doble pago; no determinar si despido es injustificado |
| CO03 | CST 253: último salario mensual si sin cambio últimos 3 meses, de otro modo promedio del último año o servicio menor. Decreto 116: interés anual 12% | Bases, auxilio transporte, días 360, anticipos, consignaciones e intereses bajo Ley 2466; no tratar depósito al fondo como pago directo |
| CO04 | CST 306: 30 días de salario/año, dos pagos semestrales, proporcional | Base y promedio, auxilio transporte, días 360, regímenes especiales |
| CO05 | Plantilla y conciliación local pueden reutilizar importación existente; no requiere inventar normas | Cálculo automático depende de cada regla aprobada; fórmulas no ejecutables de archivos importados, límites ZIP, inyección CSV, privacidad y compatibilidad |
| CO06 | CST 192: remuneración ordinaria al inicio del disfrute, excluye extra y descanso obligatorio; variable promedio año anterior | Diferenciar disfrute vs compensación y días hábiles vs base monetaria, vacaciones ya pagadas; revisar artículo 189 y proporcionalidad |
| CO07 | CST 64: término fijo salario del plazo restante; obra/labor mínimo 15 días; indefinido <10 SMMLV: 30 días primer año o menos +20/año posterior proporcional; >=10 SMMLV: 20 +15. Existen transitorios | Umbral oficial vigente, fracciones, base variable, estabilidad reforzada, casos históricos. Excluir sanción moratoria CST65, no sumar automáticamente; SL913-2026 requiere análisis independiente |

## Diseño de control previo a publicar
El control existente scripts/release-check.mjs verifica paquetes nacionales V1, no certifica nuevas herramientas. Para V3 se requiere un registro por toolId y branchId, fuente oficial, fechas effectiveFrom/effectiveTo, estado draft/approved/expired, evidencia de revisión identificable, casos independientes y estado de pruebas. La aprobación previa por país nunca se hereda. No activar rutas indexables ni modificar release.json V1 por esta investigación. Los fixtures anexos son casos candidatos manuales, no tests ejecutados ni aprobación profesional. Cálculo con datos desconocidos: rule_unavailable o review_required; nunca cero ni fallback silencioso. Los parámetros futuros publicados pueden registrarse, los no verificados permanecen bloqueados. Mantener precios, usuarios, cuenta, seis países, privacidad y canonical.
## Próximas decisiones
Revisar texto íntegro vigente de cada artículo y normas anuales; validar casos con fuente independiente y profesional local si el requisito del MASTER_SPEC se mantiene. El documento INTERNAL_LEGAL_REVIEW V1 llama opcional a la revisión externa, pero MASTER_SPEC histórico tiene requisitos más estrictos: resolver expresamente para V3 antes de publicar, no inventar revisión. Verificar SERP MX04/MX05 y depurar keywords antes de crear rutas. La comprobación de fuentes no equivale a aprobación de fórmulas.