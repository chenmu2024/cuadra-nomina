import {validDate} from "./v3-rule-registry.mjs";
import {readAmount} from "./v3-money.mjs";
import {getStatutoryVacationDays} from "./rules.ts";
import {vacationPremiumDraft,annualBonusDraft} from "./v3-benefits.mjs";

// Source-backed candidate calculations for 2026, ordinary private employment,
// fixed daily salary, gross amounts only. Never use these as public approval.
const YEAR="2026", FROM=YEAR+"-01-01", TO=YEAR+"-12-31";
const knownDate=d=>validDate(d)&&d>=FROM&&d<=TO;
const optional=(value,min)=>{
 if(value===undefined||value==="")return readAmount(String(min));
 const x=readAmount(value);if(x.lt(min))throw Error("Prestación inferior al mínimo.");return x;
};
const whole=v=>{const n=readAmount(v);if(!n.isInteger()||n.gt(365))throw Error("Número de días inválido.");return n;};
const out=(result,details)=>({status:"calculated",result:{...details,...result,reviewStatus:"Cálculo candidato bruto; no aprobado para publicación."}});
export function mxVacationFixed2026Draft(input){
 try{
  if(!validDate(input.startDate)||!validDate(input.anniversaryDate)||input.startDate>=input.anniversaryDate)return {status:"invalid_input"};
  if(!knownDate(input.anniversaryDate))return {status:"rule_unavailable"};
  // Leap-day employment anniversaries and non-anniversary accrual require review.
  if(input.startDate.slice(5)==="02-29"||input.startDate.slice(5)!==input.anniversaryDate.slice(5))return {status:"review_required"};
  const years=Number(input.anniversaryDate.slice(0,4))-Number(input.startDate.slice(0,4));
  if(years<1||years>100)return {status:"review_required"};
  const minimum=getStatutoryVacationDays(years);
  const annual=optional(input.contractVacationDays,minimum);
  if(!annual.isInteger()||annual.gt(365))return {status:"invalid_input"};
  const rate=optional(input.contractPremiumPercent,25);
  const payDays=input.daysToPay===""||input.daysToPay===undefined?annual:readAmount(input.daysToPay);
  if(payDays.gt(annual))return {status:"review_required"};
  const result=vacationPremiumDraft({dailyBase:input.dailyBase,eligibleVacationDays:payDays.toString(),premiumPercent:rate.toString(),premiumPaid:input.premiumPaid});
  return out(result,{completedYears:years,statutoryVacationDays:minimum,annualVacationDays:annual.toString(),daysToPay:payDays.toString(),premiumPercent:rate.toString(),anniversaryDate:input.anniversaryDate,sourceArticle:"LFT 76 y 80"});
 }catch{return {status:"invalid_input"};}
}
export function mxAnnualBonusFixed2026Draft(input){
 try{
  if(!validDate(input.startDate)||!validDate(input.periodEnd)||input.startDate>input.periodEnd)return {status:"invalid_input"};
  if(!knownDate(input.periodEnd))return {status:"rule_unavailable"};
  const from=input.startDate<FROM?FROM:input.startDate;
  const calendarDays=1+(Date.parse(input.periodEnd+"T00:00:00Z")-Date.parse(from+"T00:00:00Z"))/86400000;
  const excluded=whole(input.confirmedExcludedDays);
  if(excluded.gt(calendarDays))return {status:"invalid_input"};
  const eligible=readAmount(String(calendarDays)).minus(excluded);
  const entitlement=optional(input.contractBonusDays,15);
  if(entitlement.gt(365))return {status:"invalid_input"};
  const result=annualBonusDraft({dailyBase:input.dailyBase,annualBonusDays:entitlement.toString(),eligibleDays:eligible.toString(),periodDays:"365",paid:input.paid});
  return out(result,{periodFrom:from,periodEnd:input.periodEnd,calendarDays,excludedDays:excluded.toString(),eligibleDays:eligible.toString(),periodDays:365,annualBonusDays:entitlement.toString(),sourceArticle:"LFT 87"});
 }catch{return {status:"invalid_input"};}
}
