import {coHourlyBaseDecimal} from "./v4-hourly-base.mjs";
import {splitShiftDraft} from "./v3-overtime.mjs";
import {validDate} from "./v3-rule-registry.mjs";
import {readAmount} from "./v3-money.mjs";
// 2026 ordinary regime. Work status (ordinary/extra), rest day or holiday,
// and hourly base must be established independently. No holiday inference.
export function coClassifiedShift2026Draft(input){
 try{
  if(!["ordinary","extra"].includes(input.workType)||input.regime!=="ordinary-fixed"||!["gradual","early-full"].includes(input.restPolicy))return {status:"review_required"};
  const mode=input.baseMode??"hourly";
  if(!["hourly","monthly"].includes(mode)||mode==="monthly"&&input.hourlyScope!=="confirmed-maximum-week")return {status:"review_required"};
  const hourly=mode==="hourly"?readAmount(input.hourlyBase):null,paid=readAmount(input.paid);
  if(hourly&&!hourly.gt(0)||paid.decimalPlaces()>2)return {status:"invalid_input"};
  const rows=splitShiftDraft(input.start,input.end,()=>[360,1140]);
  if(rows.some(r=>!validDate(r.date)||!r.date.startsWith("2026-")))return {status:"rule_unavailable"};
  if(rows.reduce((n,r)=>n+r.minutes,0)>1440)return {status:"review_required"};
  let base=readAmount("0"),categoryAddition=readAmount("0"),restAddition=readAmount("0");
  const segments=[];
  for(const r of rows){
   if(!Object.hasOwn(input.restByDate??{},r.date)||typeof input.restByDate[r.date]!=="boolean")return {status:"review_required"};
   const minute=Number(r.start.slice(11,13))*60+Number(r.start.slice(14,16));
   const night=minute<360||minute>=1140,extra=input.workType==="extra";
   const category=extra?(night?"extra-night":"extra-day"):(night?"night":"ordinary");
   const rate=extra?(night?"75":"25"):(night?"35":"0");
   const restRate=input.restByDate[r.date]?(input.restPolicy==="early-full"?"100":r.date<"2026-07-01"?"80":"90"):"0";
   const baseInfo=mode==="monthly"?coHourlyBaseDecimal(r.date,input.monthlySalary,input.hourlyScope):null;
   const segmentHourly=baseInfo?.hourly??hourly;
   const b=segmentHourly.mul(r.minutes).div(60),c=b.mul(rate).div(100),d=b.mul(restRate).div(100);
   base=base.plus(b);categoryAddition=categoryAddition.plus(c);restAddition=restAddition.plus(d);
   segments.push({...r,...(baseInfo?{monthlyHours:baseInfo.divisor,hourlyBase:segmentHourly.toFixed(2)}:{}),category,categoryPercent:rate,restPercent:restRate,base:b.toFixed(2),categoryAddition:c.toFixed(2),restAddition:d.toFixed(2)});
  }
  const accrued=readAmount(base.plus(categoryAddition).plus(restAddition).toFixed(2)),diff=accrued.minus(paid);
  return {status:"calculated",result:{currency:"COP",base:base.toFixed(2),categoryAddition:categoryAddition.toFixed(2),restAddition:restAddition.toFixed(2),accrued:accrued.toFixed(2),paid:paid.toFixed(2),balance:diff.gt(0)?diff.toFixed(2):"0.00",excess:diff.lt(0)?diff.abs().toFixed(2):"0.00",segments,sourceArticle:"CST 168; Ley 2466 arts. 10 y 14",reviewStatus:"Candidato 2026. No incluye descanso remunerado independiente ni determina compensatorios, límites o jornada pactada."}};
 }catch{return {status:"invalid_input"};}
}
