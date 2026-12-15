import {readAmount} from "./v3-money.mjs";
import {validDate,selectRule} from "./v3-rule-registry.mjs";
import manifest from "../config/v3-tool-rules.json" with {type:"json"};
const MAX_ROWS=20000;
export const TEMPLATE_HEADERS=Object.freeze(["ID empleado","Desde","Hasta","Devengado COP","Salud COP","Pensión COP","Retención COP","Otras deducciones COP","Pago registrado COP"]);
const keys=["employeeId","from","to","gross","health","pension","withholding","other","paid"];
const amount=v=>{const d=readAmount(v);if(d.decimalPlaces()>2)throw new Error("Importe con más de dos decimales.");return d;};
const zero=()=>readAmount("0");
function employeeId(v) {
 // String IDs preserve leading zeros and cannot become spreadsheet formulas.
 if(typeof v!=="string"||! /^[\p{L}\p{N}][\p{L}\p{N}_. -]{0,79}$/u.test(v)||v!==v.trim())throw new Error("ID inválido.");
 return v.normalize("NFKC").toLocaleUpperCase("es");
}
// Parsed rows only, never trust cached formula results as original payroll
// values. Input adapters must reject non-literal cells and enforce file limits.
export function rowsFromLiteralCells(cells) {
 if(!Array.isArray(cells)||cells.length<1||cells.length>MAX_ROWS+1)throw new Error("Número de filas inválido.");
 if(!Array.isArray(cells[0])||cells[0].length!==keys.length||!TEMPLATE_HEADERS.every((h,i)=>cells[0][i]===h))throw new Error("Encabezados no reconocidos.");
 return cells.slice(1).map((r,i)=>{
  if(!Array.isArray(r)||r.length!==keys.length||r.some(x=>typeof x!=="string"))throw new Error("Fila literal inválida: "+(i+2));
  return Object.fromEntries(keys.map((k,j)=>[k,r[j]]));
 });
}
export function reconcilePayrollDraft(rows) {
 if(!Array.isArray(rows)||rows.length>MAX_ROWS)throw new Error("Número de registros inválido.");
 const periods=new Map(), errors=[], results=[];
 let expected=zero(),paid=zero(),due=zero(),excess=zero();
 for(let i=0;i<rows.length;i++){
  try{
   const r=rows[i],id=employeeId(r.employeeId);
   if(!validDate(r.from)||!validDate(r.to)||r.from>r.to)throw new Error("Periodo inválido.");
   const g=amount(r.gross),deductions=amount(r.health).plus(amount(r.pension)).plus(amount(r.withholding)).plus(amount(r.other));
   if(deductions.gt(g))throw new Error("Deducciones superiores al devengado.");
   const net=g.minus(deductions),p=amount(r.paid),diff=net.minus(p),b=diff.gt(0)?diff:zero(),e=diff.lt(0)?diff.abs():zero();
   const list=periods.get(id)??[];list.push({from:r.from,to:r.to,row:i+2});periods.set(id,list);
   expected=expected.plus(net);paid=paid.plus(p);due=due.plus(b);excess=excess.plus(e);
   results.push({employeeId:r.employeeId,from:r.from,to:r.to,gross:g.toFixed(2),deductions:deductions.toFixed(2),expected:net.toFixed(2),paid:p.toFixed(2),balance:b.toFixed(2),excess:e.toFixed(2)});
  }catch(e){errors.push({row:i+2,message:e instanceof Error?e.message:"Registro inválido."});}
 }
 for(const list of periods.values()){
  list.sort((a,b)=>a.from.localeCompare(b.from));
  let maxEnd="";
  for(const r of list){if(r.from<=maxEnd)errors.push({row:r.row,message:"Periodo duplicado o superpuesto."});if(r.to>maxEnd)maxEnd=r.to;}
 }
 // Never produce a partial payable total after rejecting rows.
 if(errors.length)return {status:"invalid_input",errors};
 return {status:"calculated",currency:"COP",rows:results,totals:{expected:expected.toFixed(2),paid:paid.toFixed(2),balance:due.toFixed(2),excess:excess.toFixed(2)}};
}
async function workbook() {
 const excel=await import("exceljs");
 const Workbook=excel.Workbook??excel.default?.Workbook;
 if(typeof Workbook!=="function")throw new Error("No se pudo cargar ExcelJS.");
 return new Workbook();
}
function addSheet(w,name,headers,rows) {
 const s=w.addWorksheet(name);
 s.addRow(headers);s.getRow(1).font={bold:true};s.views=[{state:"frozen",ySplit:1}];
 s.columns.forEach(c=>{c.width=23;c.numFmt="@"});
 for(const row of rows)s.addRow(row.map(v=>String(v)));
 return s;
}
// No executable spreadsheet formulas, hyperlinks, macros, external links,
// or personally identifiable sample data. Numeric strings keep exact cents.
export async function createPayrollTemplateDraft() {
 const w=await workbook();
 addSheet(w,"Nómina",TEMPLATE_HEADERS,[]);
 addSheet(w,"Instrucciones",["Campo","Descripción"],[["ID empleado","Identificador interno; no incluya documento personal."],["Desde / Hasta","Fechas ISO AAAA-MM-DD."],["Importes","Valores COP sin separadores de miles; punto decimal; use 0 si no corresponde."],["Alcance","Capture importes ya verificados. No determina cotizaciones ni impuestos."]]);
 return w.xlsx.writeBuffer();
}
export async function createPayrollReportDraft(rows) {
 const r=reconcilePayrollDraft(rows);
 if(r.status!=="calculated")throw new Error("Corrija las filas antes de exportar.");
 const w=await workbook();
 addSheet(w,"Revisión",["ID empleado","Desde","Hasta","Devengado COP","Deducciones COP","Neto esperado COP","Pago COP","Saldo COP","Excedente COP"],r.rows.map(x=>[x.employeeId,x.from,x.to,x.gross,x.deductions,x.expected,x.paid,x.balance,x.excess]));
 addSheet(w,"Resumen",["Concepto","Importe COP"],[["Neto esperado",r.totals.expected],["Pago registrado",r.totals.paid],["Saldo pendiente",r.totals.balance],["Excedente",r.totals.excess]]);
 return w.xlsx.writeBuffer();
}
export function calculateTemplateReconciliation(request) {
 if(request?.toolId!=="CO05"||request.country!=="co"||request.branch!=="reconciliation")return {status:"review_required"};
 const r=selectRule(manifest,request);if(r.status!=="approved")return {status:r.status};
 try{return reconcilePayrollDraft(request.input.rows)}catch{return {status:"invalid_input"}}
}
