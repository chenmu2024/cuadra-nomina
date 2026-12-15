import {describe,it,expect} from "vitest";
import {toolDirectory} from "./v5-tool-directory.mjs";
import manifest from "../config/v3-tool-rules.json";
describe("V5 public and internal directories",()=>{
 it("lists twelve unique dev paths",()=>{const list=toolDirectory({preview:true});expect(list).toHaveLength(12);expect(new Set(list.map(t=>t.path)).size).toBe(12);expect(list.every(t=>t.path.startsWith("/__v3-preview/"))).toBe(true)});
 it("filters by country",()=>{expect(toolDirectory({preview:true,country:"mx"})).toHaveLength(5);expect(toolDirectory({preview:true,country:"co"})).toHaveLength(7);expect(toolDirectory({preview:true,country:"es"})).toEqual([])});
 it("does not leak any disabled route",()=>{const registry=structuredClone(manifest);for(const t of registry.tools)t.enabled=false;expect(toolDirectory({registry,date:"2026-12-15"})).toEqual([])});
 it("lists the twelve reviewed public URLs",()=>expect(toolDirectory()).toHaveLength(12));
 it("rejects an enabled flag without independent evidence",()=>{const registry=structuredClone(manifest);registry.tools[0].enabled=true;registry.tools[0].rules=[];expect(toolDirectory({registry,date:"2026-12-15",metadata:{"/mx/calculadora-prima-vacacional/":{contentUpdatedAt:"2026-12-15"}}})).toEqual([])});
 it("rejects missing editorial metadata",()=>{const registry=structuredClone(manifest),t=registry.tools[0];t.enabled=true;t.rules=t.requiredBranches.map(branch=>({branch,status:"approved",version:"TEST-"+branch,effectiveFrom:"2026-01-01",effectiveTo:"2026-12-31",sources:[{url:"https://example.com/",article:"Fixture"}],reviewedOn:"2026-12-15",reviewEvidence:"Fixture only",testEvidence:"Fixture only",goldenCasesPassed:true,automatedTestsPassed:true}));expect(toolDirectory({registry,metadata:{},date:"2026-12-15"})).toEqual([])});
 it("blocks invalid date for production",()=>expect(toolDirectory({date:"2026-02-30"})).toEqual([]));
});
