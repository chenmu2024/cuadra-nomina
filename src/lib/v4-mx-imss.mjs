import {validDate} from "./v3-rule-registry.mjs";
import {readAmount} from "./v3-money.mjs";
// Candidate employee contributions for the ordinary mandatory regime.
// Full calendar month, unchanged confirmed daily SBC and salary; no absences,
// incapacity, multiple employers, special insurance or employer contributions.
export function mxEmployeeImss2026Draft(input){
 try{
  if(!validDate(input.date))return {status:"invalid_input"};
  if(!input.date.startsWith("2026-"))return {status:"rule_unavailable"};
  if(input.insuranceScope!=="ordinary-full-month"||!["general","border"].includes(input.zone)||!["ordinary-minimum","above-minimum"].includes(input.wageStatus))return {status:"review_required"};
  const wage=readAmount(input.dailyWage),sbc=readAmount(input.dailySbc);
  const minimum=readAmount(input.zone==="border"?"440.87":"315.04");
  if(wage.decimalPlaces()>2||sbc.decimalPlaces()>2||sbc.lt(wage)||wage.lt(minimum))return {status:"review_required"};
  if(input.wageStatus==="ordinary-minimum"&&!wage.eq(minimum)||input.wageStatus==="above-minimum"&&!wage.gt(minimum))return {status:"review_required"};
  const month=Number(input.date.slice(5,7));
  const days=new Date(Date.UTC(2026,month,0)).getUTCDate();
  const uma=readAmount(month===1?"113.14":"117.31"),limit=uma.mul(25);
  const capped=sbc.gt(limit)?limit:sbc;
  const excess=capped.minus(uma.mul(3));
  const totalBase=capped.mul(days),excessBase=excess.gt(0)?excess.mul(days):readAmount("0");
  const parts=[
   ["excessMedical","0.4",excessBase],
   ["cashBenefits","0.25",totalBase],
   ["pensionerMedical","0.375",totalBase],
   ["disabilityLife","0.625",totalBase],
   ["oldAge","1.125",totalBase]
  ].map(([concept,rate,base])=>({concept,rate,amount:base.mul(rate).div(100).toFixed(2)}));
  const total=parts.reduce((sum,p)=>sum.plus(p.amount),readAmount("0"));
  const employerPays=input.wageStatus==="ordinary-minimum";
  return {status:"calculated",result:{currency:"MXN",days,dailyUma:uma.toFixed(2),dailySbc:sbc.toFixed(2),cappedSbc:capped.toFixed(2),sbcLimit:limit.toFixed(2),minimumWage:minimum.toFixed(2),parts,totalEmployeeShare:total.toFixed(2),employerPaysEmployeeShare:employerPays,employeeDeduction:employerPays?"0.00":total.toFixed(2),sourceArticle:"LSS 25, 28, 36, 106, 107, 147, 168; IMSS cuadro A.3",reviewStatus:"Candidato; redondeo por ramo, pendiente contraste SUA."}};
 }catch{return {status:"invalid_input"};}
}
