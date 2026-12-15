import {validDate} from "./v3-rule-registry.mjs";
// Conservative input ceiling only, NOT a determination of legally accrued
// service days. Allow both elapsed calendar days and the 30-day monthly
// reference convention, including February month-end, then use the larger.
// The confirmed computable day count remains supplied by the user.
export function coConfirmedDaysCeiling(from,to){
 if(!validDate(from)||!validDate(to)||from>to)throw Error("Período inválido.");
 const parts=d=>d.split("-").map(Number);
 const [y1,m1,d1]=parts(from),[y2,m2,d2]=parts(to);
 const last=new Date(Date.UTC(y2,m2,0)).getUTCDate();
 const startDay=Math.min(d1,30),endDay=d2===last?30:Math.min(d2,30);
 const calendar=1+(Date.parse(to)-Date.parse(from))/86400000;
 const commercial=(y2-y1)*360+(m2-m1)*30+endDay-startDay+1;
 return Math.max(calendar,commercial);
}
