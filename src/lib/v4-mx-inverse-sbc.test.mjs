import {describe,it,expect} from "vitest";
import {mxInverseMonthly2026Draft,mxFixedSbcEstimateDraft} from "./v4-mx-inverse-sbc.mjs";
import {mxMonthlyPayroll2026Draft} from "./v4-mx-monthly-payroll.mjs";
const input={date:"2026-12-15",scope:"confirmed-fixed-deductions-all-taxable",subsidyStatus:"eligible",confirmedImss:"407.99",confirmedOtherDeductions:"0",targetNet:"13189.19"};
const forward=(gross,i=input)=>mxMonthlyPayroll2026Draft({...i,scope:"confirmed-ordinary-month",gross,taxableBase:gross}).result.net;
describe("monthly inverse fixed deductions",()=>{
 it("finds original gross and verifies every range endpoint",()=>{const r=mxInverseMonthly2026Draft(input).result;expect(r.solutionRanges.some(x=>Number(x.grossFrom)<=15000&&Number(x.grossTo)>=15000)).toBe(true);for(const x of r.solutionRanges){expect(forward(x.grossFrom)).toBe(input.targetNet);expect(forward(x.grossTo)).toBe(input.targetNet)}});
 it("finds solutions on both sides of subsidy discontinuity",()=>{const r=mxInverseMonthly2026Draft({...input,confirmedImss:"0",targetNet:forward("11492.66",{...input,confirmedImss:"0"})}).result;expect(r.solutionRanges.some(x=>Number(x.grossTo)<=11492.66)).toBe(true);expect(r.solutionRanges.some(x=>Number(x.grossFrom)>11492.66)).toBe(true)});
 it.each(["844.59","844.60","7168.51","7168.52","11492.66","11492.67","12598.02","12598.03","425642.00"])("returns exact gross at edge %s",gross=>{const i={...input,confirmedImss:"0",targetNet:forward(gross,{...input,confirmedImss:"0"})};expect(mxInverseMonthly2026Draft(i).result.solutionRanges.some(x=>Number(x.grossFrom)<=Number(gross)&&Number(x.grossTo)>=Number(gross))).toBe(true)});
 it("no exact solution in bounded range",()=>expect(mxInverseMonthly2026Draft({...input,targetNet:"100000000.00"}).result.solutionCount).toBe(0));
 it("rejects unknown scope",()=>expect(mxInverseMonthly2026Draft({...input,scope:"unknown"}).status).toBe("review_required"));
 it("rejects future year",()=>expect(mxInverseMonthly2026Draft({...input,date:"2027-01-01"}).status).toBe("rule_unavailable"));
 it("rejects fractional cent target",()=>expect(mxInverseMonthly2026Draft({...input,targetNet:"1.001"}).status).toBe("invalid_input"));
});
const sbc={scope:"fixed-benefits-only",serviceYear:"1",dailySalary:"500",contractualVacationDays:"",aguinaldoDays:"",vacationPremiumPct:""};
describe("reuse V1 factor",()=>{
 it("matches V1 convention",()=>expect(mxFixedSbcEstimateDraft(sbc).result).toMatchObject({displayedFactor:"1.0493",estimatedSbc:"524.65",vacationDays:12}));
 it("blocks lower benefits",()=>expect(mxFixedSbcEstimateDraft({...sbc,aguinaldoDays:"10"}).status).toBe("review_required"));
 it("blocks unknown salary type",()=>expect(mxFixedSbcEstimateDraft({...sbc,scope:"variable"}).status).toBe("review_required"));
 it("uses superior contractual benefits",()=>expect(Number(mxFixedSbcEstimateDraft({...sbc,contractualVacationDays:"20",aguinaldoDays:"30",vacationPremiumPct:"40"}).result.estimatedSbc)).toBeGreaterThan(524.65));
});
