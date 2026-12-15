import {readAmount} from "./v3-money.mjs";
import {validDate} from "./v3-rule-registry.mjs";
const money=v=>{const n=readAmount(v);if(n.decimalPlaces()>2)throw Error("Importe inválido");return n;};
const settle=(amount,p)=>{const a=money(amount.toFixed(2)),paid=money(p),d=a.minus(paid);return {accrued:a.toFixed(2),paid:paid.toFixed(2),balance:d.gt(0)?d.toFixed(2):"0.00",excess:d.lt(0)?d.abs().toFixed(2):"0.00"};};
// Separate reference intervals and confirmed computable days. Totals must
// already be classified as legally includable; no inferred entitlement.
export function coVariableBenefit2026Draft(i){
 try{
  if(!validDate(i.date))return {status:"invalid_input"};
  if(!i.date.startsWith("2026-"))return {status:"rule_unavailable"};
  const kinds={prima:180,cesantias:360,vacation:360};
  if(i.scope!=="confirmed-variable-reference"||!Object.hasOwn(kinds,i.kind))return {status:"review_required"};
  const salary=money(i.confirmedSalaryTotal),transport=money(i.confirmedTransportTotal);
  const reference=readAmount(i.confirmedReferenceDays),eligible=readAmount(i.confirmedEligibleDays);
  if(!salary.gt(0)||!reference.isInteger()||reference.lte(0)||reference.gt(kinds[i.kind])||!eligible.isInteger()||eligible.gt(kinds[i.kind]))return {status:"invalid_input"};
  // Prima: same semester service and averaging period. For other concepts,
  // averaging window and accrual period can differ.
  if(i.kind==="prima"&&!reference.eq(eligible))return {status:"review_required"};
  if(i.kind==="vacation"&&!transport.isZero())return {status:"review_required"};
  if(i.kind==="cesantias"&&i.priorAdvance!=="none")return {status:"review_required"};
  const daily=salary.plus(transport).div(reference),monthly=daily.mul(30);
  const details={currency:"COP",referenceDays:reference.toString(),eligibleDays:eligible.toString(),confirmedSalaryTotal:salary.toFixed(2),confirmedTransportTotal:transport.toFixed(2),monthlyBase:monthly.toFixed(2),reviewStatus:"Candidato sobre período y factores salariales confirmados; no determina inclusión, elegibilidad ni suspensiones."};
  if(i.kind==="prima")return {status:"calculated",result:{...details,bonus:settle(monthly.mul(eligible).div(360),i.paid),sourceArticle:"CST 306; MinJusticia LegalApp"}};
  if(i.kind==="cesantias"){
   const principal=monthly.mul(eligible).div(360);
   return {status:"calculated",result:{...details,principal:settle(principal,i.paid),interest:settle(principal.mul("0.12").mul(eligible).div(360),i.interestPaid),sourceArticle:"CST 253; Ley 52 de 1975"}};
  }
  // Vacation enjoyment only (CST 192), not monetary compensation at exit.
  if(eligible.gt(30))return {status:"review_required"};
  return {status:"calculated",result:{...details,vacationPay:settle(daily.mul(eligible),i.paid),sourceArticle:"CST 192",reviewStatus:"Referencia de salario variable durante disfrute confirmado. No calcula derecho, días hábiles ni compensación por terminación."}};
 }catch{return {status:"invalid_input"};}
}
