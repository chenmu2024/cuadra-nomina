import { describe, it, expect } from "vitest";
import manifest from "../config/v3-tool-rules.json";
import { auditRegistry, selectRule, validDate } from "./v3-rule-registry.mjs";
import { amountForUnits, percentageOf, sumAmounts } from "./v3-money.mjs";
const date="2026-12-15";
const request={toolId:"MX01",country:"mx",branch:"fixed",date};
function fixture() {
 const m=structuredClone(manifest), t=m.tools[0];
 t.enabled=true;
 t.rules=[{branch:"fixed",version:"synthetic-test-only",status:"approved",effectiveFrom:"2026-01-01",effectiveTo:"2026-12-31",sources:[{url:"https://example.org",article:"Synthetic fixture"}],reviewedOn:date,reviewEvidence:"Synthetic fixture only",testEvidence:"Synthetic fixture only",goldenCasesPassed:true,automatedTestsPassed:true}];
 return m;
}
describe("V3 publication boundaries",()=>{
 it("registers all twelve internally reviewed tools without modifying V1",()=>{expect(manifest.tools).toHaveLength(12); expect(manifest.tools.every(t=>t.enabled)).toBe(true);expect(auditRegistry(manifest,date)).toEqual([])});
 it("blocks every tool outside 2026",()=>{for(const t of manifest.tools)expect(selectRule(manifest,{toolId:t.id,country:t.country,branch:t.requiredBranches[0],date:"2027-01-01"}).status).toBe("rule_unavailable")});
 it.each(["2026-02-29","2026-04-31","2026-1-01","",null])("rejects invalid date %s",d=>expect(validDate(d)).toBe(false));
 it("accepts actual leap day",()=>expect(validDate("2024-02-29")).toBe(true));
 it("selects synthetic scoped version only",()=>{const m=fixture();expect(selectRule(m,request).status).toBe("approved");expect(selectRule(m,{...request,country:"co"}).status).toBe("rule_unavailable");expect(selectRule(m,{...request,branch:"tax"}).status).toBe("rule_unavailable")});
 it("does not carry a 2026 rule into 2027",()=>expect(selectRule(fixture(),{...request,date:"2027-01-01"}).status).toBe("rule_unavailable"));
 it("checks inclusive date boundaries",()=>{expect(selectRule(fixture(),{...request,date:"2026-01-01"}).status).toBe("approved");expect(selectRule(fixture(),{...request,date:"2026-12-31"}).status).toBe("approved")});
 it("blocks incomplete evidence",()=>{const m=fixture();m.tools[0].rules[0].testEvidence="";expect(selectRule(m,request).status).toBe("rule_unavailable")});
 it("blocks ambiguous overlapping versions",()=>{const m=fixture();m.tools[0].rules.push({...m.tools[0].rules[0],version:"overlap"});expect(selectRule(m,request).status).toBe("rule_unavailable");expect(auditRegistry(m,date).some(e=>e.includes("superpuestos"))).toBe(true)});
 it("blocks publication if any required branch lacks approval",()=>expect(auditRegistry(fixture(),date).some(e=>e.includes("tax"))).toBe(true));
});
describe("V3 arithmetic on supplied bases",()=>{
 it("calculates vacation pay and supplied premium",()=>{expect(amountForUnits("500","12")).toBe("6000.00");expect(percentageOf("6000","25")).toBe("1500.00");expect(percentageOf("6000","40")).toBe("2400.00")});
 it("computes supplied bonus and annual interest",()=>{expect(amountForUnits("500","15")).toBe("7500.00");expect(percentageOf("2400000","12")).toBe("288000.00")});
 it("sums supplied outstanding amounts exactly",()=>{expect(sumAmounts(["1000","500","800","200"])).toBe("2500.00");expect(sumAmounts(["0.1","0.2"])).toBe("0.30")});
 it("rounds half up",()=>expect(amountForUnits("1.005","1")).toBe("1.01"));
 it.each(["NaN","Infinity","-1","1e3","1,500","", "1234567890123456"])("rejects invalid amount %s",value=>expect(()=>amountForUnits(value,"1")).toThrow());
});
