import {describe,it,expect,vi} from "vitest";
// Mock only the manifest in this isolated Vitest file. Real authorization,
// date binding, UI form mapping, calculation engines and file handlers run.
// No fixture is written to the production registry or used in a build.
vi.mock("../config/v3-tool-rules.json",async importOriginal=>{
 const original=await importOriginal(),registry=structuredClone(original.default);
 const {default:ops}=await import("../config/v5-operations.json");
 const {default:snapshot}=await import("../config/v5-engine-snapshot.json");
 for(const t of registry.tools){
  t.enabled=true;
  t.rules=t.requiredBranches.map(branch=>({branch,status:"approved",version:"TEST-"+t.id+"-"+branch,effectiveFrom:"2026-01-01",effectiveTo:"2026-12-31",sources:[{url:"https://example.com/fixture",article:"Synthetic only"}],reviewedOn:"2026-12-15",reviewEvidence:"Synthetic test only",testEvidence:"Synthetic test only",goldenCasesPassed:true,automatedTestsPassed:true,parameters:{engineRevision:snapshot.revision,approvedOperations:Object.entries(ops).filter(([,v])=>v[0]===t.id&&v.slice(1).includes(branch)).map(([k])=>k)}}));
 }
 return {default:registry};
});
import {PREVIEW_FORMS,sampleFor,computePreview} from "../dev/v3-preview-forms.mjs";
import {primaryReviewedRequest,runPrimaryReviewed,runExtraReviewed} from "../dev/v5-reviewed-form-bridge.mjs";
import {reviewedExtraSpecs} from "../dev/V3Preview.jsx";
import {executeApprovedPayrollFile} from "./v5-approved-runtime.mjs";
import {ENGINE_REVISION} from "./v5-operation-gate.mjs";
import {TEMPLATE_HEADERS} from "./v3-payroll-template.mjs";
import operations from "../config/v5-operations.json";
import ExcelJS from "exceljs";
const primary=PREVIEW_FORMS.filter(f=>!f.file);
const extra=reviewedExtraSpecs();
const assertStamped=r=>{expect(r.status).toBe("calculated");expect(r.engineRevision).toBe(ENGINE_REVISION);expect(r.ruleVersions.length).toBeGreaterThan(0);expect(r.ruleVersions.every(x=>x.version.startsWith("TEST-"))).toBe(true);};
const fileRequest=(operation,input)=>({operation,toolId:"CO05",country:"co",date:"2026-12-15",confirmed:true,input});
const csv=new TextEncoder().encode(TEMPLATE_HEADERS.join(",")+"\n0001,2026-12-01,2026-12-15,1000,40,40,10,0,900");
describe("reviewed positive paths with test-only approval fixture",()=>{
 it.each(primary)("maps primary $id to the existing candidate result",form=>{
  const input=sampleFor(form),candidate=computePreview(form,input,true),actual=runPrimaryReviewed(form.id,input,true);
  assertStamped(actual);expect(candidate.status).toBe("calculated");expect(actual.result).toEqual(candidate.result);
 });
 it.each(["fixed","work-contract"])("maps the CO07 %s contract",contract=>{
  const form=primary.find(f=>f.id==="CO07"),input={...sampleFor(form),contract};
  const actual=runPrimaryReviewed(form.id,input,true);assertStamped(actual);expect(actual.result).toEqual(computePreview(form,input,true).result);
 });
 it.each(extra)("maps extra $operation to its candidate result",spec=>{
  const input={...spec.defaults,...Object.fromEntries(spec.fields.map(([key,,value])=>[key,value]))};
  const actual=runExtraReviewed(spec.operation,input,true),candidate=spec.run(input);
  assertStamped(actual);expect(candidate.status).toBe("calculated");expect(actual.result).toEqual(candidate.result);
 });
 it("covers every registered operation exactly once",()=>{
  const ids=[...primary.map(f=>primaryReviewedRequest(f.id,sampleFor(f),true).operation),"CO07-fixed","CO07-work",...extra.map(s=>s.operation),"CO05-template","CO05-reconciliation","CO05-report"];
  expect(ids).toHaveLength(Object.keys(operations).length);expect([...ids].sort()).toEqual(Object.keys(operations).sort());
 });
 it("generates the real Excel template after test-only authorization",async()=>{
  const r=await executeApprovedPayrollFile(fileRequest("CO05-template",{}));assertStamped(r);
  const w=new ExcelJS.Workbook();await w.xlsx.load(r.result.bytes);expect(w.getWorksheet("Nómina").getCell("A1").value).toBe("ID empleado");
 });
 it("imports and reconciles actual CSV bytes",async()=>{
  const r=await executeApprovedPayrollFile(fileRequest("CO05-reconciliation",{buffer:csv,format:"csv",delimiter:","}));assertStamped(r);expect(r.result.review.totals).toMatchObject({expected:"910.00",balance:"10.00"});
 });
 it("exports actual reconciled rows as Excel",async()=>{
  const imported=await executeApprovedPayrollFile(fileRequest("CO05-reconciliation",{buffer:csv,format:"csv",delimiter:","}));
  const r=await executeApprovedPayrollFile(fileRequest("CO05-report",{rows:imported.result.rows}));assertStamped(r);
  const w=new ExcelJS.Workbook();await w.xlsx.load(r.result.bytes);expect(w.getWorksheet("Revisión").getCell("A2").value).toBe("0001");expect(w.getWorksheet("Resumen").getCell("B4").value).toBe("10.00");
 });
 it("still rejects missing user confirmation",()=>{const f=primary[0];expect(runPrimaryReviewed(f.id,sampleFor(f),false).status).toBe("review_required")});
 it("still rejects a date outside the fixture",()=>expect(runExtraReviewed("MX01-variable",{date:"2027-01-01"},true).status).toBe("rule_unavailable"));
});
