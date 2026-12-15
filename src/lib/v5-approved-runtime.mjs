import {mxProportionalVacation2026Draft,mxVariableVacationPremium2026Draft,mxVariableBonus2026Draft,mxRestDay2026Draft,mxSeparationTax2026Draft} from "./v5-mx-remaining.mjs";
import {authorizeReviewedOperation} from "./v5-operation-gate.mjs";
import {mxVacationFixed2026Draft,mxAnnualBonusFixed2026Draft} from "./v3-mx-fixed-benefits.mjs";
import {mxBenefitTax2026Draft,mxDismissalComponents2026Draft} from "./v4-mx-benefit-tax-dismissal.mjs";
import {mxMonthlyPayroll2026Draft} from "./v4-mx-monthly-payroll.mjs";
import {mxShortPayroll2026Draft} from "./v5-mx-short-payroll.mjs";
import {mxInverseMonthly2026Draft,mxFixedSbcEstimateDraft} from "./v4-mx-inverse-sbc.mjs";
import {mxWeeklyOvertimeCandidate} from "./v4-mx-weekly-overtime.mjs";
import {mxResignation2026Draft,coTermination2026Draft,coVacationCompensation2026Draft,coIndemnity2026Draft} from "./v4-termination.mjs";
import {coClassifiedShift2026Draft} from "./v4-co-classified-shift.mjs";
import {coHourlyTable2026Draft} from "./v4-hourly-base.mjs";
import {coAnnualSeverance2026Draft,coServiceBonus2026Draft} from "./v4-co-benefits.mjs";
import {coMonthlyDeposit2026Draft} from "./v5-co-deposit.mjs";
import {coVariableBenefit2026Draft} from "./v5-co-variable-benefit.mjs";
import {reconcilePayrollDraft,createPayrollTemplateDraft,createPayrollReportDraft} from "./v3-payroll-template.mjs";
const engines={
 "MX01-proportional":mxProportionalVacation2026Draft,"MX01-variable":mxVariableVacationPremium2026Draft,"MX02-variable":mxVariableBonus2026Draft,"MX04-rest":mxRestDay2026Draft,"MX05-tax":mxSeparationTax2026Draft,
 "MX01-fixed":mxVacationFixed2026Draft,"MX01-tax":i=>mxBenefitTax2026Draft({...i,benefit:"vacation-premium"}),
 "MX02-fixed":mxAnnualBonusFixed2026Draft,"MX02-tax":i=>mxBenefitTax2026Draft({...i,benefit:"annual-bonus"}),
 "MX03-monthly":i=>mxMonthlyPayroll2026Draft({...i,imssMode:"automatic"}),"MX03-short":mxShortPayroll2026Draft,"MX03-inverse":mxInverseMonthly2026Draft,"MX03-sbc":mxFixedSbcEstimateDraft,
 "MX04-week":mxWeeklyOvertimeCandidate,"MX05-resignation":mxResignation2026Draft,"MX05-dismissal":mxDismissalComponents2026Draft,
 "CO01-shift":coClassifiedShift2026Draft,"CO01-table":coHourlyTable2026Draft,"CO02-settlement":coTermination2026Draft,
 "CO03-annual":coAnnualSeverance2026Draft,"CO03-deposit":coMonthlyDeposit2026Draft,"CO03-variable":i=>coVariableBenefit2026Draft({...i,kind:"cesantias"}),
 "CO04-fixed":coServiceBonus2026Draft,"CO04-variable":i=>coVariableBenefit2026Draft({...i,kind:"prima"}),
 "CO06-compensation":coVacationCompensation2026Draft,"CO06-enjoyment":i=>coVariableBenefit2026Draft({...i,kind:"vacation"}),
 "CO07-indefinite":i=>coIndemnity2026Draft({...i,contract:"indefinite"}),"CO07-fixed":i=>coIndemnity2026Draft({...i,contract:"fixed"}),"CO07-work":i=>coIndemnity2026Draft({...i,contract:"work-contract"}),
 "CO05-reconciliation":i=>{const r=reconcilePayrollDraft(i.rows);return r.status==="calculated"?{status:"calculated",result:r}:r;}
};
const stamp=(r,a)=>r.status==="calculated"?{...r,engineRevision:a.engineRevision,ruleVersions:a.ruleVersions}:r;
// No caller-provided rule registry, engine, source, tariff or approval flag.
export function calculateApprovedTool(request){
 const a=authorizeReviewedOperation(request);if(a.status!=="authorized")return a;
 if(!Object.hasOwn(engines,request.operation))return {status:"review_required"};
 try{return stamp(engines[request.operation]({...request.input,date:request.date}),a);}catch{return {status:"invalid_input"};}
}
// File operations remain local; authorization happens before import/export.
export async function executeApprovedPayrollFile(request){
 if(!["CO05-template","CO05-reconciliation","CO05-report"].includes(request?.operation))return {status:"review_required"};
 const a=authorizeReviewedOperation(request);if(a.status!=="authorized")return a;
 try{
  let result;
  if(request.operation==="CO05-template")result={bytes:await createPayrollTemplateDraft()};
  else if(request.operation==="CO05-report")result={bytes:await createPayrollReportDraft(request.input.rows)};
  else{
   const {importAndReconcilePayroll}=await import("./v3-payroll-import.mjs");
   result=await importAndReconcilePayroll(request.input.buffer,{format:request.input.format,delimiter:request.input.delimiter});
   if(result.review.status!=="calculated")return result.review;
  }
  return stamp({status:"calculated",result},a);
 }catch{return {status:"invalid_input"};}
}
