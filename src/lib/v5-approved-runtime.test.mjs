import {describe,it,expect} from "vitest";
import {authorizeReviewedOperation,auditOperationCoverage,ENGINE_REVISION} from "./v5-operation-gate.mjs";
import {calculateApprovedTool,executeApprovedPayrollFile} from "./v5-approved-runtime.mjs";
import manifest from "../config/v3-tool-rules.json";
import operations from "../config/v5-operations.json";
const date="2026-12-15";
const request={toolId:"MX03",country:"mx",operation:"MX03-monthly",date,confirmed:true,input:{date}};
function fixture(op){
 const copy=structuredClone(manifest),[id,...branches]=operations[op],tool=copy.tools.find(t=>t.id===id);
 tool.enabled=true;tool.rules=branches.map(branch=>({branch,version:"TEST-"+branch,status:"approved",effectiveFrom:"2026-01-01",effectiveTo:"2026-12-31",sources:[{url:"https://example.com/test",article:"Fixture only"}],reviewedOn:date,reviewEvidence:"Synthetic test only",testEvidence:"Synthetic test only",goldenCasesPassed:true,automatedTestsPassed:true,parameters:{engineRevision:ENGINE_REVISION,approvedOperations:[op]}}));
 return copy;
}
describe("reviewed operation execution boundary",()=>{
 it.each(Object.entries(operations))("blocks real out-of-period operation %s",(operation,[toolId])=>expect(calculateApprovedTool({operation,toolId,country:toolId.slice(0,2).toLowerCase(),date:"2027-01-01",confirmed:true,input:{date:"2027-01-01"}}).status).not.toBe("calculated"));
 it("rejects caller-provided fake registry",()=>expect(calculateApprovedTool({...request,date:"2027-01-01",input:{date:"2027-01-01"},registry:fixture(request.operation)}).status).toBe("rule_unavailable"));
 it("does not generate template outside reviewed period",async()=>expect((await executeApprovedPayrollFile({operation:"CO05-template",toolId:"CO05",country:"co",date:"2027-01-01",confirmed:true,input:{}})).status).toBe("rule_unavailable"));
 it("authorizes only a matching synthetic test record",()=>expect(authorizeReviewedOperation(request,fixture(request.operation))).toMatchObject({status:"authorized",engineRevision:ENGINE_REVISION}));
 it("blocks unconfirmed request",()=>expect(authorizeReviewedOperation({...request,confirmed:false},fixture(request.operation)).status).toBe("review_required"));
 it("blocks date mismatch",()=>expect(authorizeReviewedOperation({...request,input:{date:"2027-01-01"}},fixture(request.operation)).status).toBe("invalid_input"));
 it("blocks version mismatch",()=>{const f=fixture(request.operation);f.tools.find(t=>t.id==="MX03").rules[0].parameters.engineRevision="old";expect(authorizeReviewedOperation(request,f).status).toBe("rule_unavailable")});
 it("blocks missing branch",()=>{const f=fixture(request.operation);f.tools.find(t=>t.id==="MX03").rules.pop();expect(authorizeReviewedOperation(request,f).status).toBe("rule_unavailable")});
 it("blocks operation not approved",()=>{const f=fixture(request.operation);f.tools.find(t=>t.id==="MX03").rules[0].parameters.approvedOperations=[];expect(authorizeReviewedOperation(request,f).status).toBe("rule_unavailable")});
 it("blocks a week crossing approval boundary",()=>{const operation="MX04-week",f=fixture(operation);f.tools.find(t=>t.id==="MX04").rules.forEach(r=>r.effectiveFrom="2026-12-10");expect(authorizeReviewedOperation({operation,toolId:"MX04",country:"mx",date:"2026-12-13",confirmed:true,input:{weekStart:"2026-12-07",weekEnd:"2026-12-13"}},f).status).toBe("rule_unavailable")});
 it("blocks a shift crossing approval boundary",()=>{const operation="CO01-shift",f=fixture(operation);f.tools.find(t=>t.id==="CO01").rules.forEach(r=>r.effectiveTo="2026-12-15");expect(authorizeReviewedOperation({operation,toolId:"CO01",country:"co",date,confirmed:true,input:{start:"2026-12-15T23:00",end:"2026-12-16T01:00"}},f).status).toBe("rule_unavailable")});
 it("keeps missing approved-scope branches visible",()=>expect(auditOperationCoverage(fixture("MX01-fixed"),date)).toContain("MX01: revisión de ejecución incompleta variable"));
});
