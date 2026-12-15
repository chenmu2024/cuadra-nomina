import {validDate} from "./v3-rule-registry.mjs";
import {readAmount} from "./v3-money.mjs";
import {mxOvertimeTiersDraft} from "./v3-overtime.mjs";
// DOF 01-05-2026, articles 66 and 68 and transitional provisions II/IV.
// Do not infer actual overtime or apply a new-law rate to a pre-reform week.
const ordinary={"2026":48,"2027":46,"2028":44,"2029":42,"2030":40};
const tiers={"2026":9,"2027":9,"2028":10,"2029":11,"2030":12};
export function mxWeeklyOvertimeCandidate(input){
 try{
  if(!validDate(input.weekStart)||!validDate(input.weekEnd))return {status:"invalid_input"};
  if((Date.parse(input.weekEnd)-Date.parse(input.weekStart))/86400000!==6)return {status:"invalid_input"};
  const year=input.weekStart.slice(0,4);
  if(input.weekStart<"2026-05-01"||!Object.hasOwn(tiers,year)||input.weekEnd.slice(0,4)!==year)return {status:"rule_unavailable"};
  if(input.scope!=="confirmed-ordinary-week")return {status:"review_required"};
  const extra=readAmount(input.extraHours),prior=readAmount(input.priorExtraHours);
  if(extra.plus(prior).gt(168))return {status:"invalid_input"};
  const result=mxOvertimeTiersDraft({...input,firstTierHours:String(tiers[year]),extraTierHours:"4",firstTierMultiplier:"2",extraTierMultiplier:"3"});
  return {status:"calculated",result:{currency:"MXN",weekStart:input.weekStart,weekEnd:input.weekEnd,ordinaryWeeklyMaximum:ordinary[year],firstTierMaximum:tiers[year],additionalTierMaximum:4,...result,sourceArticle:"LFT 66 y 68; transitorios II y IV, DOF 01-05-2026",reviewStatus:"Candidato; no comprueba jornada diaria, descanso, clasificación ni cambios posteriores de ley."}};
 }catch{return {status:"invalid_input"};}
}
