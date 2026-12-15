import { readAmount } from "./v3-money.mjs";
import { selectRule, validDate } from "./v3-rule-registry.mjs";
import manifest from "../config/v3-tool-rules.json" with { type: "json" };

const minuteStamp = value => {
  if(typeof value!=="string" || !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(value) || !validDate(value.slice(0,10))) throw new Error("Fecha u hora local inválida.");
  return Date.parse(value+":00Z")/60000;
};
const isoMinute = n=>new Date(n*60000).toISOString().slice(0,16);
// Wall-clock arithmetic, not elapsed time across timezone/DST changes.
// Split at every midnight; optional reviewed day/night boundaries per date.
export function splitShiftDraft(start,end,boundariesForDate=()=>[]) {
 const first=minuteStamp(start), last=minuteStamp(end);
 if(last<=first || last-first>7*1440) throw new Error("Intervalo inválido.");
 const rows=[];
 let current=first;
 while(current<last) {
  const day=Math.floor(current/1440)*1440, date=isoMinute(day).slice(0,10);
  const boundaries=boundariesForDate(date);
  if(!Array.isArray(boundaries)||boundaries.some(x=>!Number.isInteger(x)||x<1||x>1439)) throw new Error("Horario de regla inválido.");
  const next=Math.min(last,day+1440,...boundaries.map(x=>day+x).filter(x=>x>current));
  rows.push({date,start:isoMinute(current),end:isoMinute(next),minutes:next-current});
  current=next;
 }
 return rows;
}
const money2 = x=>x.toFixed(2);
const positive=value=>{const v=readAmount(value);if(!v.gt(0))throw new Error("Salario base inválido.");return v;};
// Only verified classification and reviewed percentages are inputs.
// A rest-day surcharge is separate from the mutually exclusive work category.
export function workSegmentDraft(input) {
 if(!Number.isInteger(input.minutes)||input.minutes<=0||input.minutes>1440) throw new Error("Duración inválida.");
 if(!["ordinary","night","extra-day","extra-night"].includes(input.category))throw new Error("Categoría inválida.");
 const base=positive(input.hourlyBase).mul(input.minutes).div(60);
 const addition=base.mul(readAmount(input.categoryPercent)).div(100);
 const rest=base.mul(readAmount(input.restPercent)).div(100);
 const total=base.plus(addition).plus(rest);
 const paid=readAmount(input.paid);
 if(paid.decimalPlaces()>2) throw new Error("Pago inválido.");
 const rounded=readAmount(money2(total)), difference=rounded.minus(paid);
 return {base:money2(base),categoryAddition:money2(addition),restAddition:money2(rest),accrued:money2(rounded),paid:money2(paid),balance:money2(difference.gt(0)?difference:readAmount("0")),excess:money2(difference.lt(0)?difference.abs():readAmount("0"))};
}
// MX weekly tier arithmetic: caller must establish the legally applicable week,
// chronological prior extra hours, thresholds and rates. Never truncate payable
// time at a statutory limit; flag excess for review instead.
export function mxOvertimeTiersDraft(input) {
 const total=readAmount(input.extraHours), prior=readAmount(input.priorExtraHours), limit=positive(input.firstTierHours), extraLimit=readAmount(input.extraTierHours);
 const base=positive(input.hourlyBase);
 const remaining=limit.minus(prior);
 const lower=remaining.lte(0)?readAmount("0"):remaining.lt(total)?remaining:total;
 const upper=total.minus(lower);
 const lowerPay=base.mul(lower).mul(readAmount(input.firstTierMultiplier));
 const upperPay=base.mul(upper).mul(readAmount(input.extraTierMultiplier));
 const paid=readAmount(input.paid); if(paid.decimalPlaces()>2)throw new Error("Pago inválido.");
 const accrued=readAmount(money2(lowerPay.plus(upperPay))), diff=accrued.minus(paid);
 return {firstTierHours:lower.toString(),extraTierHours:upper.toString(),accrued:money2(accrued),paid:money2(paid),balance:money2(diff.gt(0)?diff:readAmount("0")),excess:money2(diff.lt(0)?diff.abs():readAmount("0")),reviewLimit:prior.plus(total).gt(limit.plus(extraLimit))};
}
// Actual registry only. No default legal percentages. A classified CO segment
// must be wholly within a single date; caller must split and classify first.
export function calculateOvertime(request) {
 if(!request||!["MX04","CO01"].includes(request.toolId)||request.country!==({MX04:"mx",CO01:"co"})[request.toolId]) return {status:"review_required"};
 if(request.toolId==="MX04" && request.branch!=="overtime") return {status:"review_required"};
 if(request.toolId==="CO01" && !["ordinary","overtime"].includes(request.branch))return {status:"review_required"};
 const chosen=selectRule(manifest,request);
 if(chosen.status!=="approved")return {status:chosen.status};
 const p=chosen.rule.parameters??{}, input=request.input??{};
 try {
  if(request.toolId==="MX04"){
   const keys=["firstTierHours","extraTierHours","firstTierMultiplier","extraTierMultiplier"];
   if(keys.some(k=>typeof p[k]!=="string"))return {status:"rule_unavailable"};
   return {status:"calculated",ruleVersion:chosen.rule.version,result:mxOvertimeTiersDraft({...input,...Object.fromEntries(keys.map(k=>[k,p[k]]))})};
  }
  const rows=splitShiftDraft(input.start,input.end);
  if(rows.length!==1||rows[0].date!==request.date||!["ordinary","night","extra-day","extra-night"].includes(input.category)||typeof input.restDay!=="boolean")return {status:"review_required"};
  if((input.category.startsWith("extra-")?"overtime":"ordinary")!==request.branch)return {status:"review_required"};
  const categoryPercent=p.categoryRates?.[input.category];
  if(typeof categoryPercent!=="string")return {status:"rule_unavailable"};
  let restPercent="0",restRuleVersion;
  if(input.restDay){
   const rest=selectRule(manifest,{...request,branch:"rest-day"});
   if(rest.status!=="approved"||typeof rest.rule.parameters?.restPercent!=="string")return {status:"rule_unavailable"};
   restPercent=rest.rule.parameters.restPercent;restRuleVersion=rest.rule.version;
  }
  return {status:"calculated",ruleVersion:chosen.rule.version,...(restRuleVersion?{restRuleVersion}:{}),result:workSegmentDraft({...input,minutes:rows[0].minutes,categoryPercent,restPercent})};
 }catch{return {status:"invalid_input"};}
}
