import {mxEmployeeImss2026Draft} from "./v4-mx-imss.mjs";
import {mxIsr2026Draft} from "./v4-mx-isr.mjs";
import {validDate} from "./v3-rule-registry.mjs";
import {readAmount} from "./v3-money.mjs";
// Ordinary full-calendar-month payroll only. Exclude separation payments,
// multiple-employer uncertainty, special minimum-wage withholding and adjustments.
export function mxMonthlyPayroll2026Draft(input){
 try{
  if(!validDate(input.date))return {status:"invalid_input"};
  if(!input.date.startsWith("2026-"))return {status:"rule_unavailable"};
  if(input.scope!=="confirmed-ordinary-month"||!["eligible","not-eligible"].includes(input.subsidyStatus))return {status:"review_required"};
  // The minimum-wage withholding exception is outside this monthly candidate.
  if(input.wageStatus==="ordinary-minimum")return {status:"review_required",reason:"minimum_wage_tax_scope"};
  const calculatedImss=input.imssMode==="automatic"?mxEmployeeImss2026Draft(input):null;
  if(calculatedImss&&calculatedImss.status!=="calculated")return calculatedImss;
  const gross=readAmount(input.gross),base=readAmount(input.taxableBase),imss=readAmount(calculatedImss?calculatedImss.result.employeeDeduction:input.confirmedImss),other=readAmount(input.confirmedOtherDeductions);
  if([gross,base,imss,other].some(x=>x.decimalPlaces()>2)||base.gt(gross)||!gross.gt(0))return {status:"invalid_input"};
  const tax=mxIsr2026Draft({date:input.date,period:"monthly",taxableBase:base.toString()});
  if(tax.status!=="calculated")return tax;
  const before=readAmount(tax.result.taxBeforeSubsidy);
  const january=input.date.slice(5,7)==="01",uma=readAmount(january?"3439.46":"3566.22"),rate=january?"15.59":"15.02";
  const cap=readAmount(uma.mul(rate).div(100).toFixed(2));
  const entitled=input.subsidyStatus==="eligible"&&base.lte("11492.66")?cap:readAmount("0");
  const applied=entitled.lt(before)?entitled:before;
  const withheld=before.minus(applied),net=gross.minus(withheld).minus(imss).minus(other);
  if(net.lt(0))return {status:"review_required",reason:"deductions_exceed_gross"};
  return {status:"calculated",result:{...tax.result,gross:gross.toFixed(2),umaMonthly:uma.toFixed(2),subsidyRate:rate,subsidyLimit:"11492.66",subsidyMaximum:cap.toFixed(2),subsidyEntitlement:entitled.toFixed(2),subsidyApplied:applied.toFixed(2),isrWithheld:withheld.toFixed(2),imss:imss.toFixed(2),otherDeductions:other.toFixed(2),net:net.toFixed(2),...(calculatedImss?{imssDetails:calculatedImss.result}:{}),reviewStatus:calculatedImss?"Candidato mensual con SBC confirmado; sin ajuste ni cálculo inverso.":"Candidato mensual; IMSS y demás deducciones previamente confirmados; sin ajuste ni cálculo inverso."}};
 }catch{return {status:"invalid_input"};}
}
