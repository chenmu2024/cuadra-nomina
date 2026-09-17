import { getStatutoryVacationDays } from "./rules";

export type CountryCode = "mx" | "es" | "co" | "ar" | "pe" | "cl";

export interface CountryRulePack {
  code: CountryCode;
  name: string;
  ruleSetId: string;
  vacationUnit: "días naturales" | "días hábiles" | "días laborables" | "días corridos" | "días calendario";
  minimumDescription: string;
  sourceSummary: string;
  limitations: string[];
  getVacationDays: (completedYears: number) => number | null;
}

const validYears = (completedYears: number) => {
  if (!Number.isInteger(completedYears) || completedYears < 0 || completedYears > 50) {
    throw new Error("Los años completos deben ser un entero entre 0 y 50.");
  }
};

export const COUNTRY_RULE_PACKS: Record<CountryCode, CountryRulePack> = {
  mx: {
    code: "mx",
    name: "México",
    ruleSetId: "MX-LFT-LSS-2026-09-1",
    vacationUnit: "días laborables",
    minimumDescription: "La escala vigente parte de 12 días al completar el primer año.",
    sourceSummary: "Ley Federal del Trabajo, artículos 76 y 80, y decreto publicado en el DOF.",
    limitations: ["No calcula proporcionalidad, saldos, fechas de disfrute ni prima vacacional."],
    getVacationDays: (completedYears) => {
      validYears(completedYears);
      return completedYears === 0 ? null : getStatutoryVacationDays(Math.min(completedYears, 35));
    },
  },
  es: {
    code: "es",
    name: "España",
    ruleSetId: "ES-ET-2026-09-1",
    vacationUnit: "días naturales",
    minimumDescription: "El Estatuto de los Trabajadores fija un mínimo de 30 días naturales por año.",
    sourceSummary: "Estatuto de los Trabajadores, artículo 38 (BOE-A-2015-11430).",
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
