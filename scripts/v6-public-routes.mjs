import {auditRegistry,validDate} from "../src/lib/v3-rule-registry.mjs";
import {auditOperationCoverage,ENGINE_REVISION} from "../src/lib/v5-operation-gate.mjs";
import operations from "../src/config/v5-operations.json" with {type:"json"};
// Production route generation is an all-or-none release, not a preview switch.
// Internal AI-assisted review is sufficient; external professional certification is optional.
// The evidence packet is checked for completeness, not certified by software.
export function planPublicRoutes({registry,metadata,packet,date}){
 const enabled=registry.tools.filter(t=>t.enabled);
 if(!enabled.length)return [];
 const errors=[...auditRegistry(registry,date),...auditOperationCoverage(registry,date)];
 if(enabled.length!==12||registry.tools.length!==12)errors.push("La expansión debe publicarse como conjunto completo de doce herramientas.");
 if(packet?.engineRevision!==ENGINE_REVISION)errors.push("Expediente de revisión no corresponde al motor.");
 for(const [operation,[toolId,...branches]] of Object.entries(operations)){
  const rows=packet?.entries?.filter(x=>x.operation===operation&&x.toolId===toolId)??[];
  const e=rows[0];
  if(rows.length!==1||e.reviewStatus!=="approved"||typeof e.reviewer!=="string"||!e.reviewer.trim()||!validDate(e.reviewDate)||e.reviewDate>date||!["internal-ai-assisted","external-professional"].includes(e.reviewType)||typeof e.reviewEvidence!=="string"||!e.reviewEvidence.trim()||!validDate(e.approvedEffectiveFrom)||!validDate(e.approvedEffectiveTo)||e.approvedEffectiveFrom>date||e.approvedEffectiveTo<date){errors.push("Falta expediente de revisión vigente: "+operation);continue;}
  const tool=enabled.find(t=>t.id===toolId);
  for(const rule of tool?.rules??[]){
   if(rule.status!=="approved"||!branches.includes(rule.branch)||!rule.parameters?.approvedOperations?.includes(operation))continue;
   if(rule.effectiveFrom<e.approvedEffectiveFrom||rule.effectiveTo>e.approvedEffectiveTo)errors.push("Vigencia de regla excede expediente de revisión: "+operation+" / "+rule.branch);
  }
 }
 for(const t of enabled){
  const url="/"+t.country+"/"+t.slug+"/",m=metadata[url];
  if(!m||!validDate(m.contentUpdatedAt)||m.contentUpdatedAt>date)errors.push("Falta metadata editorial final: "+url);
 }
 if(errors.length)throw Error(errors.join("\n"));
 return enabled.map(t=>({params:{country:t.country,slug:t.slug},props:{tool:t}}));
}
