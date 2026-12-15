import {describe,it,expect} from "vitest";
import {planPublicRoutes} from "../../scripts/v6-public-routes.mjs";
import manifest from "../config/v3-tool-rules.json";
import realMetadata from "../config/content-metadata.json";
import packet from "../../docs/review/v5-operation-review.json";
import operations from "../config/v5-operations.json";
import {ENGINE_REVISION} from "./v5-operation-gate.mjs";
const date="2026-12-15";
function fixture(){
 const registry=structuredClone(manifest),p=structuredClone(packet),metadata={};
 p.engineRevision=ENGINE_REVISION;
 for(const t of registry.tools){
  t.enabled=true;
  t.rules=t.requiredBranches.map(branch=>({branch,status:"approved",version:"TEST-"+t.id+"-"+branch,effectiveFrom:"2026-01-01",effectiveTo:"2026-12-31",sources:[{url:"https://example.com/fixture",article:"Fixture"}],reviewedOn:date,reviewEvidence:"Synthetic test only",testEvidence:"Synthetic test only",goldenCasesPassed:true,automatedTestsPassed:true,parameters:{engineRevision:ENGINE_REVISION,approvedOperations:Object.entries(operations).filter(([,v])=>v[0]===t.id&&v.slice(1).includes(branch)).map(([k])=>k)}}));
  metadata["/"+t.country+"/"+t.slug+"/"]={contentUpdatedAt:date};
 }
 for(const e of p.entries)Object.assign(e,{reviewStatus:"approved",reviewer:"Synthetic reviewer (test only)",reviewDate:date,reviewType:"internal-ai-assisted",reviewEvidence:"Synthetic test only",independentEvidence:null,approvedEffectiveFrom:"2026-01-01",approvedEffectiveTo:"2026-12-31"});
 return {registry,metadata,packet:p,date};
}
describe("public route plan, synthetic fixtures only",()=>{
 it("does not generate production routes for disabled registry",()=>{const registry=structuredClone(manifest);registry.tools.forEach(t=>t.enabled=false);expect(planPublicRoutes({registry,metadata:{},packet,date})).toEqual([])});
 it("generates twelve real reviewed routes",()=>expect(planPublicRoutes({registry:manifest,metadata:realMetadata,packet,date:manifest.releaseReferenceDate})).toHaveLength(12));
 it("generates twelve distinct routes only in a complete synthetic fixture",()=>{const r=planPublicRoutes(fixture());expect(r).toHaveLength(12);expect(new Set(r.map(x=>x.params.country+"/"+x.params.slug)).size).toBe(12)});
 it("accepts internal review without external certification in a synthetic fixture",()=>{const f=fixture();expect(f.packet.entries.every(e=>e.independentEvidence===null)).toBe(true);expect(planPublicRoutes(f)).toHaveLength(12)});
 it("blocks an unspecified review type",()=>{const f=fixture();f.packet.entries[0].reviewType=null;expect(()=>planPublicRoutes(f)).toThrow(/expediente de revisión/)});
 it("blocks partial release",()=>{const f=fixture();f.registry.tools[0].enabled=false;expect(()=>planPublicRoutes(f)).toThrow(/conjunto completo/)});
 it("blocks flags without reviewed rules",()=>{const f=fixture();f.registry.tools[0].rules=[];expect(()=>planPublicRoutes(f)).toThrow(/aprobación vigente/)});
 it("blocks missing review evidence",()=>{const f=fixture();f.packet.entries[0].reviewEvidence=null;expect(()=>planPublicRoutes(f)).toThrow(/expediente de revisión/)});
 it("blocks stale engine evidence",()=>{const f=fixture();f.packet.engineRevision="old";expect(()=>planPublicRoutes(f)).toThrow(/no corresponde al motor/)});
 it("blocks expired evidence",()=>{const f=fixture();f.packet.entries[0].approvedEffectiveTo="2026-12-14";expect(()=>planPublicRoutes(f)).toThrow(/expediente de revisión/)});
 it("blocks a rule whose effective interval exceeds operation evidence",()=>{const f=fixture();f.packet.entries[0].approvedEffectiveFrom="2026-12-01";expect(()=>planPublicRoutes(f)).toThrow(/Vigencia de regla excede expediente de revisión/)});
 it("blocks future coverage beyond independent evidence",()=>{const f=fixture();f.packet.entries[0].approvedEffectiveTo="2026-12-20";expect(()=>planPublicRoutes(f)).toThrow(/Vigencia de regla excede expediente de revisión/)});
 it("blocks missing editorial metadata",()=>{const f=fixture();delete f.metadata[Object.keys(f.metadata)[0]];expect(()=>planPublicRoutes(f)).toThrow(/metadata editorial final/)});
 it("blocks unapproved operation even with approved branch",()=>{const f=fixture();f.registry.tools[0].rules[0].parameters.approvedOperations=[];expect(()=>planPublicRoutes(f)).toThrow(/revisión de ejecución incompleta/)});
});
