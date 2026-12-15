import {readAmount} from "./v3-money.mjs";
import {validDate} from "./v3-rule-registry.mjs";
import {getStatutoryVacationDays} from "./rules.ts";
import {mxAnnualBonusFixed2026Draft} from "./v3-mx-fixed-benefits.mjs";
const money=v=>{const x=readAmount(v);if(x.decimalPlaces()>2)throw Error("Importe inválido");return x;};
const invalid=()=>({status:"invalid_input"}),review=()=>({status:"review_required"}),unavailable=()=>({status:"rule_unavailable"});
const result=x=>({status:"calculated",result:{currency:"MXN",...x,reviewStatus:"Candidato 2026; confirme régimen, bases y derechos. No aprobado para publicación."}});
const min=(a,b)=>a.lt(b)?a:b,zero=()=>money("0");
const settle=(x,p)=>{const a=money(x.toFixed(2)),paid=money(p),d=a.minus(paid);return {accrued:a.toFixed(2),paid:paid.toFixed(2),balance:d.gt(0)?d.toFixed(2):"0.00",excess:d.lt(0)?d.abs().toFixed(2):"0.00"};};
const rate=v=>{const r=readAmount(v);if(r.lt(25)||r.gt(1000))throw Error("Prima inferior al mínimo o fuera de rango");return r;};
// Art.79: current service year proportional payment only upon confirmed exit.
// No assumption that active employment permits cash substitution of vacation.
export function mxProportionalVacation2026Draft(i){
 try{
  if(!validDate(i.date)||!validDate(i.startDate)||i.startDate>i.date)return invalid();
  if(!i.date.startsWith("2026-"))return unavailable();
  if(i.scope!=="confirmed-proportional-termination"||i.startDate.slice(5)==="02-29")return review();
  let from="2026-"+i.startDate.slice(5);if(from>i.date)from="2025-"+i.startDate.slice(5);if(from<i.startDate)from=i.startDate;
  const completed=Number(from.slice(0,4))-Number(i.startDate.slice(0,4));
  if(completed<0||completed>=100||completed>0&&from===i.date)return review();
  const next=String(Number(from.slice(0,4))+1)+"-"+from.slice(5),denom=(Date.parse(next)-Date.parse(from))/86400000;
  const days=readAmount(i.confirmedEligibleDays),elapsed=1+(Date.parse(i.date)-Date.parse(from))/86400000;
  if(!days.isInteger()||days.gt(elapsed)||days.gt(denom))return invalid();
  const base=money(i.dailyBase),statutory=getStatutoryVacationDays(completed+1),annual=i.contractVacationDays===""?readAmount(String(statutory)):readAmount(i.contractVacationDays),pct=rate(i.premiumPercent);
  if(!base.gt(0)||!annual.isInteger()||annual.lt(statutory)||annual.gt(365))return invalid();
  const vacation=base.mul(annual).mul(days).div(denom);
  return result({completedYears:completed,annualVacationDays:annual.toString(),eligibleDays:days.toString(),periodDays:denom,proportionalVacationDays:annual.mul(days).div(denom).toFixed(6),compensation:settle(vacation,i.vacationPaid),premium:settle(vacation.mul(pct).div(100),i.premiumPaid),sourceArticle:"LFT 76, 79 y 80"});
 }catch{return invalid();}
}
// Art.80: apply premium to already confirmed ordinary vacation remuneration.
// Do not invent a general averaging rule for variable vacation salary.
export function mxVariableVacationPremium2026Draft(i){
 try{
  if(!validDate(i.date))return invalid();if(!i.date.startsWith("2026-"))return unavailable();
  if(i.scope!=="confirmed-variable-vacation-remuneration")return review();
  const pay=money(i.confirmedVacationPay),pct=rate(i.premiumPercent);if(!pay.gt(0))return invalid();
  return result({vacationPay:pay.toFixed(2),premiumPercent:pct.toString(),premium:settle(pay.mul(pct).div(100),i.premiumPaid),sourceArticle:"LFT 80; PROFEDET"});
 }catch{return invalid();}
}
// PROFEDET distinguishes piecework from commercial agents. Confirm the
// appropriate reference window and includable income, do not infer classification.
export function mxVariableBonus2026Draft(i){
 try{
  if(!validDate(i.date)||!validDate(i.startDate)||i.startDate>i.date)return invalid();
  if(!i.date.startsWith("2026-"))return unavailable();
  if(i.scope!=="confirmed-variable-bonus-reference"||!["piecework","commercial-agent"].includes(i.salaryType))return review();
  const income=money(i.confirmedReferenceIncome),days=readAmount(i.confirmedReferenceDays);
  if(!income.gt(0)||!days.isInteger()||days.lte(0)||days.gt(366))return invalid();
  if(i.salaryType==="piecework"&&!days.eq(30))return review();
  const elapsed=1+(Date.parse(i.date)-Date.parse(i.startDate))/86400000;if(days.gt(elapsed))return invalid();
  const average=income.div(days);
  // Match fixed candidate input precision; expose the rounding convention.
  const base=average.toFixed(8);
  const r=mxAnnualBonusFixed2026Draft({...i,periodEnd:i.date,dailyBase:base});
  if(r.status!=="calculated")return r;
  return result({...r.result,referenceDays:days.toString(),confirmedReferenceIncome:income.toFixed(2),dailyAverage:base,salaryType:i.salaryType,sourceArticle:"LFT 87; PROFEDET preguntas frecuentes aguinaldo",reviewStatus:"Promedio confirmado, base redondeada a ocho decimales. No determina inclusión salarial ni período de referencia."});
 }catch{return invalid();}
}
// Art.73/75: full ordinary paid rest day worked, no overtime overlap.
// Sunday premium separately added when actually Sunday.
export function mxRestDay2026Draft(i){
 try{
  if(!validDate(i.date))return invalid();if(!i.date.startsWith("2026-"))return unavailable();
  if(i.scope!=="confirmed-full-rest-day"||!["weekly-rest","mandatory-holiday"].includes(i.restType))return review();
  const wage=money(i.dailyWage);if(!wage.gt(0))return invalid();
  const sunday=new Date(i.date+"T00:00:00Z").getUTCDay()===0,pct=rate(i.sundayPremiumPercent);
  const work=wage.mul(2),premium=sunday?wage.mul(pct).div(100):zero();
  return result({dailyWage:wage.toFixed(2),restType:i.restType,sunday,restWage:settle(wage,i.restWagePaid),workPay:settle(work,i.workPaid),sundayPremium:settle(premium,i.sundayPaid),totalGross:wage.plus(work).plus(premium).toFixed(2),totalBalance:[settle(wage,i.restWagePaid),settle(work,i.workPaid),settle(premium,i.sundayPaid)].reduce((s,x)=>s.plus(x.balance),zero()).toFixed(2),sourceArticle:"LFT 71, 73 y 75; PROFEDET",reviewStatus:"Día completo confirmado, sin horas extra concurrentes; no identifica festivos ni calcula ISR."});
 }catch{return invalid();}
}
// Separation payment aggregate only; no vacation, bonus or ordinary salary.
// Confirm integer service years for tax purposes (not raw tenure).
export function mxSeparationTax2026Draft(i){
 try{
  if(!validDate(i.date))return invalid();if(!i.date.startsWith("2026-"))return unavailable();
  if(i.scope!=="confirmed-separation-tax-classification")return review();
  const gross=money(i.confirmedSeparationGross),years=readAmount(i.confirmedTaxServiceYears),prior=money(i.priorExempt);
  if(!years.isInteger()||years.gt(100))return invalid();
  const uma=money(i.date<"2026-02-01"?"113.14":"117.31"),cap=uma.mul(90).mul(years),remaining=cap.gt(prior)?cap.minus(prior):zero(),exempt=min(remaining,gross),taxable=gross.minus(exempt);
  const detail={grossBenefit:gross.toFixed(2),dailyUma:uma.toFixed(2),confirmedTaxServiceYears:years.toString(),exemptionLimit:cap.toFixed(2),priorExempt:prior.toFixed(2),exemptBenefit:exempt.toFixed(2),taxableBenefit:taxable.toFixed(2),sourceArticle:"LISR 93 XIII; SAT"};
  if(i.method==="exemption-only")return result(detail);
  if(i.method!=="confirmed-rate"||i.taxScope!=="confirmed-art96-rate-no-adjustments")return review();
  const last=money(i.confirmedLastMonthlyOrdinary),isr=money(i.confirmedLastMonthlyIsr);
  if(!last.gt(0)||isr.gt(last)||taxable.lt(last))return review();
  // Only the confirmed rate branch. Avoid guessing the below-last-salary
  // tariff treatment, subsidy, local tax, annual tax or other adjustments.
  const effective=isr.div(last),withheld=money(taxable.mul(effective).toFixed(2));
  return result({...detail,confirmedLastMonthlyOrdinary:last.toFixed(2),confirmedLastMonthlyIsr:isr.toFixed(2),effectiveRate:effective.mul(100).toFixed(8),estimatedBenefitIsr:withheld.toFixed(2),benefitAfterEstimatedIsr:gross.minus(withheld).toFixed(2),sourceArticle:"LISR 93 XIII y 96",reviewStatus:"Estimación con tasa del último sueldo confirmada; solo parte gravada no inferior al sueldo mensual. No determina ISR anual art.95 ni retención definitiva."});
 }catch{return invalid();}
}
