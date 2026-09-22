import { describe, expect, it } from "vitest";
import releaseConfig from "../config/release.json";
import { buildMexicoRuleDocument, buildMexicoRuleVersionRegistry } from "./machine-rules";
import { RULE_SET } from "./rules";

describe("documento de reglas legible por máquinas", () => {
  it("usa la misma versión y los mismos valores que la calculadora", () => {
    const document = buildMexicoRuleDocument();
    expect(document.rulePack.id).toBe(RULE_SET.id);
    expect(document.rulePack.id).toBe(releaseConfig.ruleSet.id);
    expect(document.rules.factorIntegration.factorDisplayDecimals).toBe(RULE_SET.factorDisplayDecimals);
    expect(document.rules.vacation.bands).toEqual(RULE_SET.vacationBands);
  });

  it("publica únicamente versiones con evidencia disponible", () => {
    const registry = buildMexicoRuleVersionRegistry();
    expect(registry.current).toBe(RULE_SET.id);
    expect(registry.versions).toHaveLength(1);
    expect(registry.versions[0].id).toBe(RULE_SET.id);
  });
});
