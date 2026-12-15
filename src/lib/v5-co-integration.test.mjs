import {describe,it,expect} from "vitest";
import {coTermination2026Draft} from "./v4-termination.mjs";
import {coMonthlyDeposit2026Draft} from "./v5-co-deposit.mjs";
const co={startDate:"2026-01-01",endDate:"2026-12-31",scope:"confirmed-ordinary-termination",priorAdvance:"none",indemnityStatus:"confirmed-art64",monthlySalary:"2400000",confirmedTransport:"0",confirmedAnnualDays:"360",confirmedSemesterDays:"180",monthlyVacationBase:"2400000",confirmedVacationServiceDays:"360",salaryDue:"0",salaryPaid:"0",primaPaid:"0",principalCredited:"0",interestPaid:"0",vacationPaid:"0",contract:"indefinite",monthlyIndemnityBase:"3000000",confirmedMinimumWage:"1750905",confirmedServiceDays:"360",confirmedRemainingDays:"25",indemnityPaid:"0"};
describe("integrated confirmed termination compensation",()=>{
 it("adds separate indemnity to accrued benefits",()=>{const r=coTermination2026Draft(co).result;expect(r.totals.balance).toBe("8088000.00");expect(r.lines.find(x=>x.category==="indemnity").accrued).toBe("3000000.00")});
 it("subtracts indemnity already paid",()=>expect(coTermination2026Draft({...co,indemnityPaid:"1000000"}).result.totals.balance).toBe("7088000.00"));
 it("does not offset excess indemnity against benefits",()=>expect(coTermination2026Draft({...co,indemnityPaid:"4000000"}).result.totals).toMatchObject({balance:"5088000.00",excess:"1000000.00"}));
 it("uses remaining fixed term",()=>expect(coTermination2026Draft({...co,contract:"fixed"}).result.totals.balance).toBe("7588000.00"));
 it("rejects uncertain entitlement",()=>expect(coTermination2026Draft({...co,indemnityStatus:"unknown"}).status).toBe("review_required"));
 it("does not calculate if indemnity inputs missing",()=>expect(coTermination2026Draft({...co,monthlyIndemnityBase:""}).status).toBe("invalid_input"));
 it("does not include indemnity if not applicable",()=>expect(coTermination2026Draft({...co,indemnityStatus:"not-applicable",monthlyIndemnityBase:""}).result.totals.balance).toBe("5088000.00"));
});
const d={date:"2026-12-15",scope:"confirmed-monthly-fund-deposit",monthlySalary:"2400000",confirmedTransport:"200000",alreadyDeposited:"0"};
describe("separate monthly fund reconciliation",()=>{
 it("uses exactly 8.33 percent, not 1/12",()=>expect(coMonthlyDeposit2026Draft(d).result).toMatchObject({monthlyBase:"2600000.00",amount:"216580.00",balance:"216580.00",destination:"fondo de cesantías"}));
 it("deducts credited amount",()=>expect(coMonthlyDeposit2026Draft({...d,alreadyDeposited:"200000"}).result.balance).toBe("16580.00"));
 it("reports excess independently",()=>expect(coMonthlyDeposit2026Draft({...d,alreadyDeposited:"220000"}).result).toMatchObject({balance:"0.00",excess:"3420.00"}));
 it("requires confirmed scope",()=>expect(coMonthlyDeposit2026Draft({...d,scope:"unknown"}).status).toBe("review_required"));
 it("requires confirmed transport amount",()=>expect(coMonthlyDeposit2026Draft({...d,confirmedTransport:""}).status).toBe("invalid_input"));
 it("blocks unverified date",()=>expect(coMonthlyDeposit2026Draft({...d,date:"2027-01-01"}).status).toBe("rule_unavailable"));
});
