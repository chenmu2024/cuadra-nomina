import {describe,it,expect} from "vitest";
import {PREVIEW_FORMS,sampleFor,exampleSettlement,computePreview} from "./v3-preview-forms.mjs";
import manifest from "../config/v3-tool-rules.json";
describe("internal preview coverage",()=>{
 it("matches exactly twelve disabled manifest tools",()=>{expect(PREVIEW_FORMS.map(f=>f.id).sort()).toEqual(manifest.tools.map(f=>f.id).sort());expect(manifest.tools.every(f=>!f.enabled)).toBe(true)});
 it.each(PREVIEW_FORMS.filter(f=>!f.file).map(f=>[f.id,f]))("executes example %s",(_,f)=>{expect(computePreview(f,f.settlement?exampleSettlement(f):sampleFor(f),true).status).toBe("calculated")});
 it("requires explicit confirmation",()=>expect(computePreview(PREVIEW_FORMS[0],sampleFor(PREVIEW_FORMS[0]),false).status).toBe("review_required"));
 it("does not calculate malformed inputs",()=>expect(computePreview(PREVIEW_FORMS[0],{...sampleFor(PREVIEW_FORMS[0]),dailyBase:"x"},true).status).toBe("invalid_input"));
 it("identifies the synthetic tariff",()=>expect(PREVIEW_FORMS.find(f=>f.id==="MX03").notice).toContain("ficticia"));
});
