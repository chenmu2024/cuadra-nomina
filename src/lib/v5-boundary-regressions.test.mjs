import {describe,it,expect} from "vitest";
import {mxMonthlyPayroll2026Draft} from "./v4-mx-monthly-payroll.mjs";
import {coTermination2026Draft} from "./v4-termination.mjs";
const mx={date:"2026-12-15",scope:"confirmed-ordinary-month",subsidyStatus:"eligible",gross:"9451.20",taxableBase:"9451.20",confirmedImss:"0",confirmedOtherDeductions:"0",insuranceScope:"ordinary-full-month",zone:"general",wageStatus:"ordinary-minimum",dailyWage:"315.04",dailySbc:"330"};
describe("explicitly excluded minimum wage tax scenario",()=>{
 it.each(["automatic","confirmed"])("blocks minimum wage using %s IMSS",imssMode=>expect(mxMonthlyPayroll2026Draft({...mx,imssMode})).toMatchObject({status:"review_required",reason:"minimum_wage_tax_scope"}));
 it("keeps above-minimum ordinary calculation",()=>expect(mxMonthlyPayroll2026Draft({...mx,gross:"15000",taxableBase:"15000",dailyWage:"500",dailySbc:"525",wageStatus:"above-minimum",imssMode:"automatic"}).result.net).toBe("13189.19"));
});
const co={startDate:"2026-12-01",endDate:"2026-12-31",scope:"confirmed-ordinary-termination",priorAdvance:"none",indemnityStatus:"not-applicable",monthlySalary:"2400000",confirmedTransport:"0",confirmedAnnualDays:"30",confirmedSemesterDays:"30",monthlyVacationBase:"2400000",confirmedVacationServiceDays:"360",salaryDue:"0",salaryPaid:"0",primaPaid:"0",principalCredited:"0",interestPaid:"0",vacationPaid:"0"};
describe("termination employment period bound",()=>{
 it("rejects service days exceeding employment",()=>expect(coTermination2026Draft(co).status).toBe("invalid_input"));
 it("accepts confirmed days within employment",()=>expect(coTermination2026Draft({...co,confirmedVacationServiceDays:"30"}).status).toBe("calculated"));
});
