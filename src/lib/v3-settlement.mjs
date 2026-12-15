import { readAmount } from "./v3-money.mjs";
import { selectRule, validDate } from "./v3-rule-registry.mjs";
import manifest from "../config/v3-tool-rules.json" with { type:"json" };
const categories={
 mx:["salary","vacation","vacation-premium","annual-bonus","seniority-premium","indemnity"],
 co:["salary","vacation","service-bonus","severance-principal","severance-interest","indemnity"]
};
const cents=value=>{const d=readAmount(value);if(d.decimalPlaces()>2)throw new Error("Importe con más de dos decimales.");return d;};
const zero=()=>readAmount("0");
// Each row is one independently established obligation for a single category
// and period. No cross-category offsets; reject overlapping obligations.
export function settlementDraft(country,rows) {
 if(!Object.hasOwn(categories,country)||!Array.isArray(rows)||!rows.length||rows.length>20000)throw new Error("Liquidación inválida.");
 const grouped=new Map(), ids=new Set(), result=[];
 let accrued=zero(),paid=zero(),balance=zero(),excess=zero();
 for(const row of rows){
  if(typeof row.id!=="string"||!row.id.trim()||ids.has(row.id)||!categories[country].includes(row.category)||!validDate(row.from)||!validDate(row.to)||row.from>row.to)throw new Error("Concepto o periodo inválido.");
  ids.add(row.id);
  const group=grouped.get(row.category)??[];group.push(row);grouped.set(row.category,group);
  const a=cents(row.accrued),p=cents(row.paid),diff=a.minus(p),b=diff.gt(0)?diff:zero(),e=diff.lt(0)?diff.abs():zero();
  accrued=accrued.plus(a);paid=paid.plus(p);balance=balance.plus(b);excess=excess.plus(e);
  result.push({id:row.id,category:row.category,from:row.from,to:row.to,accrued:a.toFixed(2),paid:p.toFixed(2),balance:b.toFixed(2),excess:e.toFixed(2)});
 }
 for(const group of grouped.values()){
  group.sort((a,b)=>a.from.localeCompare(b.from));
  for(let i=1;i<group.length;i++)if(group[i].from<=group[i-1].to)throw new Error("Periodos superpuestos del mismo concepto.");
 }
 return {currency:country==="mx"?"MXN":"COP",lines:result,totals:{accrued:accrued.toFixed(2),paid:paid.toFixed(2),balance:balance.toFixed(2),excess:excess.toFixed(2)}};
}
// CO Art.64 candidate arithmetic, no decision on eligibility or salary band.
export function indemnityDraft(input) {
 const daily=readAmount(input.dailyBase);if(!daily.gt(0))throw new Error("Salario diario inválido.");
 let days;
 if(input.contract==="indefinite"){
  const first=readAmount(input.firstYearDays),annual=readAmount(input.additionalYearDays),remaining=readAmount(input.eligibleDaysAfterFirstYear),denominator=readAmount(input.yearDenominator);
  if(!denominator.gt(0))throw new Error("Divisor inválido.");
  days=first.plus(annual.mul(remaining).div(denominator));
 }else if(input.contract==="fixed"){
  days=readAmount(input.confirmedRemainingDays);
 }else if(input.contract==="work-contract"){
  const remaining=readAmount(input.confirmedRemainingDays),minimum=readAmount(input.minimumDays);
  days=remaining.gt(minimum)?remaining:minimum;
 }else throw new Error("Contrato inválido.");
 return {currency:"COP",indemnityDays:days.toDecimalPlaces(8).toString(),gross:daily.mul(days).toFixed(2)};
}
// Review gate for a single employee's supplied amounts. Disputed or unknown
// eligibility must not be translated into zero or automatic compensation.
export function calculateSettlement(request) {
 if(!request||!["MX05","CO02","CO07"].includes(request.toolId)||request.country!==(request.toolId==="MX05"?"mx":"co"))return {status:"review_required"};
 const expected=request.toolId==="MX05"?"termination":request.toolId==="CO02"?"balances":request.input?.contract;
 if(request.branch!==expected)return {status:"review_required"};
 const rule=selectRule(manifest,request);
 if(rule.status!=="approved")return {status:rule.status};
 if(request.input?.eligibilityConfirmed!==true)return {status:"review_required"};
 try{
  if(request.toolId==="CO07"){
   const p=rule.rule.parameters??{}, input=request.input;
   // A reviewed salary band must be identified by approved rule data.
   let keys=[], params=p;
   if(input.contract==="indefinite"){
    if(!["lower","upper"].includes(input.confirmedSalaryBand))return {status:"review_required"};
    params=p.bands?.[input.confirmedSalaryBand]??{};
    keys=["firstYearDays","additionalYearDays","yearDenominator"];
   }else if(input.contract==="work-contract")keys=["minimumDays"];
   if(keys.some(k=>typeof params[k]!=="string"))return {status:"rule_unavailable"};
   return {status:"calculated",ruleVersion:rule.rule.version,result:indemnityDraft({...input,...Object.fromEntries(keys.map(k=>[k,params[k]]))})};
  }
  const rows=request.input.rows;
  if(!Array.isArray(rows))return {status:"invalid_input"};
  const branches=["benefits",...(rows.some(x=>x.category==="indemnity")?["indemnity"]:[])];
  const versions={ [request.branch]:rule.rule.version };
  for(const branch of branches){
   const chosen=selectRule(manifest,{...request,branch});
   if(chosen.status!=="approved")return {status:"rule_unavailable"};
   versions[branch]=chosen.rule.version;
  }
  return {status:"calculated",ruleVersions:versions,result:settlementDraft(request.country,rows)};
 }catch{return {status:"invalid_input"};}
}
