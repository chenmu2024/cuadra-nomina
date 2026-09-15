import releaseConfig from "../config/release.json" with { type: "json" };

export const RULE_SET = {
  id: releaseConfig.ruleSet.id,
  jurisdiction: "MX",
  effectiveFrom: "2023-01-01",
  reviewedAt: releaseConfig.professionalReview.reviewedAt || "Pendiente de revisión profesional",
  reviewedBy: releaseConfig.professionalReview.approved
    ? `${releaseConfig.professionalReview.reviewerName}, ${releaseConfig.professionalReview.credentials}`
    : "Revisión profesional pendiente",
  status: releaseConfig.ruleSet.status,
  yearDaysDenominator: "365",
  defaultAguinaldoDays: "15",
  defaultVacationPremiumPct: "25",
  vacationBands: [
    { fromServiceYear: 1, toServiceYear: 1, days: 12 },
    { fromServiceYear: 2, toServiceYear: 2, days: 14 },
    { fromServiceYear: 3, toServiceYear: 3, days: 16 },
    { fromServiceYear: 4, toServiceYear: 4, days: 18 },
    { fromServiceYear: 5, toServiceYear: 5, days: 20 },
    { fromServiceYear: 6, toServiceYear: 10, days: 22 },
    { fromServiceYear: 11, toServiceYear: 15, days: 24 },
    { fromServiceYear: 16, toServiceYear: 20, days: 26 },
    { fromServiceYear: 21, toServiceYear: 25, days: 28 },
    { fromServiceYear: 26, toServiceYear: 30, days: 30 },
    { fromServiceYear: 31, toServiceYear: 35, days: 32 },
  ],
  sources: [
    {
      title: "Ley Federal del Trabajo, artículos 76, 80 y 87",
      url: "https://www.diputados.gob.mx/LeyesBiblio/pdf/LFT.pdf",
    },
    {
      title: "Ley del Seguro Social, artículo 27",
      url: "https://www.diputados.gob.mx/LeyesBiblio/pdf/LSS.pdf",
    },
  ],
} as const;

export type SalaryType = "fijo" | "variable" | "mixto";

export function getStatutoryVacationDays(serviceYear: number): number {
  if (!Number.isInteger(serviceYear) || serviceYear < 1 || serviceYear > 35) {
    throw new Error("El año de servicio debe ser un entero entre 1 y 35.");
  }

  const band = RULE_SET.vacationBands.find(
    ({ fromServiceYear, toServiceYear }) =>
      serviceYear >= fromServiceYear && serviceYear <= toServiceYear,
  );

  if (!band) throw new Error("No existe una regla configurada para ese año de servicio.");
  return band.days;
}
