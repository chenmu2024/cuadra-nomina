import {describe,it,expect} from "vitest";
import {mxShortPayroll2026Draft} from "./v5-mx-short-payroll.mjs";
import {coVariableBenefit2026Draft} from "./v5-co-variable-benefit.mjs";
const mx={date:"2026-12-15",scope:"confirmed-ordinary-short-period",period:"15",gross:"7500",taxableBase:"7500",confirmedMonthlyTaxable:"15000",subsidyStatus:"not-eligible",priorAllocatedSubsidy:"0",confirmedImss:"200",confirmedOtherDeductions:"0"};
describe("MX short payroll",()=>{
 it("uses 15 day tariff",()=>expect(mxShortPayroll2026Draft(mx).result).toMatchObject({taxBeforeSubsidy:"709.86",net:"6590.14",subsidyApplied:"0.00"}));
 it.each([["7","3500"],["10","5000"]])("uses selected %s day tariff",(period,gross)=>expect(mxShortPayroll2026Draft({...mx,period,gross,taxableBase:gross}).status).toBe("calculated"));
 it("prorates subsidy",()=>expect(mxShortPayroll2026Draft({...mx,gross:"5000",taxableBase:"5000",confirmedMonthlyTaxable:"10000",subsidyStatus:"eligible"}).result).toMatchObject({periodSubsidyMaximum:"264.30",subsidyEntitlement:"264.30"}));
 it("limits monthly allocated subsidy",()=>expect(mxShortPayroll2026Draft({...mx,gross:"5000",taxableBase:"5000",confirmedMonthlyTaxable:"10000",subsidyStatus:"eligible",priorAllocatedSubsidy:"500"}).result).toMatchObject({subsidyEntitlement:"35.65",allocatedAfter:"535.65"}));
 it("blocks conflicting previous allocation above income ceiling",()=>expect(mxShortPayroll2026Draft({...mx,priorAllocatedSubsidy:"20"}).status).toBe("review_required"));
 it("blocks cross-month interval",()=>expect(mxShortPayroll2026Draft({...mx,date:"2026-12-10"}).status).toBe("review_required"));
 it("blocks unknown subsidy status",()=>expect(mxShortPayroll2026Draft({...mx,subsidyStatus:"unknown"}).status).toBe("review_required"));
 it("rejects period base above monthly base",()=>expect(mxShortPayroll2026Draft({...mx,confirmedMonthlyTaxable:"1000"}).status).toBe("invalid_input"));
 it("blocks unverified year",()=>expect(mxShortPayroll2026Draft({...mx,date:"2027-01-15"}).status).toBe("rule_unavailable"));
});
const co={date:"2026-12-31",scope:"confirmed-variable-reference",kind:"prima",confirmedSalaryTotal:"14400000",confirmedTransportTotal:"1200000",confirmedReferenceDays:"180",confirmedEligibleDays:"180",paid:"0",priorAdvance:"none",interestPaid:"0"};
describe("CO variable salary reference",()=>{
 it("averages variable semester amounts including confirmed transport",()=>expect(coVariableBenefit2026Draft(co).result).toMatchObject({monthlyBase:"2600000.00",bonus:{accrued:"1300000.00"}}));
 it("requires matched semester days",()=>expect(coVariableBenefit2026Draft({...co,confirmedEligibleDays:"90"}).status).toBe("review_required"));
 it("annual severance average with partial accrual period",()=>expect(coVariableBenefit2026Draft({...co,kind:"cesantias",confirmedSalaryTotal:"28800000",confirmedTransportTotal:"2400000",confirmedReferenceDays:"360",confirmedEligibleDays:"180"}).result).toMatchObject({principal:{accrued:"1300000.00"},interest:{accrued:"78000.00"}}));
 it("blocks advance regime",()=>expect(coVariableBenefit2026Draft({...co,kind:"cesantias",priorAdvance:"yes"}).status).toBe("review_required"));
 it("vacation enjoyment excludes transport",()=>expect(coVariableBenefit2026Draft({...co,kind:"vacation",confirmedTransportTotal:"0",confirmedEligibleDays:"15"}).result.vacationPay.accrued).toBe("1200000.00"));
 it("blocks transport in vacation base",()=>expect(coVariableBenefit2026Draft({...co,kind:"vacation",confirmedEligibleDays:"15"}).status).toBe("review_required"));
 it("blocks zero reference",()=>expect(coVariableBenefit2026Draft({...co,confirmedReferenceDays:"0"}).status).toBe("invalid_input"));
 it("subtracts paid amount",()=>expect(coVariableBenefit2026Draft({...co,paid:"100000"}).result.bonus.balance).toBe("1200000.00"));
});
