import {coConfirmedDaysCeiling} from "./v6-co-confirmed-days.mjs";
import {validDate} from "./v3-rule-registry.mjs";
import {readAmount} from "./v3-money.mjs";
import {serviceBonusDraft,severanceSavingsDraft} from "./v3-benefits.mjs";
// Ordinary annualized private employment, fixed monthly salary throughout
// the relevant period, no advances or special regimes. Confirm applicable
// transport allowance and computable days; do not infer entitlement.
function common(input,max){
 if(!validDate(input.periodEnd))return {status:"invalid_input"};
 if(!input.periodEnd.startsWith("2026-"))return {status:"rule_unavailable"};
 if(input.regime!=="ordinary-fixed")return {status:"review_required"};
 const salary=readAmount(input.monthlySalary),transport=readAmount(input.confirmedTransport),days=readAmount(input.confirmedEligibleDays);
 if(!salary.gt(0)||salary.decimalPlaces()>2||transport.decimalPlaces()>2||!days.isInteger()||days.gt(max))return {status:"invalid_input"};
 // Bound confirmed days without rejecting the 30-day monthly convention.
 const from=max===180&&input.periodEnd.slice(5,7)>"06"?"2026-07-01":"2026-01-01";
 const elapsed=coConfirmedDaysCeiling(from,input.periodEnd);
 if(days.gt(elapsed))return {status:"invalid_input"};
 const base=salary.plus(transport);
 return {base,days};
}
const evidence={sourceArticle:"CST 249, 253, 306; Ministerio de Justicia LegalApp",reviewStatus:"Cálculo candidato; requiere revisión."};
export function coServiceBonus2026Draft(input){
 try{
  const r=common(input,180);if(r.status)return r;
  const half=input.periodEnd.slice(5,7)<="06"?"2026-01-01 / 2026-06-30":"2026-07-01 / 2026-12-31";
  return {status:"calculated",result:{...evidence,semester:half,monthlyBase:r.base.toFixed(2),eligibleDays:r.days.toString(),periodDays:360,...serviceBonusDraft({monthlyBase:r.base.toString(),eligibleDays:r.days.toString(),periodDays:"360",paid:input.paid})}};
 }catch{return {status:"invalid_input"};}
}
export function coAnnualSeverance2026Draft(input){
 try{
  const r=common(input,360);if(r.status)return r;
  if(input.priorAdvance!=="none")return {status:"review_required"};
  const principal=r.base.mul(r.days).div(360);
  // Retain calculation precision through interest, round outputs separately.
  const interest=principal.mul("0.12").mul(r.days).div(360);
  const settle=(x,p)=>{const obligation=readAmount(x.toFixed(2)),paid=readAmount(p);if(paid.decimalPlaces()>2)throw Error("Pago inválido.");const delta=obligation.minus(paid);return {accrued:obligation.toFixed(2),paid:paid.toFixed(2),balance:delta.gt(0)?delta.toFixed(2):"0.00",excess:delta.lt(0)?delta.abs().toFixed(2):"0.00"};};
  return {status:"calculated",result:{...evidence,currency:"COP",monthlyBase:r.base.toFixed(2),eligibleDays:r.days.toString(),periodDays:360,annualInterestPercent:"12",principal:settle(principal,input.principalCredited),interest:settle(interest,input.interestPaid)}};
 }catch{return {status:"invalid_input"};}
}
