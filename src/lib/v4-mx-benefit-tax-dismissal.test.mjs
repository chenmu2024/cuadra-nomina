import {describe,it,expect} from "vitest";
import {mxBenefitTax2026Draft,mxDismissalComponents2026Draft} from "./v4-mx-benefit-tax-dismissal.mjs";
const b={date:"2026-12-15",scope:"confirmed-general-benefit",benefit:"annual-bonus",grossBenefit:"7500",priorExempt:"0",method:"exemption-only"};
describe("candidate annual exemption and limited monthly withholding",()=>{
 it("uses 30 UMA and taxable remainder",()=>expect(mxBenefitTax2026Draft(b).result).toMatchObject({annualExemptionLimit:"3519.30",exemptBenefit:"3519.30",taxableBenefit:"3980.70"}));
 it("uses 15 UMA for vacation premium",()=>expect(mxBenefitTax2026Draft({...b,benefit:"vacation-premium",grossBenefit:"2000"}).result).toMatchObject({annualExemptionLimit:"1759.65",taxableBenefit:"240.35"}));
 it("uses prior exemption only once",()=>expect(mxBenefitTax2026Draft({...b,priorExempt:"3000"}).result).toMatchObject({exemptBenefit:"519.30",taxableBenefit:"6980.70"}));
 it("never creates negative exemption",()=>expect(mxBenefitTax2026Draft({...b,priorExempt:"4000"}).result.exemptBenefit).toBe("0.00"));
 it("caps exemption at actual benefit",()=>expect(mxBenefitTax2026Draft({...b,grossBenefit:"1000"}).result.taxableBenefit).toBe("0.00"));
 it("uses January daily UMA",()=>expect(mxBenefitTax2026Draft({...b,date:"2026-01-31"}).result.annualExemptionLimit).toBe("3394.20"));
 it("blocks unverified year",()=>expect(mxBenefitTax2026Draft({...b,date:"2027-01-01"}).status).toBe("rule_unavailable"));
 it("blocks unconfirmed general treatment",()=>expect(mxBenefitTax2026Draft({...b,scope:"unknown"}).status).toBe("review_required"));
 it("calculates monthly ISR difference for confirmed no-subsidy scenario",()=>expect(mxBenefitTax2026Draft({...b,method:"monthly-difference",taxScope:"confirmed-no-subsidy-adjustment",ordinaryTaxable:"15000"}).result).toMatchObject({ordinaryIsr:"1402.82",combinedIsr:"2165.93",estimatedBenefitIsr:"763.11"}));
 it("blocks potential subsidy interactions",()=>expect(mxBenefitTax2026Draft({...b,method:"monthly-difference",taxScope:"confirmed-no-subsidy-adjustment",ordinaryTaxable:"11000"}).status).toBe("review_required"));
 it("requires prior exemption input",()=>expect(mxBenefitTax2026Draft({...b,priorExempt:""}).status).toBe("invalid_input"));
});
const d={date:"2026-12-15",scope:"confirmed-three-months-and-seniority",integratedDaily:"800",dailyWage:"700",confirmedMinimum:"315.04",confirmedServiceYears:"5.5",indemnityPaid:"0",seniorityPaid:"0",confirmedOtherBalance:"1000"};
describe("confirmed dismissal components",()=>{
 it("computes ninety days and capped seniority",()=>expect(mxDismissalComponents2026Draft(d).result).toMatchObject({seniorityDailyBase:"630.08",indemnity:{accrued:"72000.00"},seniority:{accrued:"41585.28"},combinedConfirmedBalance:"114585.28"}));
 it("uses wage below cap",()=>expect(mxDismissalComponents2026Draft({...d,dailyWage:"500"}).result.seniorityDailyBase).toBe("500.00"));
 it("does not offset excess against separate benefits",()=>expect(mxDismissalComponents2026Draft({...d,indemnityPaid:"80000"}).result).toMatchObject({indemnity:{balance:"0.00",excess:"8000.00"},combinedConfirmedBalance:"42585.28"}));
 it("blocks uncertain entitlement",()=>expect(mxDismissalComponents2026Draft({...d,scope:"unknown"}).status).toBe("review_required"));
 it("blocks inconsistent wage",()=>expect(mxDismissalComponents2026Draft({...d,integratedDaily:"600"}).status).toBe("review_required"));
 it("blocks unverified year",()=>expect(mxDismissalComponents2026Draft({...d,date:"2027-01-01"}).status).toBe("rule_unavailable"));
});
