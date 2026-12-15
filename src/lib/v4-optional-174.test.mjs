import {describe,it,expect} from "vitest";
import {mxBenefitTax2026Draft} from "./v4-mx-benefit-tax-dismissal.mjs";
const b={date:"2026-12-15",scope:"confirmed-general-benefit",benefit:"annual-bonus",grossBenefit:"7500",priorExempt:"0",method:"optional-174",taxScope:"confirmed-no-subsidy-adjustment",ordinaryTaxable:"15000"};
describe("RLISR 174 candidate, confirmed no subsidy",()=>{
 it("uses taxable remuneration monthly equivalent and effective rate",()=>expect(mxBenefitTax2026Draft(b).result).toMatchObject({taxableBenefit:"3980.70",monthlyEquivalent:"331.54",ordinaryIsr:"1402.82",combinedIsr:"1462.23",estimatedBenefitIsr:"713.32"}));
 it("zero taxable benefit has zero withholding without division",()=>expect(mxBenefitTax2026Draft({...b,grossBenefit:"1000"}).result).toMatchObject({monthlyEquivalent:"0.00",estimatedBenefitIsr:"0.00"}));
 it("blocks subcent monthly equivalent",()=>expect(mxBenefitTax2026Draft({...b,grossBenefit:"3519.31"}).status).toBe("review_required"));
 it("requires confirmed tax scope",()=>expect(mxBenefitTax2026Draft({...b,taxScope:"unknown"}).status).toBe("review_required"));
 it("blocks ordinary base within subsidy range",()=>expect(mxBenefitTax2026Draft({...b,ordinaryTaxable:"11492.66"}).status).toBe("review_required"));
 it("uses same exemption across both methods",()=>{const optional=mxBenefitTax2026Draft(b).result;const monthly=mxBenefitTax2026Draft({...b,method:"monthly-difference"}).result;expect(optional.exemptBenefit).toBe(monthly.exemptBenefit);expect(optional.taxableBenefit).toBe(monthly.taxableBenefit)});
 it("does not assume optional method always cheaper",()=>expect(mxBenefitTax2026Draft(b).result.sourceArticle).toContain("174"));
 it("blocks future year",()=>expect(mxBenefitTax2026Draft({...b,date:"2027-01-01"}).status).toBe("rule_unavailable"));
});
