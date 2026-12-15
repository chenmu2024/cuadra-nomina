import manifest from "../config/v3-tool-rules.json" with {type:"json"};
import operations from "../config/v5-operations.json" with {type:"json"};
import snapshot from "../config/v5-engine-snapshot.json" with {type:"json"};
import {selectRule,validDate} from "./v3-rule-registry.mjs";
export const ENGINE_REVISION=snapshot.revision;
const unavailable=()=>({status:"rule_unavailable"});
// This is a publication integrity guard, not a security boundary against a
// person modifying their own browser. Production caller always uses manifest.
export function authorizeReviewedOperation(request,registry=manifest){
 try{
  if(!request||!Object.hasOwn(operations,request.operation))return unavailable();
  const [toolId,...branches]=operations[request.operation],country=toolId.slice(0,2).toLowerCase();
  if(request.toolId!==toolId||request.country!==country||request.confirmed!==true)return {status:"review_required"};
  if(!validDate(request.date))return {status:"invalid_input"};
  const dates=[request.date];
  if(request.operation==="MX04-week"){
   const {weekStart,weekEnd}=request.input??{};
   if(!validDate(weekStart)||!validDate(weekEnd)||request.date!==weekEnd||Date.parse(weekEnd)-Date.parse(weekStart)!==6*86400000)return {status:"invalid_input"};
   for(let i=0;i<6;i++)dates.push(new Date(Date.parse(weekStart)+i*86400000).toISOString().slice(0,10));
  }else if(request.operation==="CO01-shift"){
   const start=request.input?.start?.slice(0,10),end=request.input?.end?.slice(0,10);
   if(!validDate(start)||!validDate(end)||request.date!==start||end<start||Date.parse(end)-Date.parse(start)>86400000)return {status:"invalid_input"};
   if(end!==start)dates.push(end);
  }else{
   const key=({"MX01-fixed":"anniversaryDate","MX02-fixed":"periodEnd","MX05-resignation":"endDate","CO02-settlement":"endDate","CO03-annual":"periodEnd","CO04-fixed":"periodEnd","CO06-compensation":"periodEnd","CO07-indefinite":"endDate","CO07-fixed":"endDate","CO07-work":"endDate"})[request.operation];
   if(key&&request.input?.[key]!==request.date)return {status:"invalid_input"};
   if(!key&&request.input?.date!==undefined&&request.input.date!==request.date)return {status:"invalid_input"};
  }
  const ruleVersions=[];
  for(const date of dates)for(const branch of branches){
   const r=selectRule(registry,{toolId,country,branch,date});
   if(r.status!=="approved"||r.rule.parameters?.engineRevision!==ENGINE_REVISION||!Array.isArray(r.rule.parameters?.approvedOperations)||!r.rule.parameters.approvedOperations.includes(request.operation))return unavailable();
   ruleVersions.push({date,branch,version:r.rule.version});
  }
  return {status:"authorized",engineRevision:ENGINE_REVISION,ruleVersions};
 }catch{return unavailable();}
}
export function auditOperationCoverage(registry,date){
 const errors=[];
 for(const tool of registry.tools.filter(t=>t.enabled)){
  for(const branch of tool.requiredBranches){
   const supported=Object.entries(operations).filter(([,spec])=>spec[0]===tool.id&&spec.slice(1).includes(branch)).map(([id])=>id);
   if(!supported.length){errors.push(tool.id+": rama sin ejecución "+branch);continue;}
   const r=selectRule(registry,{toolId:tool.id,country:tool.country,branch,date});
   if(r.status!=="approved"||r.rule.parameters?.engineRevision!==ENGINE_REVISION||!supported.every(id=>r.rule.parameters?.approvedOperations?.includes(id)))errors.push(tool.id+": revisión de ejecución incompleta "+branch);
  }
 }
 return errors;
}
