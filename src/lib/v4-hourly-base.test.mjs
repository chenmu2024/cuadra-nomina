import {describe,it,expect} from "vitest";
import {coHourlyTable2026Draft,mxDailyConversionDraft} from "./v4-hourly-base.mjs";
import {coClassifiedShift2026Draft} from "./v4-co-classified-shift.mjs";
const i={date:"2026-07-15",monthlySalary:"2100000",hourlyScope:"confirmed-maximum-week",restPolicy:"gradual"};
describe("hourly table ordinary maximum",()=>{
 it("uses 220 until July 14",()=>expect(coHourlyTable2026Draft({...i,date:"2026-07-14"}).result).toMatchObject({monthlyHours:220,weeklyHours:44,hourlyBase:"9545.45"}));
 it("uses 210 from July 15",()=>expect(coHourlyTable2026Draft(i).result).toMatchObject({monthlyHours:210,weeklyHours:42,hourlyBase:"10000.00"}));
 it("night overtime + rest",()=>expect(coHourlyTable2026Draft(i).result.rows[3]).toMatchObject({ordinaryDayAmount:"17500.00",restDayAmount:"26500.00"}));
 it("rest transition separate from hour transition",()=>expect(coHourlyTable2026Draft({...i,date:"2026-07-01"}).result.restPercent).toBe(90));
 it("blocks uncertain schedule",()=>expect(coHourlyTable2026Draft({...i,hourlyScope:"unknown"}).status).toBe("review_required"));
 it("blocks future year",()=>expect(coHourlyTable2026Draft({...i,date:"2027-01-01"}).status).toBe("rule_unavailable"));
 it("uses full-precision salary conversion across July 15 midnight",()=>expect(coClassifiedShift2026Draft({...i,regime:"ordinary-fixed",workType:"ordinary",baseMode:"monthly",start:"2026-07-14T23:00",end:"2026-07-15T01:00",restByDate:{"2026-07-14":false,"2026-07-15":false},paid:"0"}).result).toMatchObject({base:"19545.45",categoryAddition:"6840.91",accrued:"26386.36"}));
 it("blocks unknown monthly schedule in shift",()=>expect(coClassifiedShift2026Draft({...i,regime:"ordinary-fixed",workType:"ordinary",baseMode:"monthly",hourlyScope:"unknown",start:"2026-07-15T19:00",end:"2026-07-15T20:00",paid:"0"}).status).toBe("review_required"));
});
describe("fixed daily conversion",()=>{
 it.each([["weekly","3500"],["fortnight","7500"],["monthly","15000"]])("converts %s",(period,periodSalary)=>expect(mxDailyConversionDraft({scope:"confirmed-fixed-period",period,periodSalary}).result.dailySalary).toBe("500.00"));
 it("blocks unknown scope",()=>expect(mxDailyConversionDraft({scope:"unknown",period:"monthly",periodSalary:"15000"}).status).toBe("review_required"));
});
