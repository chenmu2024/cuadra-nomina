import {describe,it,expect} from "vitest";
import {mxIsr2026Draft} from "./v4-mx-isr.mjs";
import {coServiceBonus2026Draft,coAnnualSeverance2026Draft} from "./v4-co-benefits.mjs";
const tax={date:"2026-12-15",period:"monthly",taxableBase:"15000"};
describe("DOF 2026 candidate withholding tariff",()=>{
 it("calculates monthly 15000",()=>expect(mxIsr2026Draft(tax).result.taxBeforeSubsidy).toBe("1402.82"));
 it.each([["844.60","16.22"],["7168.52","420.95"],["12598.03","1011.68"],["14644.65","1339.14"],["17533.65","1856.84"],["35362.84","5665.16"],["55736.69","10457.09"],["106410.51","25659.23"],["141880.67","37009.69"],["425642.00","133488.54"]])("preserves official monthly lower boundary %s",(taxableBase,expected)=>expect(mxIsr2026Draft({...tax,taxableBase}).result.taxBeforeSubsidy).toBe(expected));
 it.each([["7","194.47","3.71"],["10","277.81","5.30"],["15","416.71","7.95"]])("selects period %s",(period,taxableBase,expected)=>expect(mxIsr2026Draft({...tax,period,taxableBase}).result.taxBeforeSubsidy).toBe(expected));
 it("zero base",()=>expect(mxIsr2026Draft({...tax,taxableBase:"0"}).result.taxBeforeSubsidy).toBe("0.00"));
 it("blocks future year",()=>expect(mxIsr2026Draft({...tax,date:"2027-01-01"}).status).toBe("rule_unavailable"));
 it("blocks unknown period",()=>expect(mxIsr2026Draft({...tax,period:"14"}).status).toBe("review_required"));
 it("rejects subcent taxable base",()=>expect(mxIsr2026Draft({...tax,taxableBase:"100.001"}).status).toBe("invalid_input"));
});
const co={periodEnd:"2026-12-31",regime:"ordinary-fixed",monthlySalary:"2400000",confirmedTransport:"0",confirmedEligibleDays:"180",paid:"0",priorAdvance:"none",principalCredited:"0",interestPaid:"0"};
describe("CO ordinary candidate benefits",()=>{
 it("half year prima",()=>expect(coServiceBonus2026Draft(co).result.bonus.accrued).toBe("1200000.00"));
 it("confirmed transport allowance included",()=>expect(coServiceBonus2026Draft({...co,confirmedTransport:"200000"}).result.bonus.accrued).toBe("1300000.00"));
 it("partial prima",()=>expect(coServiceBonus2026Draft({...co,confirmedEligibleDays:"90",paid:"100000"}).result.bonus.balance).toBe("500000.00"));
 it("rejects days exceeding semester",()=>expect(coServiceBonus2026Draft({...co,confirmedEligibleDays:"181"}).status).toBe("invalid_input"));
 it("annual principal and interest",()=>expect(coAnnualSeverance2026Draft({...co,confirmedEligibleDays:"360"}).result).toMatchObject({principal:{accrued:"2400000.00"},interest:{accrued:"288000.00"}}));
 it("half year principal and interest",()=>expect(coAnnualSeverance2026Draft(co).result).toMatchObject({principal:{accrued:"1200000.00"},interest:{accrued:"72000.00"}}));
 it("requires review after advance",()=>expect(coAnnualSeverance2026Draft({...co,priorAdvance:"yes"}).status).toBe("review_required"));
 it("does not infer transport allowance",()=>expect(coServiceBonus2026Draft({...co,confirmedTransport:""}).status).toBe("invalid_input"));
 it("blocks special regime",()=>expect(coServiceBonus2026Draft({...co,regime:"special"}).status).toBe("review_required"));
 it("blocks unverified year",()=>expect(coAnnualSeverance2026Draft({...co,periodEnd:"2027-12-31"}).status).toBe("rule_unavailable"));
});

describe("CO date consistency",()=>{
 it("rejects 180 semester days on July 1",()=>expect(coServiceBonus2026Draft({...co,periodEnd:"2026-07-01"}).status).toBe("invalid_input"));
 it("rejects 180 annual days on January 1",()=>expect(coAnnualSeverance2026Draft({...co,periodEnd:"2026-01-01"}).status).toBe("invalid_input"));
 it("accepts one confirmed day on July 1",()=>expect(coServiceBonus2026Draft({...co,periodEnd:"2026-07-01",confirmedEligibleDays:"1"}).status).toBe("calculated"));
});
