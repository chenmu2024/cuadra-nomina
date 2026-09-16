# Auditoría documental interna: privacidad y reglas de México

Fecha: 15 de septiembre de 2026. Elaborada con fuentes oficiales y pruebas del proyecto. Es una revisión interna de fuentes y funcionamiento, **no** una firma jurídica ni la aprobación de un profesional mexicano. No cambia `legal.reviewed`, `professionalReview.approved` ni el estado `DRAFT`.

## Reglas mexicanas comprobadas

| Punto | Fuente y comprobación | Límite de esta auditoría |
|---|---|---|
| Vacaciones | El [artículo 76 de la LFT](https://www.diputados.gob.mx/LeyesBiblio/pdf/LFT.pdf) fija al menos 12 días después de más de un año, +2 por cada año hasta 20 y, desde el sexto año, +2 por cada cinco años. Las bandas configuradas y sus bordes se prueban en `src/lib/factor.test.ts`. | La tabla del factor usa 12 días como referencia anual de prestaciones fijas durante el primer año de servicio; eso no equivale a vacaciones ya adquiridas. El criterio de integración antes del aniversario requiere validación profesional escrita. |
| Terminación antes del año | El artículo 79 de la LFT reconoce remuneración proporcional cuando termina la relación antes del primer año. | La calculadora de factor no liquida esa remuneración ni una terminación laboral. |
| Prima vacacional | El artículo 80 de la LFT establece al menos 25 %. La regla utiliza 25 % por defecto y admite prestaciones contractuales superiores. | La cifra aplicable a una persona concreta debe confirmarse; la herramienta solo compara el componente fijo configurado. |
| Aguinaldo | El artículo 87 de la LFT establece al menos 15 días y contempla pago proporcional a quien no cumplió el año. La regla utiliza 15 días por defecto. | El factor no calcula el pago proporcional de aguinaldo ni sustituye una liquidación. |
| SBC | El [artículo 27 de la LSS](https://www.diputados.gob.mx/LeyesBiblio/pdf/LSS.pdf) incluye varios pagos y prestaciones, con exclusiones legales. La herramienta calcula solo prestaciones fijas conocidas y separa salario variable o mixto sin emitir SBC fijo. | El resultado no es el SBC completo ni una determinación válida para presentar movimientos. |
| Denominador y redondeo | El modelo implementado emplea 365 y redondeo decimal `half-up`; hay pruebas para fecha en año bisiesto, factor a cuatro decimales y SBC mostrado a dos. | Ninguno de esos detalles se presenta como mandato literal de los artículos citados. El criterio operativo y los casos dorados siguen pendientes de aprobación profesional. |

Fuentes consultadas: textos vigentes de la Cámara de Diputados; la LFT indica última reforma del 14-05-2026 y la LSS del 15-01-2026. Una reforma posterior exige volver a revisar las reglas y el contenido antes de cambiar su estado.

## Aviso y términos para público hispanohablante

- El sitio publica `CuadraNomina` como nombre operativo y la República Popular China como país de operación, pero no consta identidad de la persona física ni dirección postal completa. No se debe inventar una dirección. La exigencia concreta debe resolverla una revisión legal de los mercados donde se ofrecen cuentas y servicios.
- La [Comisión Europea](https://commission.europa.eu/law/law-topic/data-protection/information-individuals_en) enumera, para el tratamiento sujeto a RGPD, información sobre identidad del responsable, finalidad, base jurídica, categorías, conservación, destinatarios y transferencias fuera de la UE, además de derechos. El borrador actual no fija aún una base jurídica, plazos y transferencias confirmados para usuarios europeos; no debe declararse revisado.
- La cuenta con Google y Cloudflare D1 ya está configurada; el aviso se ajustó para no describirla como una integración futura. El pago con Waffo Pancake está habilitado en producción para los dos planes mensuales, pero la prueba real de OAuth, Checkout, webhook, cookies, exportación, borrado y los registros efectivos sigue pendiente.
- Las condiciones de reembolso e incumplimiento aparecen en `/terminos/`, pero su compatibilidad con la venta alojada por Waffo y las normas obligatorias de cada mercado debe verificarse antes de cobrar. Esta auditoría no aprueba el texto contractual.

## Evidencia necesaria antes de retirar los bloqueos

1. Revisión jurídica real de `/privacidad/`, `/terminos/`, identidad y domicilio del operador, conservación, proveedores y mercados atendidos; registrar nombre, fecha, alcance y correcciones autorizadas fuera de este documento.
2. Revisión profesional mexicana escrita de la versión de regla, año de servicio, fórmula, 365, redondeo y casos dorados en `docs/PROFESSIONAL_REVIEW_RECORD.md`. Nunca completar nombre o credenciales sin evidencia y permiso de publicación.
3. Repetir las pruebas tras cada corrección; solo entonces crear una nueva versión de regla sin `DRAFT` y actualizar los indicadores de lanzamiento.

