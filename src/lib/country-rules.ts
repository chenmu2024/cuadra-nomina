import { getStatutoryVacationDays } from "./rules";

export type CountryCode = "mx" | "es" | "co" | "ar" | "pe" | "cl";

export interface CountryRulePack {
  code: CountryCode;
  name: string;
  ruleSetId: string;
  vacationUnit: "días naturales" | "días hábiles" | "días laborables" | "días corridos" | "días calendario";
  minimumDescription: string;
  sourceSummary: string;
  sources: Array<{ title: string; url: string; article: string }>;
  limitations: string[];
  getVacationDays: (completedYears: number) => number | null;
}

const validYears = (completedYears: number) => {
  if (!Number.isInteger(completedYears) || completedYears < 0 || completedYears > 100) {
    throw new Error("Los años completos deben ser un entero entre 0 y 100.");
  }
};

export const COUNTRY_RULE_PACKS: Record<CountryCode, CountryRulePack> = {
  mx: {
    code: "mx",
    name: "México",
    ruleSetId: "MX-LFT-LSS-2026-09-2",
    vacationUnit: "días laborables",
    minimumDescription: "La escala vigente parte de 12 días al completar el primer año.",
    sourceSummary: "Ley Federal del Trabajo, artículos 76 y 80, y decreto publicado en el DOF.",
    sources: [{ title: "Ley Federal del Trabajo", url: "https://www.diputados.gob.mx/LeyesBiblio/pdf/LFT.pdf", article: "Artículos 76 y 80" }],
    limitations: ["No calcula proporcionalidad, saldos, fechas de disfrute ni prima vacacional."],
    getVacationDays: (completedYears) => {
      validYears(completedYears);
      return completedYears === 0 ? null : getStatutoryVacationDays(completedYears);
    },
  },
  es: {
    code: "es",
    name: "España",
    ruleSetId: "ES-ET-2026-09-1",
    vacationUnit: "días naturales",
    minimumDescription: "El Estatuto de los Trabajadores fija un mínimo de 30 días naturales por año.",
    sourceSummary: "Estatuto de los Trabajadores, artículo 38 (BOE-A-2015-11430).",
    sources: [{ title: "Estatuto de los Trabajadores", url: "https://www.boe.es/buscar/act.php?id=BOE-A-2015-11430", article: "Artículo 38" }],
    limitations: ["El convenio colectivo o contrato puede mejorar el mínimo y definir el cómputo práctico."],
    getVacationDays: (completedYears) => {
      validYears(completedYears);
      return completedYears === 0 ? null : 30;
    },
  },
  co: {
    code: "co",
    name: "Colombia",
    ruleSetId: "CO-CST-2026-09-1",
    vacationUnit: "días hábiles",
    minimumDescription: "El Código Sustantivo del Trabajo reconoce 15 días hábiles por cada año de servicio.",
    sourceSummary: "Código Sustantivo del Trabajo, artículo 186, Gestor Normativo oficial.",
    sources: [{ title: "Código Sustantivo del Trabajo", url: "https://www1.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=199983", article: "Artículo 186" }],
    limitations: ["No calcula compensación, fracciones, regímenes especiales ni pagos de prima o cesantías."],
    getVacationDays: (completedYears) => {
      validYears(completedYears);
      return completedYears === 0 ? null : 15;
    },
  },
  ar: {
    code: "ar",
    name: "Argentina",
    ruleSetId: "AR-LCT-2026-09-1",
    vacationUnit: "días corridos",
    minimumDescription: "La Ley de Contrato de Trabajo aplica tramos de 14, 21, 28 y 35 días corridos.",
    sourceSummary: "Ley 20.744, artículo 150, texto actualizado en Argentina.gob.ar.",
    sources: [{ title: "Ley de Contrato de Trabajo 20.744", url: "https://www.argentina.gob.ar/normativa/nacional/25552/actualizacion", article: "Artículo 150" }],
    limitations: ["La antigüedad se determina al 31 de diciembre; no calcula proporcionalidad ni convenios especiales."],
    getVacationDays: (completedYears) => {
      validYears(completedYears);
      if (completedYears === 0) return null;
      if (completedYears <= 5) return 14;
      if (completedYears <= 10) return 21;
      if (completedYears <= 20) return 28;
      return 35;
    },
  },
  pe: {
    code: "pe",
    name: "Perú",
    ruleSetId: "PE-DL713-2026-09-1",
    vacationUnit: "días calendario",
    minimumDescription: "La actividad privada reconoce 30 días calendario por cada año completo, sujeto al récord vacacional.",
    sourceSummary: "SUNAFIL y MTPE: descanso vacacional de 30 días calendario en el régimen privado.",
    sources: [{ title: "Decreto Legislativo 713", url: "https://www.mef.gob.pe/contenidos/tribu_fisc/jurisprude/acuer_sala/2005/acuerdo/35-2005.pdf", article: "Artículo 10" }],
    limitations: ["No verifica jornada, récord vacacional, fraccionamiento ni regímenes laborales especiales."],
    getVacationDays: (completedYears) => {
      validYears(completedYears);
      return completedYears === 0 ? null : 30;
    },
  },
  cl: {
    code: "cl",
    name: "Chile",
    ruleSetId: "CL-CT-2026-09-1",
    vacationUnit: "días hábiles",
    minimumDescription: "El Código del Trabajo fija 15 días hábiles tras más de un año de servicio.",
    sourceSummary: "Código del Trabajo, artículos 67 a 70, LeyChile (BCN).",
    sources: [{ title: "Código del Trabajo", url: "https://www.bcn.cl/leychile/navegar?idNorma=207436", article: "Artículos 67 a 70" }],
    limitations: ["No aplica feriado progresivo de empleadores anteriores ni la zona austral de 20 días."],
    getVacationDays: (completedYears) => {
      validYears(completedYears);
      if (completedYears === 0) return null;
      return 15 + Math.floor(Math.max(0, completedYears - 10) / 3);
    },
  },
};

export function getCountryRulePack(code: CountryCode): CountryRulePack {
  return COUNTRY_RULE_PACKS[code];
}
