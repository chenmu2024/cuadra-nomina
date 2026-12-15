import {coConfirmedDaysCeiling} from "./v6-co-confirmed-days.mjs";
import {readAmount} from "./v3-money.mjs";
import {validDate} from "./v3-rule-registry.mjs";
import {settlementDraft} from "./v3-settlement.mjs";
import {coServiceBonus2026Draft,coAnnualSeverance2026Draft} from "./v4-co-benefits.mjs";
import {mxAnnualBonusFixed2026Draft} from "./v3-mx-fixed-benefits.mjs";
import {getStatutoryVacationDays} from "./rules.ts";
const known=d=>validDate(d)&&d.startsWith("2026-");
const elapsed=(a,b)=>(Date.parse(b)-Date.parse(a))/86400000;
const integer=(v,max)=>{const n=readAmount(v);if(!n.isInteger()||n.gt(max))throw Error("Días inválidos.");return n;};
const money=v=>{const n=readAmount(v);if(n.decimalPlaces()>2)throw Error("Importe inválido.");return n;};
const positive=v=>{const n=money(v);if(!n.gt(0))throw Error("Base inválida.");return n;};
const minimum=(v,min)=>{const n=v===""||v===undefined?readAmount(String(min)):readAmount(v);if(n.lt(min)||n.gt(365))throw Error("Prestación inválida.");return n;};
const result=(value,source)=>({status:"calculated",result:{...value,sourceArticle:source,reviewStatus:"Candidato bruto; no determina derechos controvertidos ni retención fiscal."}});
const invalid=()=>({status:"invalid_input"}), review=()=>({status:"review_required"}), unavailable=()=>({status:"rule_unavailable"});
function settle(amount,paid){
 const a=readAmount(amount.toFixed(2)),p=money(paid),d=a.minus(p);
 return {accrued:a.toFixed(2),paid:p.toFixed(2),balance:d.gt(0)?d.toFixed(2):"0.00",excess:d.lt(0)?d.abs().toFixed(2):"0.00"};
}
// Compensation for confirmed outstanding service days, not days of vacation
// enjoyment. Separate ordinary salary base; no transport allowance or overtime.
export function coVacationCompensation2026Draft(i){
 try{
  if(!validDate(i.periodEnd))return invalid();
  if(!known(i.periodEnd))return unavailable();
  if(i.scope!=="confirmed-fixed-compensation")return review();
  const salary=positive(i.monthlyVacationBase),days=integer(i.confirmedServiceDays,360);
  return result({currency:"COP",monthlyVacationBase:salary.toFixed(2),eligibleDays:days.toString(),compensation: settle(salary.mul(days).div(720),i.paid)},"CST 186, 189 y 192; MinJusticia LegalApp");
 }catch{return invalid();}
}
// Art.64 salary band determined from separately confirmed applicable SMMLV.
// No legal determination of dismissal, special protections or historic transitions.
export function coIndemnity2026Draft(i){
 try{
  if(!validDate(i.endDate))return invalid();
  if(!known(i.endDate))return unavailable();
  if(i.scope!=="confirmed-art64")return review();
  const salary=positive(i.monthlyIndemnityBase);
  let days,band="not-applicable";
  if(i.contract==="indefinite"){
   if(!validDate(i.startDate)||i.startDate>i.endDate)return invalid();
   if(i.startDate<"2003-01-01")return review();
   const minimumWage=positive(i.confirmedMinimumWage),service=integer(i.confirmedServiceDays,36000);
   if(service.isZero()||service.gt(coConfirmedDaysCeiling(i.startDate,i.endDate)))return invalid();
   // 360-day service convention must be independently established.
   const lower=salary.lt(minimumWage.mul(10));band=lower?"lower":"upper";
   const extra=service.gt(360)?service.minus(360):readAmount("0");
   days=readAmount(lower?"30":"20").plus(extra.mul(lower?"20":"15").div(360));
  }else if(i.contract==="fixed"||i.contract==="work-contract"){
   const remaining=integer(i.confirmedRemainingDays,36000);
   if(i.contract==="fixed"&&remaining.isZero())return review();
   days=i.contract==="work-contract"&&remaining.lt(15)?readAmount("15"):remaining;
  }else return review();
  return result({currency:"COP",salaryBand:band,indemnityDays:days.toDecimalPlaces(8).toString(),gross:salary.mul(days).div(30).toFixed(2)},"CST 64");
 }catch{return invalid();}
}
// Ordinary annualized fixed salary, current calendar year and semester only.
// Different bases and outstanding service periods are explicitly supplied.
export function coTermination2026Draft(i){
 try{
  if(!validDate(i.endDate))return invalid();
  if(!known(i.endDate))return unavailable();
  if(i.scope!=="confirmed-ordinary-termination"||i.priorAdvance!=="none"||!["not-applicable","confirmed-art64"].includes(i.indemnityStatus))return review();
  const annualStart="2026-01-01",semesterStart=i.endDate.slice(5,7)<="06"?annualStart:"2026-07-01";
  if(!validDate(i.startDate)||i.startDate>i.endDate)return invalid();
  const annualFrom=i.startDate>annualStart?i.startDate:annualStart,semesterFrom=i.startDate>semesterStart?i.startDate:semesterStart;
  const annualDays=integer(i.confirmedAnnualDays,360),semesterDays=integer(i.confirmedSemesterDays,180);
  if(annualDays.gt(coConfirmedDaysCeiling(annualFrom,i.endDate))||semesterDays.gt(coConfirmedDaysCeiling(semesterFrom,i.endDate))||semesterDays.gt(annualDays))return invalid();
  const vacationDays=integer(i.confirmedVacationServiceDays,360);
  if(vacationDays.gt(coConfirmedDaysCeiling(i.startDate,i.endDate)))return invalid();
  const common={periodEnd:i.endDate,regime:"ordinary-fixed",monthlySalary:i.monthlySalary,confirmedTransport:i.confirmedTransport};
  const prima=coServiceBonus2026Draft({...common,confirmedEligibleDays:semesterDays.toString(),paid:i.primaPaid});
  const ces=coAnnualSeverance2026Draft({...common,confirmedEligibleDays:annualDays.toString(),priorAdvance:"none",principalCredited:i.principalCredited,interestPaid:i.interestPaid});
  const vac=coVacationCompensation2026Draft({periodEnd:i.endDate,scope:"confirmed-fixed-compensation",monthlyVacationBase:i.monthlyVacationBase,confirmedServiceDays:i.confirmedVacationServiceDays,paid:i.vacationPaid});
  for(const r of [prima,ces,vac])if(r.status!=="calculated")return {status:r.status};
  const row=(id,category,from,s)=>({id,category,from,to:i.endDate,accrued:s.accrued,paid:s.paid});
  const rows=[row("1","salary",i.endDate,settle(money(i.salaryDue),i.salaryPaid)),row("2","service-bonus",semesterFrom,prima.result.bonus),row("3","severance-principal",annualFrom,ces.result.principal),row("4","severance-interest",annualFrom,ces.result.interest),row("5","vacation",i.startDate,vac.result.compensation)];
  if(i.indemnityStatus==="confirmed-art64"){
   const indemnity=coIndemnity2026Draft({...i,scope:"confirmed-art64"});
   if(indemnity.status!=="calculated")return {status:indemnity.status};
   rows.push(row("6","indemnity",i.endDate,settle(money(indemnity.result.gross),i.indemnityPaid)));
  }
  return result(settlementDraft("co",rows),"CST 64, 186, 189, 192, 249, 253, 306; MinJusticia LegalApp");
 }catch{return invalid();}
}
// MX voluntary resignation under 15 completed years, current service-year
// vacation reference plus confirmed prior benefits already settled. No tax or
// disputed termination, no seniority premium or indemnity in this scope.
export function mxResignation2026Draft(i){
 try{
  if(!validDate(i.startDate)||!validDate(i.endDate)||i.startDate>i.endDate)return invalid();
  if(!known(i.endDate))return unavailable();
  if(i.scope!=="confirmed-voluntary-current-period"||i.startDate.slice(5)==="02-29")return review();
  const year=Number(i.endDate.slice(0,4)),suffix=i.startDate.slice(5);
  let anniversary=year+"-"+suffix;
  if(anniversary>i.endDate)anniversary=(year-1)+"-"+suffix;
  if(anniversary<i.startDate)anniversary=i.startDate;
  const completed=Number(anniversary.slice(0,4))-Number(i.startDate.slice(0,4));
  if(completed<0||completed>=15||anniversary===i.endDate&&completed>0)return review();
  const next=(Number(anniversary.slice(0,4))+1)+"-"+suffix;
  const denom=elapsed(anniversary,next),eligible=integer(i.confirmedVacationEligibleDays,denom);
  if(eligible.gt(elapsed(anniversary,i.endDate)+1))return invalid();
  const daily=positive(i.dailyBase),annual=minimum(i.contractVacationDays,getStatutoryVacationDays(completed+1)),rate=minimum(i.contractPremiumPercent,25);
  if(!annual.isInteger())return invalid();
  const vacation=daily.mul(annual).mul(eligible).div(denom);
  const bonus=mxAnnualBonusFixed2026Draft({startDate:i.startDate,periodEnd:i.endDate,dailyBase:i.dailyBase,contractBonusDays:i.contractBonusDays,confirmedExcludedDays:i.confirmedExcludedDays,paid:i.bonusPaid});
  if(bonus.status!=="calculated")return {status:bonus.status};
  const row=(id,category,from,s)=>({id,category,from,to:i.endDate,accrued:s.accrued,paid:s.paid});
  const rows=[row("1","salary",i.endDate,settle(money(i.salaryDue),i.salaryPaid)),row("2","vacation",anniversary,settle(vacation,i.vacationPaid)),row("3","vacation-premium",anniversary,settle(vacation.mul(rate).div(100),i.premiumPaid)),row("4","annual-bonus",bonus.result.periodFrom,bonus.result.bonus)];
  return result({completedYears:completed,annualVacationDays:annual.toString(),eligibleDays:eligible.toString(),periodDays:denom,...settlementDraft("mx",rows)},"LFT 76, 79, 80, 87 y 162; PROFEDET");
 }catch{return invalid();}
}
