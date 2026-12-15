import {readAmount} from "./v3-money.mjs";
import {validDate} from "./v3-rule-registry.mjs";
import {mxMonthlyPayroll2026Draft} from "./v4-mx-monthly-payroll.mjs";
import {calculateFixedFactor} from "./factor.ts";
import {getStatutoryVacationDays} from "./rules.ts";

// Invert only the confirmed-fixed-deductions model. Each bracket/subsidy
// interval is monotone internally; never search across discontinuities.
const boundaries=[1,84460,716852,1149267,1259803,1464465,1753365,3536284,5573669,10641051,14188067,42564200,10000000001];
const cents=x=>{const n=readAmount(x);if(n.decimalPlaces()>2||n.gt("100000000"))throw Error("Importe fuera de rango.");return n.mul(100).toNumber();};
const asMoney=n=>readAmount(String(n)).div(100).toFixed(2);
export function mxInverseMonthly2026Draft(input){
 try{
  if(!validDate(input.date))return {status:"invalid_input"};
  if(!input.date.startsWith("2026-"))return {status:"rule_unavailable"};
  if(input.scope!=="confirmed-fixed-deductions-all-taxable"||!["eligible","not-eligible"].includes(input.subsidyStatus))return {status:"review_required"};
  const target=cents(input.targetNet),fixed=cents(input.confirmedImss)+cents(input.confirmedOtherDeductions);
  const evalAt=n=>{
   const r=mxMonthlyPayroll2026Draft({...input,scope:"confirmed-ordinary-month",imssMode:"confirmed",gross:asMoney(n),taxableBase:asMoney(n)});
   if(r.status==="review_required"&&r.reason==="deductions_exceed_gross")return -1;
   if(r.status!=="calculated")throw Error("Resultado no disponible.");
   return cents(r.result.net);
  };
  const ranges=[];
  for(let j=0;j<boundaries.length-1;j++){
   let lo=Math.max(boundaries[j],fixed,1),hi=boundaries[j+1]-1;
   if(lo>hi||evalAt(hi)<target||evalAt(lo)>target)continue;
   const end=hi;
   while(lo<hi){const mid=Math.floor((lo+hi)/2);if(evalAt(mid)>=target)hi=mid;else lo=mid+1;}
   if(evalAt(lo)!==target)continue;
   const first=lo;hi=end;
   while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(evalAt(mid)<=target)lo=mid;else hi=mid-1;}
   ranges.push({grossFrom:asMoney(first),grossTo:asMoney(lo),solutionCount:lo-first+1});
  }
  return {status:"calculated",result:{currency:"MXN",targetNet:asMoney(target),solutionRanges:ranges,solutionCount:ranges.reduce((n,r)=>n+r.solutionCount,0),maxGrossSearched:"100000000.00",reviewStatus:"Estimación inversa con deducciones fijas confirmadas, no recalcula SBC ni IMSS al cambiar sueldo."}};
 }catch{return {status:"invalid_input"};}
}
export function mxFixedSbcEstimateDraft(i){
 try{
  if(i.scope!=="fixed-benefits-only")return {status:"review_required"};
  const serviceYear=Number(i.serviceYear);
  if(!Number.isInteger(serviceYear)||serviceYear<1||serviceYear>100)return {status:"invalid_input"};
  const wage=readAmount(i.dailySalary);
  const days=i.contractualVacationDays===""?getStatutoryVacationDays(serviceYear):Number(i.contractualVacationDays);
  const bonus=i.aguinaldoDays===""?"15":i.aguinaldoDays,premium=i.vacationPremiumPct===""?"25":i.vacationPremiumPct;
  if(wage.lte(0)||wage.decimalPlaces()>2||!Number.isInteger(days)||days<getStatutoryVacationDays(serviceYear)||readAmount(bonus).lt(15)||readAmount(premium).lt(25))return {status:"review_required"};
  const r=calculateFixedFactor({serviceYear,dailySalary:wage.toString(),contractualVacationDays:days,aguinaldoDays:bonus,vacationPremiumPct:premium,salaryType:"fijo"});
  if(r.status!=="CALCULADO"||r.warnings.length||r.estimatedFixedSbc===null)return {status:"review_required"};
  return {status:"calculated",result:{currency:"MXN",ruleVersion:r.ruleVersion,vacationDays:r.vacationDaysUsed,displayedFactor:r.displayedFactor,estimatedSbc:r.estimatedFixedSbc,formula:r.formula,reviewStatus:"Estimación del factor V1. Verifique otras prestaciones integrables y SBC registrado antes de usar en nómina."}};
 }catch{return {status:"invalid_input"};}
}
