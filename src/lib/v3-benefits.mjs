import { readAmount } from "./v3-money.mjs";
import { selectRule } from "./v3-rule-registry.mjs";
import manifest from "../config/v3-tool-rules.json" with { type: "json" };

// Internal, unapproved calculation primitives. All bases, eligible units,
// and period conventions must be independently established; no legal defaults.
const positive = value => {
  const x=readAmount(value);
  if (!x.gt(0)) throw new Error("La base o el divisor debe ser mayor que cero.");
  return x;
};
const fraction = (units, denominator) => {
  const d=positive(denominator), n=readAmount(units);
  if (n.gt(d)) throw new Error("El periodo elegible supera el periodo de referencia.");
  return n.div(d);
};
const settle = (amount, paid) => {
  // Settlement uses the rounded obligation, matching the reported payable.
  const gross=readAmount(amount.toFixed(2)), credited=readAmount(paid);
  if (credited.decimalPlaces()>2) throw new Error("El pago registrado admite hasta dos decimales.");
  const diff=gross.minus(credited);
  return { accrued:gross.toFixed(2),paid:credited.toFixed(2),balance:diff.gt(0)?diff.toFixed(2):"0.00",excess:diff.lt(0)?diff.abs().toFixed(2):"0.00" };
};
export function vacationPremiumDraft(input) {
  const vacationPay=positive(input.dailyBase).mul(readAmount(input.eligibleVacationDays));
  const percent=readAmount(input.premiumPercent);
  return {currency:"MXN",vacationPay:vacationPay.toFixed(2),premium:settle(vacationPay.mul(percent).div(100),input.premiumPaid)};
}
export function annualBonusDraft(input) {
  const gross=positive(input.dailyBase).mul(readAmount(input.annualBonusDays)).mul(fraction(input.eligibleDays,input.periodDays));
  return {currency:"MXN",bonus:settle(gross,input.paid)};
}
export function serviceBonusDraft(input) {
  const gross=positive(input.monthlyBase).mul(fraction(input.eligibleDays,input.periodDays));
  return {currency:"COP",bonus:settle(gross,input.paid)};
}
export function severanceSavingsDraft(input) {
  const principal=positive(input.monthlyBase).mul(fraction(input.eligibleDays,input.periodDays));
  const interestBase=readAmount(input.confirmedInterestBase);
  const interest=interestBase.mul(readAmount(input.annualInterestPercent)).div(100).mul(fraction(input.interestEligibleDays,input.interestPeriodDays));
  return {currency:"COP",principal:settle(principal,input.principalCredited),interest:settle(interest,input.interestPaid)};
}
export function vacationCompensationDraft(input) {
  const gross=positive(input.dailyBase).mul(readAmount(input.eligibleCompensationUnits));
  return {currency:"COP",compensation:settle(gross,input.paid)};
}
const engines={
  MX01:{country:"mx",branch:"fixed",fn:vacationPremiumDraft,parameters:["premiumPercent"]},
  MX02:{country:"mx",branch:"proportional",fn:annualBonusDraft,parameters:["annualBonusDays","periodDays"]},
  CO04:{country:"co",branch:"proportional",fn:serviceBonusDraft,parameters:["periodDays"]},
  CO03:{country:"co",branch:"principal",fn:severanceSavingsDraft,parameters:["periodDays","annualInterestPercent","interestPeriodDays"]},
  CO06:{country:"co",branch:"compensation",fn:vacationCompensationDraft,parameters:[]},
};
// Only public-facing entry point for these candidate engines. No enabled rules
// exist in the actual manifest. The supported inputs are prevalidated bases,
// not raw employment facts. Keep other scenarios blocked until implemented.
export function calculateBenefit(request) {
  const engine=engines[request?.toolId];
  if (!engine || !Object.hasOwn(engines,request.toolId) || request.country!==engine.country || request.branch!==engine.branch)
    return {status:"review_required"};
  const selected=selectRule(manifest,request);
  if (selected.status!=="approved") return {status:selected.status};
  // CO03 has two independent legal determinations; both must be approved.
  const interestRule=request.toolId==="CO03"?selectRule(manifest,{...request,branch:"interest"}):null;
  if (interestRule && interestRule.status!=="approved") return {status:"rule_unavailable"};
  try {
    const parameters={...selected.rule.parameters,...(interestRule?.rule.parameters??{})};
    const input={...request.input};
    for(const key of engine.parameters) {
      if (typeof parameters[key]!=="string") return {status:"rule_unavailable"};
      // Approved parameters always override user-provided values.
      input[key]=parameters[key];
    }
    return {status:"calculated",ruleVersion:selected.rule.version,
      ...(interestRule?{interestRuleVersion:interestRule.rule.version}:{}),result:engine.fn(input)};
  } catch { return {status:"invalid_input"}; }
}
