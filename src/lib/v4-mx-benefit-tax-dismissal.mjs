import {readAmount} from "./v3-money.mjs";
import {validDate} from "./v3-rule-registry.mjs";
import {mxIsr2026Draft} from "./v4-mx-isr.mjs";
const money=v=>{const n=readAmount(v);if(n.decimalPlaces()>2)throw Error("Importe inválido.");return n;};
const invalid=()=>({status:"invalid_input"}),review=()=>({status:"review_required"}),unavailable=()=>({status:"rule_unavailable"});
const lower=(a,b)=>a.lt(b)?a:b;
const nonnegative=a=>a.lt(0)?readAmount("0"):a;
// General benefits, payment in 2026, confirmed annual prior exemptions across
// payers. No automatic application to special minimum-wage exemptions.
export function mxBenefitTax2026Draft(i){
 try{
  if(!validDate(i.date))return invalid();
  if(!i.date.startsWith("2026-"))return unavailable();
  if(i.scope!=="confirmed-general-benefit"||!["annual-bonus","vacation-premium"].includes(i.benefit))return review();
  const gross=money(i.grossBenefit),prior=money(i.priorExempt);
  const uma=readAmount(i.date<"2026-02-01"?"113.14":"117.31");
  const annualLimit=uma.mul(i.benefit==="annual-bonus"?30:15);
  // Prior amount may exceed the currently applicable cap (e.g. different
  // treatment). Never create a negative exemption or recover historical tax.
  const remaining=nonnegative(annualLimit.minus(prior)),exempt=lower(gross,remaining),taxable=gross.minus(exempt);
  const result={currency:"MXN",grossBenefit:gross.toFixed(2),dailyUma:uma.toFixed(2),annualExemptionLimit:annualLimit.toFixed(2),priorExempt:prior.toFixed(2),remainingExemption:remaining.toFixed(2),exemptBenefit:exempt.toFixed(2),taxableBenefit:taxable.toFixed(2),sourceArticle:"LISR 93 XIV; orientación SAT",reviewStatus:"Candidato de exención 2026; confirme régimen y acumulación anual."};
  if(i.method==="exemption-only")return {status:"calculated",result};
  if(!["monthly-difference","optional-174"].includes(i.method)||i.taxScope!=="confirmed-no-subsidy-adjustment")return review();
  // Candidate Art.96 monthly difference before other adjustments. The
  // ordinary taxable income and nonapplicability of subsidy are supplied.
  const ordinary=money(i.ordinaryTaxable);
  if(!ordinary.gt("11492.66"))return review();
  const tax=x=>{const r=mxIsr2026Draft({date:i.date,period:"monthly",taxableBase:x.toFixed(2)});if(r.status!=="calculated")throw Error("Tarifa no disponible.");return readAmount(r.result.taxBeforeSubsidy);};
  if(i.method==="optional-174"){
   // RLISR 174: monthly equivalent of confirmed taxable remuneration.
   // Candidate rounding convention: monthly equivalent and each tariff
   // output rounded to cents; retain effective rate precision until output.
   const equivalent=readAmount(taxable.div(365).mul("30.4").toFixed(2));
   const before=tax(ordinary);
   if(taxable.isZero())return {status:"calculated",result:{...result,ordinaryTaxable:ordinary.toFixed(2),monthlyEquivalent:"0.00",ordinaryIsr:before.toFixed(2),combinedIsr:before.toFixed(2),effectiveRate:"0.00000000",estimatedBenefitIsr:"0.00",benefitAfterEstimatedIsr:gross.toFixed(2),sourceArticle:"LISR 93 XIV, 96; RLISR 174",reviewStatus:"Candidato opcional 174, sin subsidio ni ajustes; convención de redondeo pendiente de contraste."}};
   if(equivalent.isZero())return review();
   const combined=tax(ordinary.plus(equivalent)),difference=combined.minus(before);
   const rate=difference.div(equivalent),withheld=taxable.mul(rate);
   if(rate.lt(0)||rate.gt(1)||withheld.gt(taxable))return review();
   return {status:"calculated",result:{...result,ordinaryTaxable:ordinary.toFixed(2),monthlyEquivalent:equivalent.toFixed(2),ordinaryIsr:before.toFixed(2),combinedIsr:combined.toFixed(2),effectiveRate:rate.mul(100).toFixed(8),estimatedBenefitIsr:withheld.toFixed(2),benefitAfterEstimatedIsr:gross.minus(withheld).toFixed(2),sourceArticle:"LISR 93 XIV, 96; RLISR 174; Anexo 8 RMF 2026",reviewStatus:"Candidato opcional 174, sin subsidio ni ajustes; convención de redondeo pendiente de contraste."}};
  }
  const before=tax(ordinary),combined=tax(ordinary.plus(taxable)),delta=combined.minus(before);
  if(delta.lt(0)||delta.gt(taxable))return review();
  return {status:"calculated",result:{...result,ordinaryTaxable:ordinary.toFixed(2),ordinaryIsr:before.toFixed(2),combinedIsr:combined.toFixed(2),estimatedBenefitIsr:delta.toFixed(2),benefitAfterEstimatedIsr:gross.minus(delta).toFixed(2),sourceArticle:"LISR 93 XIV y 96; Anexo 8 RMF 2026",reviewStatus:"Candidato por diferencia mensual, sin subsidio ni ajustes. No es retención definitiva; no aplica método opcional del Reglamento 174."}};
 }catch{return invalid();}
}
// Distinguish severance components, not the cause or automatic entitlement.
// 20 days/year, back pay and other disputed amounts are outside this module.
// Confirm integrated daily salary for indemnity; confirm legally applicable
// minimum wage for seniority cap and proportional service years separately.
export function mxDismissalComponents2026Draft(i){
 try{
  if(!validDate(i.date))return invalid();
  if(!i.date.startsWith("2026-"))return unavailable();
  if(i.scope!=="confirmed-three-months-and-seniority")return review();
  const integrated=money(i.integratedDaily),ordinary=money(i.dailyWage),minimum=money(i.confirmedMinimum),years=readAmount(i.confirmedServiceYears);
  if(!minimum.gt(0)||ordinary.lt(minimum)||integrated.lt(ordinary)||years.lte(0)||years.gt(100))return review();
  const base=lower(ordinary,minimum.mul(2)),indemnity=integrated.mul(90),seniority=base.mul(12).mul(years);
  const paidIndemnity=money(i.indemnityPaid),paidSeniority=money(i.seniorityPaid),other=money(i.confirmedOtherBalance);
  const settle=(amount,paid)=>{const gross=readAmount(amount.toFixed(2)),delta=gross.minus(paid);return {accrued:gross.toFixed(2),paid:paid.toFixed(2),balance:nonnegative(delta).toFixed(2),excess:nonnegative(delta.neg()).toFixed(2)};};
  const a=settle(indemnity,paidIndemnity),b=settle(seniority,paidSeniority);
  return {status:"calculated",result:{currency:"MXN",integratedDaily:integrated.toFixed(2),seniorityDailyBase:base.toFixed(2),confirmedServiceYears:years.toString(),indemnity:a,seniority:b,confirmedOtherBalance:other.toFixed(2),combinedConfirmedBalance:readAmount(a.balance).plus(b.balance).plus(other).toFixed(2),sourceArticle:"LFT 48, 89, 162, 485 y 486; PROFEDET",reviewStatus:"Componentes brutos confirmados; no incluye 20 días/año, salarios vencidos, intereses, ISR ni otros derechos controvertidos."}};
 }catch{return invalid();}
}
