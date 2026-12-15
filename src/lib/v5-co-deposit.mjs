import {validDate} from "./v3-rule-registry.mjs";
import {readAmount} from "./v3-money.mjs";
import {coAdvanceDepositDraft} from "./v3-co-candidate-rules.mjs";
// Separate reconciliation of a confirmed monthly advance to the fund.
// Does not infer eligibility, validity of agreement or annual final balance.
export function coMonthlyDeposit2026Draft(i){
 try{
  if(!validDate(i.date))return {status:"invalid_input"};
  if(!i.date.startsWith("2026-"))return {status:"rule_unavailable"};
  if(i.scope!=="confirmed-monthly-fund-deposit")return {status:"review_required"};
  const salary=readAmount(i.monthlySalary),transport=readAmount(i.confirmedTransport);
  if(!salary.gt(0)||salary.decimalPlaces()>2||transport.decimalPlaces()>2)return {status:"invalid_input"};
  const base=salary.plus(transport);
  const r=coAdvanceDepositDraft({confirmedMonthlyBase:base.toFixed(2),alreadyDeposited:i.alreadyDeposited,regimeConfirmed:true});
  if(r.status!=="draft")return {status:r.status};
  const {status,...values}=r;
  return {status:"calculated",result:{...values,monthlyBase:base.toFixed(2),period:i.date.slice(0,7),sourceArticle:"Ley 2466 de 2025, art. 64; Ley 50 de 1990, art. 99",reviewStatus:"Candidato de consignación anticipada al fondo, no pago al trabajador. No liquida intereses ni ajuste anual; confirme aplicación del mecanismo."}};
 }catch{return {status:"invalid_input"};}
}
