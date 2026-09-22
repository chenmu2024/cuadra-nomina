import { getStatutoryVacationDays } from "./rules";
import { getCompletedServiceYears } from "./dates";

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

export interface CountryVacationInput {
  countryCode: CountryCode;
  startDate: string;
  referenceDate?: string;
  vacationYear?: number;
  previousEmployerYears?: number;
}

export interface CountryVacationResult {
  completedYears: number;
  vacationDays: number | null;
  vacationUnit: CountryRulePack["vacationUnit"];
  referenceDateUsed: string;
  referenceDescription: string;
}

export interface CountryVacationGoldenCase {
  label: string;
  input: CountryVacationInput;
  expected: Pick<CountryVacationResult, "completedYears" | "vacationDays">;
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
    ruleSetId: "AR-LCT-2026-09-2",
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
    sourceSummary: "Guía oficial de descanso vacacional: 30 días calendario en el régimen privado, sujeto al récord vacacional.",
    sources: [{ title: "Guía para el descanso vacacional", url: "https://cdn.www.gob.pe/uploads/document/file/2925494/guia_para_el_descanso_vacacional.pdf", article: "Récord vacacional" }],
    limitations: ["La duración anual es una referencia. El derecho efectivo requiere comprobar la jornada, el récord vacacional, el fraccionamiento y el régimen aplicable."],
    getVacationDays: (completedYears) => {
      validYears(completedYears);
      return completedYears === 0 ? null : 30;
    },
  },
  cl: {
    code: "cl",
    name: "Chile",
    ruleSetId: "CL-CT-2026-09-2",
    vacationUnit: "días hábiles",
    minimumDescription: "El Código del Trabajo fija 15 días hábiles tras más de un año de servicio.",
    sourceSummary: "Código del Trabajo, artículos 67 a 70, LeyChile (BCN).",
    sources: [{ title: "Código del Trabajo", url: "https://www.bcn.cl/leychile/navegar?idNorma=207436", article: "Artículos 67 a 70" }],
    limitations: ["Permite incorporar hasta 10 años anteriores reconocidos para el feriado progresivo. No aplica la zona austral de 20 días ni situaciones especiales."],
    getVacationDays: (completedYears) => {
      validYears(completedYears);
      if (completedYears === 0) return null;
      return 15 + Math.floor(Math.max(0, completedYears - 10) / 3);
    },
  },
};

export const COUNTRY_VACATION_GOLDEN_CASES: Record<CountryCode, CountryVacationGoldenCase[]> = {
  mx: [
    { label: "Primer aniversario", input: { countryCode: "mx", startDate: "2025-01-01", referenceDate: "2026-01-01" }, expected: { completedYears: 1, vacationDays: 12 } },
    { label: "Cinco años completos", input: { countryCode: "mx", startDate: "2021-09-22", referenceDate: "2026-09-22" }, expected: { completedYears: 5, vacationDays: 20 } },
  ],
  es: [
    { label: "Primer aniversario", input: { countryCode: "es", startDate: "2025-01-01", referenceDate: "2026-01-01" }, expected: { completedYears: 1, vacationDays: 30 } },
    { label: "Cinco años completos", input: { countryCode: "es", startDate: "2021-09-22", referenceDate: "2026-09-22" }, expected: { completedYears: 5, vacationDays: 30 } },
  ],
  co: [
    { label: "Primer aniversario", input: { countryCode: "co", startDate: "2025-01-01", referenceDate: "2026-01-01" }, expected: { completedYears: 1, vacationDays: 15 } },
    { label: "Cinco años completos", input: { countryCode: "co", startDate: "2021-09-22", referenceDate: "2026-09-22" }, expected: { completedYears: 5, vacationDays: 15 } },
  ],
  ar: [
    { label: "Cinco años al cierre anual", input: { countryCode: "ar", startDate: "2021-12-31", vacationYear: 2026 }, expected: { completedYears: 5, vacationDays: 14 } },
    { label: "Más de cinco años", input: { countryCode: "ar", startDate: "2020-12-31", vacationYear: 2026 }, expected: { completedYears: 6, vacationDays: 21 } },
  ],
  pe: [
    { label: "Primer aniversario", input: { countryCode: "pe", startDate: "2025-01-01", referenceDate: "2026-01-01" }, expected: { completedYears: 1, vacationDays: 30 } },
    { label: "Referencia anual", input: { countryCode: "pe", startDate: "2021-09-22", referenceDate: "2026-09-22" }, expected: { completedYears: 5, vacationDays: 30 } },
  ],
  cl: [
    { label: "Feriado progresivo", input: { countryCode: "cl", startDate: "2013-01-01", referenceDate: "2026-01-01" }, expected: { completedYears: 13, vacationDays: 16 } },
    { label: "Antigüedad anterior reconocida", input: { countryCode: "cl", startDate: "2023-01-01", referenceDate: "2026-01-01", previousEmployerYears: 10 }, expected: { completedYears: 3, vacationDays: 16 } },
  ],
};

export function getCountryRulePack(code: CountryCode): CountryRulePack {
  return COUNTRY_RULE_PACKS[code];
}

function getRecognizedPreviousEmployerYears(value: number | undefined): number {
  if (value == null) return 0;
  if (!Number.isInteger(value) || value < 0 || value > 10) {
    throw new Error("Los años anteriores reconocidos deben ser un entero entre 0 y 10.");
  }
  return value;
}

export function calculateArgentinaVacation(input: Pick<CountryVacationInput, "startDate" | "vacationYear">): CountryVacationResult {
  if (!Number.isInteger(input.vacationYear) || input.vacationYear! < 1900 || input.vacationYear! > 2200) {
    throw new Error("El año de vacaciones debe estar entre 1900 y 2200.");
  }
  const referenceDateUsed = `${input.vacationYear}-12-31`;
  const completedYears = getCompletedServiceYears(input.startDate, referenceDateUsed);
  const pack = getCountryRulePack("ar");
  return {
    completedYears,
    vacationDays: pack.getVacationDays(completedYears),
    vacationUnit: pack.vacationUnit,
    referenceDateUsed,
    referenceDescription: `Antigüedad calculada al 31 de diciembre de ${input.vacationYear}.`,
  };
}

export function calculateCountryVacation(input: CountryVacationInput): CountryVacationResult {
  if (input.countryCode === "ar") return calculateArgentinaVacation(input);
  const pack = getCountryRulePack(input.countryCode);
  if (!input.referenceDate) throw new Error("La fecha de consulta es obligatoria.");
  const referenceDateUsed = input.referenceDate;
  const completedYears = getCompletedServiceYears(input.startDate, referenceDateUsed);
  const vacationDays = input.countryCode === "cl"
    ? (() => {
        const previousEmployerYears = getRecognizedPreviousEmployerYears(input.previousEmployerYears);
        if (completedYears === 0) return null;
        return 15 + Math.floor(Math.max(0, completedYears + previousEmployerYears - 10) / 3);
      })()
    : pack.getVacationDays(completedYears);

  return {
    completedYears,
    vacationDays,
    vacationUnit: pack.vacationUnit,
    referenceDateUsed,
    referenceDescription: input.countryCode === "pe"
      ? "Duración anual de referencia; el derecho efectivo requiere validar jornada, récord vacacional y régimen aplicable."
      : input.countryCode === "cl" && (input.previousEmployerYears || 0) > 0
        ? `Incluye ${getRecognizedPreviousEmployerYears(input.previousEmployerYears)} año(s) anterior(es) reconocido(s).`
        : "Antigüedad calculada a la fecha de consulta.",
  };
}
