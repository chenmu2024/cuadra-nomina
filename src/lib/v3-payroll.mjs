import { readAmount } from "./v3-money.mjs";
import { selectRule } from "./v3-rule-registry.mjs";
import manifest from "../config/v3-tool-rules.json" with {type:"json"};

// Internal arithmetic for a fully taxable gross amount and independently
// verified fixed deductions. Not a complete ISR/IMSS or subsidy implementation.
const cents=value=>{
 const d=readAmount(value);
 if(d.decimalPlaces()>2||d.gt("1000000000"))throw new Error("Importe fuera de rango.");
 return d.mul(100).toNumber();
};
const money=n=>readAmount(String(Math.abs(n))).div(100).toFixed(2);
const signed=n=>(n<0?"-":"")+money(n);
function prepareTable(table) {
 if(!Array.isArray(table)||!table.length||table.length>100)throw new Error("Tarifa inválida.");
 let previous;
 const bands=table.map(row=>{
  const lower=cents(row.lower),upper=cents(row.upper),fixed=cents(row.fixed);
  const rate=readAmount(row.percent);
  if(rate.gte(100)||upper<lower||lower!==(previous?previous.upper+1:0))throw new Error("Tramos inválidos o no contiguos.");
  const b={lower,upper,fixed,rate};
  if(previous){
   const priorTax=taxAt(previous,previous.upper);
   if(fixed<priorTax||fixed-priorTax>1)throw new Error("Tarifa no monótona para cálculo inverso.");
  }
  previous=b;return b;
 });
 return bands;
}
function taxAt(band,gross) {
 return readAmount(String(gross-band.lower)).mul(band.rate).div(100).plus(band.fixed).toDecimalPlaces(0).toNumber();
}
function prepare(input,table) {
 const bands=prepareTable(table);
 const imss=cents(input.confirmedImss),other=cents(input.confirmedOtherDeductions),subsidy=cents(input.confirmedSubsidy);
 return {bands,imss,other,subsidy,max:bands.at(-1).upper};
}
function evaluate(gross,p) {
 const band=p.bands.find(b=>gross>=b.lower&&gross<=b.upper);
 if(!band)throw new Error("Importe fuera de tarifa.");
 const tax=taxAt(band,gross),applied=Math.min(tax,p.subsidy),withheld=tax-applied;
 return {gross,tax,applied,withheld,net:gross-withheld-p.imss-p.other};
}
function display(r,p) {
 return {currency:"MXN",gross:money(r.gross),taxBeforeSubsidy:money(r.tax),subsidyApplied:money(r.applied),isrWithheld:money(r.withheld),imss:money(p.imss),otherDeductions:money(p.other),net:signed(r.net)};
}
export function grossToNetDraft(input,table) {
 const p=prepare(input,table),r=evaluate(cents(input.gross),p);
 if(r.net<0)return {status:"review_required",reason:"deductions_exceed_gross"};
 return {status:"calculated",result:display(r,p)};
}
// Returns the lowest gross cent meeting the target. Flat net intervals are
// explicitly reported; never claim a unique solution. No assumed IMSS formula.
export function netToGrossDraft(input,table) {
 const p=prepare(input,table),target=cents(input.targetNet);
 if(evaluate(p.max,p).net<target||evaluate(0,p).net>target)return {status:"review_required",reason:"target_outside_range"};
 let lo=0,hi=p.max;
 while(lo<hi){const mid=Math.floor((lo+hi)/2);if(evaluate(mid,p).net>=target)hi=mid;else lo=mid+1;}
 const r=evaluate(lo,p);
 if(r.net!==target)return {status:"review_required",reason:"no_exact_solution"};
 return {status:"calculated",result:display(r,p),multipleGrossValues:lo<p.max&&evaluate(lo+1,p).net===target};
}
export function payPeriodConversionDraft(input) {
 const amount=readAmount(input.amount),from=readAmount(input.fromUnits),to=readAmount(input.toUnits);
 if(!from.gt(0)||!to.gt(0))throw new Error("Periodo inválido.");
 return amount.mul(to).div(from).toFixed(2);
}
export function calculatePayroll(request) {
 if(request?.toolId!=="MX03"||request.country!=="mx"||!["gross-net","net-gross"].includes(request.branch))return {status:"review_required"};
 const chosen=selectRule(manifest,request);
 if(chosen.status!=="approved")return {status:chosen.status};
 const rules={};
 for(const branch of ["isr","imss","subsidy"]){
  const s=selectRule(manifest,{...request,branch});
  if(s.status!=="approved")return {status:"rule_unavailable"};
  rules[branch]=s.rule;
 }
 // Actual legal engines for IMSS, subsidy and taxable-base determination
 // remain absent. Do not expose a fixed-deduction approximation as payroll.
 return {status:"review_required",reason:"legal_calculation_not_implemented"};
}
