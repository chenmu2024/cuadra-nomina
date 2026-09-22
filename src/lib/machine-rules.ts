import releaseConfig from "../config/release.json" with { type: "json" };
import { getCountryRulePack } from "./country-rules";
import { RULE_SET } from "./rules";

export function buildMexicoRuleDocument() {
  const vacationPack = getCountryRulePack("mx");
  const review = releaseConfig.ruleReviews.mx;

  return {
    schemaVersion: 1,
    country: "MX",
    rulePack: {
      id: RULE_SET.id,
      status: RULE_SET.status,
      effectiveFrom: RULE_SET.effectiveFrom,
      reviewedAt: RULE_SET.reviewedAt,
      reviewMethod: RULE_SET.reviewedBy,
    },
    rules: {
      factorIntegration: {
        scope: "Componente fijo estimado del salario base de cotización",
        formula: `(diasAno + diasAguinaldo + (diasVacaciones * primaVacacionalPct / 100)) / diasAno`,
        yearDays: Number(RULE_SET.yearDaysDenominator),
        defaultAguinaldoDays: Number(RULE_SET.defaultAguinaldoDays),
        defaultVacationPremiumPct: Number(RULE_SET.defaultVacationPremiumPct),
        factorDisplayDecimals: RULE_SET.factorDisplayDecimals,
        sbcDisplayDecimals: RULE_SET.sbcDisplayDecimals,
        roundingMode: RULE_SET.roundingMode,
      },
      vacation: {
        unit: vacationPack.vacationUnit,
        bands: RULE_SET.vacationBands,
      },
    },
    sources: RULE_SET.sources,
    limitations: [vacationPack.limitations[0], review.knownLimitations],
    verification: {
      officialSourcesVerified: review.officialSourcesVerified,
      goldenCasesPassed: review.goldenCasesPassed,
      automatedTestsPassed: review.automatedTestsPassed,
    },
    humanReadable: [
      "https://cuadranomina.com/mx/factor-de-integracion-imss/",
      "https://cuadranomina.com/mx/dias-de-vacaciones-mexico/",
      "https://cuadranomina.com/metodologia-editorial/",
    ],
  } as const;
}

export function buildMexicoRuleVersionRegistry() {
  const current = buildMexicoRuleDocument();
  return {
    schemaVersion: 1,
    country: "MX",
    current: current.rulePack.id,
    versions: [{
      id: current.rulePack.id,
      status: current.rulePack.status,
      effectiveFrom: current.rulePack.effectiveFrom,
      reviewedAt: current.rulePack.reviewedAt,
      url: "https://cuadranomina.com/rules/mx/current.json",
    }],
    note: "El registro solo enumera versiones publicadas con evidencia completa; no reconstruye versiones históricas no serializadas.",
  } as const;
}
