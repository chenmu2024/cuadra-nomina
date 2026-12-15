import {calculateApprovedTool} from "../lib/v5-approved-runtime.mjs";
const primary={MX01:["MX01-fixed","anniversaryDate"],MX02:["MX02-fixed","periodEnd"],MX03:["MX03-monthly","date"],MX04:["MX04-week","weekEnd"],MX05:["MX05-resignation","endDate"],CO01:["CO01-shift","start"],CO02:["CO02-settlement","endDate"],CO03:["CO03-annual","periodEnd"],CO04:["CO04-fixed","periodEnd"],CO06:["CO06-compensation","periodEnd"]};
export function primaryReviewedRequest(id,values,confirmed){
 if(!values||Array.isArray(values))return null;
 const pair=id==="CO07"?[({"indefinite":"CO07-indefinite","fixed":"CO07-fixed","work-contract":"CO07-work"})[values.contract],"endDate"]:primary[id];
 if(!pair?.[0])return null;
 const input={...values};
 if(id==="CO01"){
  if(typeof values.start!=="string"||typeof values.end!=="string"||!["yes","no"].includes(values.rest))return null;
  input.restByDate={[values.start.slice(0,10)]:values.rest==="yes",[values.end.slice(0,10)]:values.rest==="yes"};
 }
 return {toolId:id,country:id.slice(0,2).toLowerCase(),operation:pair[0],date:typeof values[pair[1]]==="string"?values[pair[1]].slice(0,10):"",confirmed,input};
}
export function runPrimaryReviewed(id,values,confirmed){
 const request=primaryReviewedRequest(id,values,confirmed);
 return request?calculateApprovedTool(request):{status:"review_required"};
}
export function runExtraReviewed(operation,values,confirmed){
 if(typeof operation!=="string")return {status:"review_required"};
 const id=operation.slice(0,4);
 return calculateApprovedTool({toolId:id,country:id.slice(0,2).toLowerCase(),operation,date:values.date,confirmed,input:values});
}
