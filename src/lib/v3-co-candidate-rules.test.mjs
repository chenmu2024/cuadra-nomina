import {describe,it,expect} from "vitest";
import {coWeeklyHoursDraft,coAdvanceDepositDraft} from "./v3-co-candidate-rules.mjs";
describe("candidate Colombian rules, not approved",()=>{
 it.each([["2023-07-15",47],["2024-07-14",47],["2024-07-15",46],["2025-07-14",46],["2025-07-15",44],["2026-07-14",44],["2026-07-15",42],["2026-12-31",42]])("ordinary weekly limit %s",(date,h)=>expect(coWeeklyHoursDraft(date).statutoryMaximum).toBe(h));
 it("does not apply unknown periods",()=>expect(coWeeklyHoursDraft("2027-01-01").status).toBe("rule_unavailable"));
 it("permits confirmed earlier adoption",()=>expect(coWeeklyHoursDraft("2025-07-15",42).contractHours).toBe(42));
 it("does not invent actual contracted hours",()=>expect(coWeeklyHoursDraft("2026-12-15").contractHours).toBeNull());
 it("flags incompatible contract hours",()=>expect(coWeeklyHoursDraft("2026-12-15",44).status).toBe("review_required"));
 it("calculates advance without equating 8.33 to 1/12",()=>expect(coAdvanceDepositDraft({confirmedMonthlyBase:"2400000",alreadyDeposited:"0",regimeConfirmed:true})).toMatchObject({status:"draft",amount:"199920.00",destination:"fondo de cesantías"}));
 it("deducts confirmed prior deposits",()=>expect(coAdvanceDepositDraft({confirmedMonthlyBase:"2400000",alreadyDeposited:"100000",regimeConfirmed:true}).balance).toBe("99920.00"));
 it("requires independently confirmed deposit regime",()=>expect(coAdvanceDepositDraft({confirmedMonthlyBase:"2400000",alreadyDeposited:"0"}).status).toBe("review_required"));
 it("rejects missing base",()=>expect(coAdvanceDepositDraft({alreadyDeposited:"0",regimeConfirmed:true}).status).toBe("invalid_input"));
});
