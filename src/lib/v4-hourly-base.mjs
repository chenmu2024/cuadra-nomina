import {validDate} from "./v3-rule-registry.mjs";
import {readAmount} from "./v3-money.mjs";
// Circular 101/2025 section 5.1, ordinary maximum full-time weekly schedule.
// Early adoption and shorter contractual/special schedules are excluded.
export function coHourlyBaseDecimal(date,salary,scope){
 if(!validDate(date)||!date.startsWith("2026-"))throw Error("Fecha no admitida.");
 if(scope!=="confirmed-maximum-week")throw Error("Jornada no confirmada.");
 const base=readAmount(salary);if(!base.gt(0)||base.decimalPlaces()>2)throw Error("Salario inválido.");
 const divisor=date<"2026-07-15"?220:210;
 return {divisor,weeklyHours:divisor/5,hourly:base.div(divisor)};
}
export function coHourlyTable2026Draft(i){
 try{
  if(!validDate(i.date))return {status:"invalid_input"};
  if(!i.date.startsWith("2026-"))return {status:"rule_unavailable"};
  if(i.hourlyScope!=="confirmed-maximum-week"||!["gradual","early-full"].includes(i.restPolicy))return {status:"review_required"};
  const {divisor,weeklyHours,hourly}=coHourlyBaseDecimal(i.date,i.monthlySalary,i.hourlyScope);
  const rest=i.restPolicy==="early-full"?100:i.date<"2026-07-01"?80:90;
  const rows=[["ordinary",0],["night",35],["extra-day",25],["extra-night",75]].map(([category,rate])=>({category,categoryPercent:rate,ordinaryDayAmount:hourly.mul(100+rate).div(100).toFixed(2),restDayAmount:hourly.mul(100+rate+rest).div(100).toFixed(2)}));
  return {status:"calculated",result:{currency:"COP",weeklyHours,monthlyHours:divisor,hourlyBase:hourly.toFixed(2),restPercent:rest,rows,sourceArticle:"Circular 101 de 2025, sección 5.1; CST 168; Ley 2466 art.14",reviewStatus:"Candidato de jornada máxima ordinaria. Valores totales por hora trabajada, no incluyen descanso remunerado independiente."}};
 }catch{return {status:"invalid_input"};}
}
export function mxDailyConversionDraft(i){
 try{
  if(i.scope!=="confirmed-fixed-period")return {status:"review_required"};
  const amount=readAmount(i.periodSalary),divisor={weekly:7,fortnight:15,monthly:30}[i.period];
  if(!divisor||!amount.gt(0)||amount.decimalPlaces()>2)return {status:"invalid_input"};
  const daily=amount.div(divisor);
  return {status:"calculated",result:{currency:"MXN",periodDays:divisor,dailySalary:daily.toFixed(2),reviewStatus:"Conversión aritmética de cuota fija; no determina salario integrado ni días efectivamente pagados."}};
 }catch{return {status:"invalid_input"};}
}
