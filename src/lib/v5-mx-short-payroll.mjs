import {readAmount} from "./v3-money.mjs";
import {validDate} from "./v3-rule-registry.mjs";
import {mxIsr2026Draft} from "./v4-mx-isr.mjs";
const money=v=>{const x=readAmount(v);if(x.decimalPlaces()>2)throw Error("Importe inválido");return x;};
const min=(a,b)=>a.lt(b)?a:b;
export function mxShortPayroll2026Draft(i){
 try{
  if(!validDate(i.date))return {status:"invalid_input"};
  if(!i.date.startsWith("2026-"))return {status:"rule_unavailable"};
  if(i.scope!=="confirmed-ordinary-short-period"||!["7","10","15"].includes(i.period)||!["eligible","not-eligible"].includes(i.subsidyStatus))return {status:"review_required"};
  // Only payments ending within the same calendar month. Do not decide
  // allocation for periods crossing month/year or apply monthly adjustments.
  const days=Number(i.period);if(Number(i.date.slice(8,10))<days)return {status:"review_required"};
  const gross=money(i.gross),base=money(i.taxableBase),monthBase=money(i.confirmedMonthlyTaxable),prior=money(i.priorAllocatedSubsidy),imss=money(i.confirmedImss),other=money(i.confirmedOtherDeductions);
  if(!gross.gt(0)||base.gt(gross)||base.gt(monthBase))return {status:"invalid_input"};
  const tariff=mxIsr2026Draft(i);if(tariff.status!=="calculated")return tariff;
  const before=money(tariff.result.taxBeforeSubsidy);
  const jan=i.date.slice(5,7)==="01",uma=readAmount(jan?"3439.46":"3566.22"),rate=readAmount(jan?"15.59":"15.02");
  const raw=uma.mul(rate).div(100),cap=money(raw.toFixed(2)),periodCap=money(raw.div("30.4").mul(days).toFixed(2));
  if(prior.gt(cap)||prior.gt(0)&&(monthBase.gt("11492.66")||i.subsidyStatus!=="eligible"))return {status:"review_required"};
  const remaining=cap.minus(prior);
  const allocated=i.subsidyStatus==="eligible"&&monthBase.lte("11492.66")?min(periodCap,remaining):money("0");
  const applied=min(allocated,before),withheld=before.minus(applied),net=gross.minus(withheld).minus(imss).minus(other);
  if(net.lt(0))return {status:"review_required"};
  return {status:"calculated",result:{...tariff.result,periodDays:days,gross:gross.toFixed(2),confirmedMonthlyTaxable:monthBase.toFixed(2),subsidyMaximum:cap.toFixed(2),priorAllocatedSubsidy:prior.toFixed(2),periodSubsidyMaximum:periodCap.toFixed(2),subsidyEntitlement:allocated.toFixed(2),subsidyApplied:applied.toFixed(2),allocatedAfter:prior.plus(allocated).toFixed(2),isrWithheld:withheld.toFixed(2),imss:imss.toFixed(2),otherDeductions:other.toFixed(2),net:net.toFixed(2),sourceArticle:"Anexo 8 RMF 2026 B II–IV; Decreto subsidio DOF 31-12-2025",reviewStatus:"Estimación por período, mes completo confirmado para elegibilidad; sin ajuste mensual, excepción de salario mínimo ni cálculo IMSS automático."}};
 }catch{return {status:"invalid_input"};}
}
