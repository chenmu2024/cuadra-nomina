import {describe,it,expect} from "vitest";
import {mxEmployeeImss2026Draft} from "./v4-mx-imss.mjs";
import {mxWeeklyOvertimeCandidate} from "./v4-mx-weekly-overtime.mjs";
const imss={date:"2026-12-15",insuranceScope:"ordinary-full-month",zone:"general",wageStatus:"above-minimum",dailyWage:"500",dailySbc:"525"};
describe("candidate monthly employee IMSS",()=>{
 it("computes five branches and actual month days",()=>expect(mxEmployeeImss2026Draft(imss).result).toMatchObject({days:31,dailyUma:"117.31",cappedSbc:"525.00",employeeDeduction:"407.99"}));
 it("uses January UMA",()=>expect(mxEmployeeImss2026Draft({...imss,date:"2026-01-31"}).result.dailyUma).toBe("113.14"));
 it("uses actual February days",()=>expect(mxEmployeeImss2026Draft({...imss,date:"2026-02-15"}).result.days).toBe(28));
 it("caps confirmed SBC at 25 UMA",()=>expect(mxEmployeeImss2026Draft({...imss,dailySbc:"4000"}).result.cappedSbc).toBe("2932.75"));
 it("does not charge excess at exactly 3 UMA",()=>expect(mxEmployeeImss2026Draft({...imss,dailyWage:"330",dailySbc:"351.93"}).result.parts[0].amount).toBe("0.00"));
 it("employer pays employee share at confirmed general minimum",()=>expect(mxEmployeeImss2026Draft({...imss,wageStatus:"ordinary-minimum",dailyWage:"315.04",dailySbc:"330"}).result).toMatchObject({employerPaysEmployeeShare:true,employeeDeduction:"0.00"}));
 it("recognizes border minimum",()=>expect(mxEmployeeImss2026Draft({...imss,zone:"border",wageStatus:"ordinary-minimum",dailyWage:"440.87",dailySbc:"460"}).result.employeeDeduction).toBe("0.00"));
 it("rejects salary below minimum",()=>expect(mxEmployeeImss2026Draft({...imss,dailyWage:"300"}).status).toBe("review_required"));
 it("rejects contradictory wage classification",()=>expect(mxEmployeeImss2026Draft({...imss,wageStatus:"ordinary-minimum"}).status).toBe("review_required"));
 it("rejects SBC below wage",()=>expect(mxEmployeeImss2026Draft({...imss,dailySbc:"450"}).status).toBe("review_required"));
 it("blocks nonordinary insurance",()=>expect(mxEmployeeImss2026Draft({...imss,insuranceScope:"special"}).status).toBe("review_required"));
 it("blocks future parameters",()=>expect(mxEmployeeImss2026Draft({...imss,date:"2027-01-01"}).status).toBe("rule_unavailable"));
});
const ot={scope:"confirmed-ordinary-week",weekStart:"2026-12-07",weekEnd:"2026-12-13",hourlyBase:"100",extraHours:"3",priorExtraHours:"8",paid:"0"};
describe("candidate MX weekly overtime transition",()=>{
 it("calculates first and additional tiers",()=>expect(mxWeeklyOvertimeCandidate(ot).result).toMatchObject({firstTierHours:"1",extraTierHours:"2",accrued:"800.00",ordinaryWeeklyMaximum:48}));
 it.each([[2027,46,9],[2028,44,10],[2029,42,11],[2030,40,12]])("selects published transition %s",(y,h,t)=>expect(mxWeeklyOvertimeCandidate({...ot,weekStart:y+"-12-07",weekEnd:y+"-12-13"}).result).toMatchObject({ordinaryWeeklyMaximum:h,firstTierMaximum:t}));
 it("flags excess without truncation",()=>expect(mxWeeklyOvertimeCandidate({...ot,extraHours:"8"}).result).toMatchObject({reviewLimit:true,accrued:"2300.00"}));
 it("blocks pre-reform weeks",()=>expect(mxWeeklyOvertimeCandidate({...ot,weekStart:"2026-04-27",weekEnd:"2026-05-03"}).status).toBe("rule_unavailable"));
 it("blocks cross-year weeks",()=>expect(mxWeeklyOvertimeCandidate({...ot,weekStart:"2027-12-29",weekEnd:"2028-01-04"}).status).toBe("rule_unavailable"));
 it("rejects non-week periods",()=>expect(mxWeeklyOvertimeCandidate({...ot,weekEnd:"2026-12-12"}).status).toBe("invalid_input"));
 it("requires confirmed scope",()=>expect(mxWeeklyOvertimeCandidate({...ot,scope:"special"}).status).toBe("review_required"));
});
