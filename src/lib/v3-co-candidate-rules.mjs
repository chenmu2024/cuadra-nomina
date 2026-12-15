import {validDate} from "./v3-rule-registry.mjs";
import {readAmount} from "./v3-money.mjs";
// Evidence-backed candidate parameters, not production approvals.
// Ley 2101 art.3: gradual ordinary weekly maxima, early adoption permitted.
// Only dates from the first transition through the end of 2026 verified here.
const weekly=[
 ["2023-07-15","2024-07-14",47],
 ["2024-07-15","2025-07-14",46],
 ["2025-07-15","2026-07-14",44],
 ["2026-07-15","2026-12-31",42]
];
export function coWeeklyHoursDraft(date,confirmedContractHours){
 if(!validDate(date))return {status:"invalid_input"};
 const rule=weekly.find(([from,to])=>from<=date&&date<=to);
 if(!rule)return {status:"rule_unavailable"};
 if(confirmedContractHours!==undefined&&(!Number.isInteger(confirmedContractHours)||confirmedContractHours<=0||confirmedContractHours>rule[2]))return {status:"review_required"};
 return {status:"draft",statutoryMaximum:rule[2],contractHours:confirmedContractHours??null,source:"Ley 2101 de 2021, art. 3",effectiveFrom:rule[0],effectiveTo:rule[1]};
}
// Ley 2466 art.64: 8.33% monthly advance deposit to the fund.
// This arithmetic does not decide eligibility, commencement, payroll period,
// final annual balance, transport entitlement, interest or access to funds.
export function coAdvanceDepositDraft({confirmedMonthlyBase,alreadyDeposited,regimeConfirmed}){
 if(regimeConfirmed!==true)return {status:"review_required"};
 try{
  const base=readAmount(confirmedMonthlyBase),paid=readAmount(alreadyDeposited);
  if(!base.gt(0)||paid.decimalPlaces()>2)return {status:"invalid_input"};
  const obligation=readAmount(base.mul("8.33").div(100).toFixed(2)),delta=obligation.minus(paid);
  return {status:"draft",currency:"COP",destination:"fondo de cesantías",amount:obligation.toFixed(2),deposited:paid.toFixed(2),balance:delta.gt(0)?delta.toFixed(2):"0.00",excess:delta.lt(0)?delta.abs().toFixed(2):"0.00",rate:"8.33"};
 }catch{return {status:"invalid_input"}}
}
