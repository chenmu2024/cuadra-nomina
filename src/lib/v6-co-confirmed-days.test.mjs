import {describe,it,expect} from "vitest";
import {coConfirmedDaysCeiling} from "./v6-co-confirmed-days.mjs";
import {coServiceBonus2026Draft,coAnnualSeverance2026Draft} from "./v4-co-benefits.mjs";
import {coTermination2026Draft,coIndemnity2026Draft} from "./v4-termination.mjs";
const base={periodEnd:"2026-02-28",regime:"ordinary-fixed",monthlySalary:"2400000",confirmedTransport:"0",confirmedEligibleDays:"60",paid:"0",priorAdvance:"none",principalCredited:"0",interestPaid:"0"};
const exit={startDate:"2026-01-01",endDate:"2026-02-28",scope:"confirmed-ordinary-termination",priorAdvance:"none",indemnityStatus:"not-applicable",monthlySalary:"2400000",confirmedTransport:"0",confirmedAnnualDays:"60",confirmedSemesterDays:"60",monthlyVacationBase:"2400000",confirmedVacationServiceDays:"60",salaryDue:"0",salaryPaid:"0",primaPaid:"0",principalCredited:"0",interestPaid:"0",vacationPaid:"0"};
describe("CO confirmed service days: calendar and monthly reference ceiling",()=>{
 it.each([["2026-01-01","2026-02-28",60],["2026-02-01","2026-02-28",30],["2024-02-01","2024-02-29",30],["2026-01-01","2026-01-31",31],["2026-07-01","2026-07-01",1],["2026-01-31","2026-02-01",2],["2026-02-15","2026-02-28",16]])("bounds %s to %s", (from,to,n)=>expect(coConfirmedDaysCeiling(from,to)).toBe(n));
 it("rejects reversed dates",()=>expect(()=>coConfirmedDaysCeiling("2026-02-28","2026-02-01")).toThrow());
 it("accepts confirmed 60 days for prima",()=>expect(coServiceBonus2026Draft(base).result.bonus.accrued).toBe("400000.00"));
 it("accepts confirmed 60 days for cesantias",()=>expect(coAnnualSeverance2026Draft(base).result).toMatchObject({principal:{accrued:"400000.00"},interest:{accrued:"8000.00"}}));
 it("rejects 61 days for Jan-Feb",()=>expect(coServiceBonus2026Draft({...base,confirmedEligibleDays:"61"}).status).toBe("invalid_input"));
 it("still rejects 180 days on July 1",()=>expect(coServiceBonus2026Draft({...base,periodEnd:"2026-07-01",confirmedEligibleDays:"180"}).status).toBe("invalid_input"));
 it("accepts termination with confirmed 60 days",()=>expect(coTermination2026Draft(exit).status).toBe("calculated"));
 it("rejects excess vacation service days",()=>expect(coTermination2026Draft({...exit,confirmedVacationServiceDays:"61"}).status).toBe("invalid_input"));
 it("accepts confirmed two months for art64",()=>expect(coIndemnity2026Draft({startDate:exit.startDate,endDate:exit.endDate,scope:"confirmed-art64",contract:"indefinite",monthlyIndemnityBase:"2400000",confirmedMinimumWage:"1750905",confirmedServiceDays:"60"}).result.gross).toBe("2400000.00"));
});
