import manifest from "../config/v3-tool-rules.json";
import drafts from "../../docs/research/v3-seo-page-drafts.json";
import contentMetadata from "../config/content-metadata.json";
import {selectRule,validDate} from "./v3-rule-registry.mjs";

// Release navigation mirrors the independent rule manifest and final editorial
// metadata. Existing release-check/verify-build must also verify real routes.
// Draft entries must never leak to public directories.
/** @returns {Array<{id:string,country:string,path:string,name:string,description:string}>} */
export function toolDirectory({preview=false,country="",registry=manifest,metadata=contentMetadata,date=registry.releaseReferenceDate??new Date().toISOString().slice(0,10)}={}){
 if(!preview&&!validDate(date))return [];
 return registry.tools.flatMap(tool=>{
  if(country&&tool.country!==country)return [];
  const page=drafts.pages.find(p=>p.id===tool.id);
  const url="/"+tool.country+"/"+tool.slug+"/";
  if(!page||page.url!==url)return [];
  if(!preview&&(!tool.enabled||!Object.hasOwn(metadata,url)||!tool.requiredBranches.length||!tool.requiredBranches.every(branch=>selectRule(registry,{toolId:tool.id,country:tool.country,branch,date}).status==="approved")))return [];
  return [{id:tool.id,country:tool.country,path:preview?"/__v3-preview"+url:url,name:page.h1,description:page.description}];
 });
}
