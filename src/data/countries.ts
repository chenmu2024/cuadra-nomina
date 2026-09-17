export interface CountryGuide {
  code: "mx" | "es" | "co" | "ar" | "pe" | "cl";
  name: string;
  locale: string;
  payrollTerm: string;
  summary: string;
  focus: string;
  documentContext: string;
  reviewOrder: string;
  checks: string[];
  terms: string[];
  sources: Array<{ title: string; url: string }>;
  vacationToolPath: string;
}

export const COUNTRIES: CountryGuide[] = [
  {
    code: "mx",
    name: "México",
    locale: "es-MX",
    payrollTerm: "nómina y recibo de nómina",
    summary: "Recursos para revisar nómina, CFDI, prestaciones y el componente fijo del salario base de cotización.",
    focus: "La zona de México incluye las herramientas legales disponibles hoy en Cuadra Nómina. Sus reglas no se reutilizan en otros países.",
    documentContext: "El recibo fiscal de nómina se emite como CFDI. La revisión del pago y la del salario registrado ante el IMSS son controles relacionados, pero no equivalentes: una coincidencia del neto no valida por sí sola el salario base de cotización.",
    reviewOrder: "Primero cruza periodo, persona y conceptos del CFDI; después revisa las prestaciones que alimentan el factor; por último separa cualquier componente variable antes de comparar con el SBC registrado.",
    checks: [
      "Cruza el recibo de nómina con el CFDI emitido y el periodo pagado.",
      "Confirma antigüedad y prestaciones reales antes de usar una tabla de factor.",
      "Separa salario fijo, variable o mixto antes de interpretar el SBC.",
    ],
    terms: ["CFDI de nómina", "IMSS", "salario base de cotización", "factor de integración"],
    vacationToolPath: "/mx/calculadora-vacaciones/",
    sources: [
      { title: "SAT: recibo de nómina", url: "https://wwwmat.sat.gob.mx/consultas/97722/comprobante-de-nomina" },
      { title: "IMSS: salario base de cotización", url: "https://www.imss.gob.mx/pensiones/preguntas-frecuentes/salario-pensionable" },
    ],
  },
  {
    code: "es",
    name: "España",
    locale: "es-ES",
    payrollTerm: "nómina",
    summary: "Punto de partida para revisar nóminas, bases de cotización y diferencias entre periodos en España.",
    focus: "La revisión debe distinguir devengos, deducciones, líquido y bases. Cuadra Nómina no calcula cotizaciones españolas en esta versión.",
    documentContext: "Una nómina española reúne importes devengados, deducciones y líquido, mientras las bases de cotización sirven para controles distintos del pago neto. Por eso conviene comparar cada bloque por separado y no limitarse a una sola cifra final.",
    reviewOrder: "Empieza por periodo, contrato y jornada; continúa con cada devengo y deducción; termina contrastando bases y cotización en la fuente oficial correspondiente al régimen de la persona trabajadora.",
    checks: [
      "Compara devengos y deducciones por concepto, no solo el líquido final.",
      "Comprueba la base y el grupo de cotización aplicables al periodo.",
      "Documenta cambios de contrato, jornada o incidencias antes de corregir cifras.",
    ],
    terms: ["nómina", "líquido a percibir", "base de cotización", "Seguridad Social"],
    vacationToolPath: "/es/calculadora-vacaciones/",
    sources: [
      { title: "Seguridad Social: cotización y recaudación", url: "https://www.seg-social.es/wps/portal/wss/internet/Trabajadores/CotizacionRecaudacionTrabajadores/10721/10957/583?changeLanguage=es" },
      { title: "Agencia Tributaria: retenciones", url: "https://sede.agenciatributaria.gob.es/Sede/Retenciones.shtml" },
    ],
  },
  {
    code: "co",
    name: "Colombia",
    locale: "es-CO",
    payrollTerm: "nómina y desprendible de pago",
    summary: "Guía inicial para contrastar nómina, PILA y documento soporte de pago de nómina electrónica.",
    focus: "PILA y nómina electrónica cumplen funciones distintas. Esta zona ayuda a organizar la comparación, pero no genera ni transmite documentos a la DIAN.",
    documentContext: "La DIAN describe el documento soporte de pago como la composición de valores devengados, deducidos y su diferencia. PILA, en cambio, integra el reporte y pago de aportes al sistema de seguridad social y parafiscales.",
    reviewOrder: "Compara primero devengados y deducciones del periodo; revisa después novedades y aportes en PILA; finalmente confirma la generación, validación o ajuste del documento soporte en la DIAN.",
    checks: [
      "Separa valores devengados, deducidos y neto antes de comparar periodos.",
      "Contrasta novedades y aportes reportados mediante PILA.",
      "Verifica el documento soporte y sus ajustes en los canales de la DIAN.",
    ],
    terms: ["nómina electrónica", "PILA", "devengados", "deducciones"],
    vacationToolPath: "/co/calculadora-vacaciones/",
    sources: [
      { title: "DIAN: soporte de pago de nómina electrónica", url: "https://micrositios.dian.gov.co/sistema-de-facturacion-electronica/soporte-de-pago-de-nomina-electronica/" },
      { title: "Ministerio de Salud: Planilla Integrada de Liquidación de Aportes", url: "https://www2.minsalud.gov.co/proteccionsocial/Paginas/pila.aspx" },
    ],
  },
  {
    code: "ar",
    name: "Argentina",
    locale: "es-AR",
    payrollTerm: "recibo de sueldo",
    summary: "Recursos para ordenar la revisión de haberes, descuentos y recibos de sueldo en Argentina.",
    focus: "Los convenios colectivos y la situación de cada persona pueden cambiar los conceptos aplicables. Esta versión compara archivos, no liquida sueldos.",
    documentContext: "La información oficial argentina trata el recibo de sueldo como evidencia del pago y remite a requisitos mínimos de contenido. Los conceptos también dependen de la categoría y del convenio aplicable, por lo que no existe una plantilla numérica universal.",
    reviewOrder: "Verifica empleador, persona y periodo; clasifica haberes y descuentos; después confirma categoría, jornada y convenio antes de interpretar una diferencia en el neto.",
    checks: [
      "Compara haberes remunerativos y no remunerativos por separado.",
      "Revisa descuentos, periodo, categoría y convenio informado.",
      "Conserva el recibo y la evidencia del pago sin subir datos personales a esta web.",
    ],
    terms: ["recibo de sueldo", "haberes", "descuentos", "remuneración neta"],
    vacationToolPath: "/ar/calculadora-vacaciones/",
    sources: [
      { title: "Argentina.gob.ar: salario y recibo de sueldo", url: "https://www.argentina.gob.ar/node/12243" },
    ],
  },
  {
    code: "pe",
    name: "Perú",
    locale: "es-PE",
    payrollTerm: "planilla de pagos",
    summary: "Punto de partida para revisar planillas, T-Registro, PLAME y diferencias de pago en Perú.",
    focus: "La Planilla Electrónica reúne registros con obligaciones concretas. Cuadra Nómina no presenta T-Registro ni PLAME; solo ayuda a comparar archivos localmente.",
    documentContext: "SUNAT separa la Planilla Electrónica en T-Registro, que contiene información laboral, y PLAME, que reúne información mensual de pagos, seguridad social y otros datos. Una diferencia puede provenir de cualquiera de esos dos niveles.",
    reviewOrder: "Comprueba primero la situación laboral en T-Registro; contrasta luego ingresos, descuentos y aportes del mes; finalmente revisa PLAME y el cronograma aplicable antes de rectificar.",
    checks: [
      "Comprueba que altas, bajas y datos laborales coincidan con T-Registro.",
      "Contrasta ingresos, descuentos y aportes del periodo con PLAME.",
      "Documenta rectificaciones y revisa el cronograma oficial antes de declarar.",
    ],
    terms: ["planilla electrónica", "T-Registro", "PLAME", "boleta de pago"],
    vacationToolPath: "/pe/calculadora-vacaciones/",
    sources: [
      { title: "SUNAT: Planilla Electrónica", url: "https://www.gob.pe/institucion/sunat/pages/8071-planilla-electronica" },
      { title: "SUNAFIL: orientación laboral", url: "https://www.gob.pe/es/sunafil" },
    ],
  },
  {
    code: "cl",
    name: "Chile",
    locale: "es-CL",
    payrollTerm: "liquidación de remuneraciones",
    summary: "Recursos para revisar haberes, descuentos, líquido y cotizaciones en liquidaciones chilenas.",
    focus: "La comparación ayuda a localizar cambios entre liquidaciones; no determina cotizaciones ni reemplaza los registros exigidos al empleador.",
    documentContext: "La Dirección del Trabajo contempla comprobantes de pago de remuneraciones en formato electrónico cuando el medio permite fiscalización y garantiza fidelidad. La liquidación debe revisarse junto con sus anexos y respaldos, no como una cifra aislada.",
    reviewOrder: "Compara haberes imponibles y no imponibles; revisa descuentos y cotizaciones; termina confirmando el líquido y la conservación íntegra del comprobante del periodo.",
    checks: [
      "Compara haberes imponibles y no imponibles por concepto.",
      "Revisa descuentos y cotizaciones antes de validar el líquido a pago.",
      "Conserva el comprobante y confirma que el medio electrónico mantenga la fidelidad de la información.",
    ],
    terms: ["liquidación de sueldo", "remuneraciones", "haberes imponibles", "cotizaciones previsionales"],
    vacationToolPath: "/cl/calculadora-vacaciones/",
    sources: [
      { title: "Dirección del Trabajo: liquidación de remuneraciones", url: "https://www.dt.gob.cl/legislacion/1624/w3-propertyvalue-154001.html" },
      { title: "Dirección del Trabajo: Mi DT", url: "https://midt.dirtrab.cl/" },
    ],
  },
];
