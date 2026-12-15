import {mxShortPayroll2026Draft} from "../lib/v5-mx-short-payroll.mjs";
import {coVariableBenefit2026Draft} from "../lib/v5-co-variable-benefit.mjs";
import {coMonthlyDeposit2026Draft} from "../lib/v5-co-deposit.mjs";
import {mxBenefitTax2026Draft,mxDismissalComponents2026Draft} from "../lib/v4-mx-benefit-tax-dismissal.mjs";
import {coHourlyTable2026Draft,mxDailyConversionDraft} from "../lib/v4-hourly-base.mjs";
import React,{useState,useRef,useEffect,useId} from "react";
import {PREVIEW_FORMS,LABELS,sampleFor,exampleSettlement,computePreview} from "./v3-preview-forms.mjs";
import {mxInverseMonthly2026Draft,mxFixedSbcEstimateDraft} from "../lib/v4-mx-inverse-sbc.mjs";
const label=k=>LABELS[k]??k;
const statusMessage=s=>({invalid_input:"Revise los campos y los importes: hay datos inválidos.",rule_unavailable:"No hay parámetros verificados para esta fecha o período.",review_required:"El supuesto requiere revisión; no se puede calcular con este módulo."}[s]??"No se pudo calcular.");
const summaryKey={MX01:["premium","balance"],MX02:["bonus","balance"],MX03:["net"],MX04:["balance"],MX05:["totals","balance"],CO01:["balance"],CO02:["totals","balance"],CO03:["principal","balance"],CO04:["bonus","balance"],CO06:["compensation","balance"],CO07:["gross"]};
function PrimaryResult({id,value,currency}){const path=summaryKey[id];const amount=path?.reduce((v,k)=>v?.[k],value);if(typeof amount!=="string")return null;return <div className="v4-primary-result"><span>{id==="MX03"?"Neto estimado":id==="CO07"?"Indemnización bruta":id==="CO03"?"Saldo de cesantías (sin intereses)":"Saldo del concepto o liquidación"}</span><strong>{amount} <small>{currency}</small></strong><span>Revise el desglose y los supuestos.</span></div>;}
function Result({value}){
 if(value===null||value===undefined)return null;
 if(Array.isArray(value))return <div>{value.map((v,i)=><Result key={i} value={v}/>)}</div>;
 if(typeof value==="object")return <dl className="v3-results">{Object.entries(value).filter(([k])=>k!=="status").map(([k,v])=><React.Fragment key={k}><dt>{label(k)}</dt><dd>{typeof v==="object"?<Result value={v}/>:typeof v==="boolean"?v?"Sí":"No":label(v)}</dd></React.Fragment>)}</dl>;
 return <span>{String(value)}</span>;
}
function Payroll(){
 const [file,setFile]=useState(null),[delimiter,setDelimiter]=useState(","),[busy,setBusy]=useState(false),[error,setError]=useState(""),[data,setData]=useState(null);
 const worker=useRef(null),timer=useRef(null),picker=useRef(null);
 function stop(){worker.current?.terminate();worker.current=null;clearTimeout(timer.current);}
 useEffect(()=>()=>stop(),[]);
 function cancel(){stop();setBusy(false);setError("");setData(null);setFile(null);if(picker.current)picker.current.value="";}
 function start(action){
  stop();setBusy(true);setError("");
  if(action==="import"){
   setData(null);
   if(!file||file.size===0||file.size>10*1024*1024){setBusy(false);setError("Archivo vacío o superior a 10 MiB.");return;}
  }
  try{
   const w=new Worker(new URL("./v3-payroll-preview.worker.mjs",import.meta.url),{type:"module"});worker.current=w;
   function finish(){if(worker.current!==w)return false;stop();setBusy(false);return true;}
   w.onerror=()=>{if(finish())setError("No se pudo iniciar el procesamiento local.");};
   w.onmessage=({data:message})=>{
    if(!finish())return;
    if(message.kind==="error")setError(message.message);
    if(message.kind==="import")setData(message);
    if(message.kind==="download"){
     const url=URL.createObjectURL(new Blob([message.bytes],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));
     const a=document.createElement("a");a.href=url;a.download=message.filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
   };
   timer.current=setTimeout(()=>{if(finish())setError("Tiempo de procesamiento agotado. Pruebe un archivo más pequeño.");},60000);
   const format=file?.name.toLowerCase().endsWith(".xlsx")?"xlsx":file?.name.toLowerCase().endsWith(".csv")?"csv":"";
   w.postMessage({action,file,format,delimiter,rows:action==="report"?data?.rows:undefined});
  }catch{stop();setBusy(false);setError("El navegador no pudo iniciar el procesamiento local.");}
 }
 const review=data?.review;
 return <section className="v3-panel"><h2>Archivo de nómina</h2><p>Utilice datos ficticios. Descargue nuestra plantilla, conserve el formato de texto y vuelva a importarla. No se calculan cotizaciones legales. El lector rechaza fórmulas, celdas combinadas, hojas ocultas, vínculos externos y estructuras ajenas a esta plantilla.</p>
 <div className="v3-actions"><button type="button" disabled={busy} onClick={()=>start("template")}>Descargar plantilla XLSX</button><button type="button" onClick={cancel}>Limpiar / cancelar</button></div>
 <label>Archivo XLSX o CSV<input ref={picker} type="file" accept=".xlsx,.csv" disabled={busy} onChange={e=>{setFile(e.target.files?.[0]??null);setData(null);setError("");}}/></label>
 <label>Separador CSV<select value={delimiter} disabled={busy} onChange={e=>{setDelimiter(e.target.value);setData(null);}}><option value=",">Coma</option><option value=";">Punto y coma</option><option value={"\t"}>Tabulador</option></select></label>
 <button type="button" disabled={!file||busy} onClick={()=>start("import")}>Importar y revisar</button>
 {busy&&<p role="status">Procesando en el dispositivo…</p>}{error&&<p role="alert">{error}</p>}
 {review?.status==="invalid_input"&&<div role="alert"><h3>Corrija los registros</h3><ul>{review.errors.slice(0,30).map((e,i)=><li key={i}>Fila {e.row}: {e.message}</li>)}</ul><p>{review.errors.length} incidencias.</p></div>}
 {review?.status==="calculated"&&<div aria-live="polite"><h3>Resumen de revisión · COP</h3><Result value={review.totals}/><p>{review.rows.length} registros; vista de los primeros 30.</p><div className="v3-table"><table><thead><tr>{["ID","Neto esperado","Pago","Saldo","Excedente"].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{review.rows.slice(0,30).map((r,i)=><tr key={i}>{[r.employeeId,r.expected,r.paid,r.balance,r.excess].map((x,j)=><td key={j}>{x}</td>)}</tr>)}</tbody></table></div><button type="button" disabled={busy||!review.rows.length} onClick={()=>start("report")}>Exportar revisión XLSX</button></div>}
 </section>;
}
function Calculator({form}){
 const [values,setValues]=useState(()=>sampleFor(form)),[rows,setRows]=useState(()=>form.settlement?exampleSettlement(form):[]),[confirmed,setConfirmed]=useState(false),[result,setResult]=useState(null);
 const counter=useRef(2);
 function change(key,value){setValues(v=>({...v,[key]:value}));setResult(null);setConfirmed(false);}
 function updateRow(id,key,value){setRows(r=>r.map(x=>x.id===id?{...x,[key]:value}:x));setResult(null);setConfirmed(false);}
 function reset(){setValues(sampleFor(form));setRows(form.settlement?exampleSettlement(form):[]);counter.current=2;setConfirmed(false);setResult(null);}
 return <div className="v3-grid"><section className="v3-panel"><h2>Datos de prueba · {form.currency}</h2>{form.notice&&<p className="v3-warning">{form.notice}</p>}
 <form onSubmit={e=>{e.preventDefault();setResult(computePreview(form,form.settlement?rows:values,confirmed));}}>
 {form.settlement?<><p>Importes brutos previamente determinados por concepto y período.</p>{rows.map(r=><fieldset key={r.id}><legend>Registro {r.id}</legend><label>Concepto<select value={r.category} onChange={e=>updateRow(r.id,"category",e.target.value)}>{form.categories.map(c=><option key={c} value={c}>{label(c)}</option>)}</select></label>{["from","to","accrued","paid"].map(k=><label key={k}>{label(k)}<input required type={["from","to"].includes(k)?"date":"text"} inputMode={["from","to"].includes(k)?undefined:"decimal"} value={r[k]} onChange={e=>updateRow(r.id,k,e.target.value)}/></label>)}<button type="button" disabled={rows.length===1} onClick={()=>{setRows(x=>x.filter(y=>y.id!==r.id));setConfirmed(false);setResult(null);}}>Quitar registro</button></fieldset>)}<button type="button" disabled={rows.length>=30} onClick={()=>{const id=String(counter.current++);setRows(x=>[...x,{...exampleSettlement(form)[0],id,accrued:"0"}]);setConfirmed(false);setResult(null);}}>Añadir concepto</button></>:<div className="v3-fields">{form.fields.map(f=><label key={f.key}>{f.label}{f.options?<select value={values[f.key]} onChange={e=>change(f.key,e.target.value)}>{f.options.map(v=><option key={v} value={v}>{label(v)}</option>)}</select>:<input required={!f.optional} type={f.type??"text"} maxLength={32} inputMode={["date","datetime-local"].includes(f.type)?undefined:"decimal"} value={values[f.key]} onChange={e=>change(f.key,e.target.value)}/>}</label>)}</div>}
 <label className="v3-check"><input type="checkbox" checked={confirmed} onChange={e=>{setConfirmed(e.target.checked);setResult(null);}}/>Confirmo que son datos ficticios y bases previamente determinadas.</label>
 <div className="v3-actions"><button disabled={!confirmed} type="submit">Calcular prueba</button><button type="button" onClick={reset}>Restablecer ejemplo</button></div></form></section>
 <section className="v3-panel" aria-live="polite"><h2>Resultado de prueba</h2>{!result?<p>Complete los datos y confirme el alcance para calcular.</p>:result.status==="calculated"?<><PrimaryResult id={form.id} value={result.result} currency={form.currency}/><Result value={result.result}/>{result.multipleGrossValues&&<p>Existen varias soluciones posibles.</p>}</>:<p role="alert">{statusMessage(result.status)}</p>}<p className="v3-warning">No constituye una liquidación legal ni una aprobación de reglas.</p></section></div>;
}
/** @param {{fixedId?: string | null}} props */
export default function V3Preview({fixedId=null}){
 const [id,setId]=useState(fixedId??"MX01"),[ready,setReady]=useState(false),form=PREVIEW_FORMS.find(f=>f.id===id);
 useEffect(()=>{setReady(true);},[]);
 return <div className="v3-workbench" data-preview-ready={ready?"true":"false"}><p className="v3-warning">Entorno interno de desarrollo. Use exclusivamente datos ficticios. Las doce herramientas siguen deshabilitadas en producción.</p>{!fixedId&&<><label htmlFor="v3-tool-select">Herramienta</label><select id="v3-tool-select" value={id} onChange={e=>setId(e.target.value)}>{PREVIEW_FORMS.map(f=><option key={f.id} value={f.id}>{f.id.slice(0,2)} · {f.name}</option>)}</select><h2>{form.name}</h2></>}{form.file?<Payroll key={id}/>:<Calculator key={id} form={form}/>}{id==="MX03"&&fixedId&&<PayrollExtras/>}{id==="CO01"&&fixedId&&<ExtraForm spec={hourlyForm}/>}{id==="CO03"&&fixedId&&<ExtraForm spec={depositForm}/>}{fixedId&&["CO03","CO04","CO06"].includes(id)&&<ExtraForm key={id+"-variable"} spec={variableForm(id)}/>}{fixedId&&["MX01","MX02"].includes(id)&&<ExtraForm key={id+"-tax"} spec={benefitTaxForm(id)}/>}{fixedId&&id==="MX05"&&<ExtraForm spec={dismissalForm}/>}</div>;
}

const benefitTaxForm=id=>({name:id==="MX01"?"Prima vacacional exenta y gravada":"Aguinaldo exento e ISR estimado",run:mxBenefitTax2026Draft,fields:[["date","Fecha de pago","2026-12-15","date"],["grossBenefit","Importe bruto de la prestación",id==="MX01"?"2000":"7500"],["priorExempt","Exención anual ya utilizada (todos los pagadores)","0"],["method","Método de prueba","exemption-only",["exemption-only","monthly-difference","optional-174"]],["ordinaryTaxable","Ingreso mensual ordinario gravable (métodos ISR)","15000"]],defaults:{scope:"confirmed-general-benefit",benefit:id==="MX01"?"vacation-premium":"annual-bonus",taxScope:"confirmed-no-subsidy-adjustment"},notice:"Prestación general y exención anual confirmadas. Métodos de diferencia mensual y opción 174 solo sin subsidio ni ajustes, ingreso ordinario superior al límite; no son retención definitiva."});
const dismissalForm={name:"Indemnización y prima de antigüedad confirmadas",run:mxDismissalComponents2026Draft,fields:[["date","Fecha de separación","2026-12-15","date"],["integratedDaily","Salario diario integrado confirmado","800"],["dailyWage","Salario diario para antigüedad confirmado","700"],["confirmedMinimum","Salario mínimo aplicable confirmado","315.04"],["confirmedServiceYears","Años de servicio computables confirmados","5.5"],["indemnityPaid","Indemnización ya pagada","0"],["seniorityPaid","Prima de antigüedad pagada","0"],["confirmedOtherBalance","Otros saldos brutos ya determinados","1000"]],defaults:{scope:"confirmed-three-months-and-seniority"},notice:"Confirme derecho a tres meses y prima de antigüedad, bases y años computables. No determina causa ni incluye automáticamente veinte días por año, salarios vencidos, intereses o impuestos."};
const depositForm={name:"Consignación anticipada mensual de cesantías",run:coMonthlyDeposit2026Draft,fields:[["date","Mes de referencia","2026-12-15","date"],["scope","Aplicación del mecanismo","confirmed-monthly-fund-deposit",["confirmed-monthly-fund-deposit","unknown"]],["monthlySalary","Salario mensual confirmado","2400000"],["confirmedTransport","Auxilio de transporte aplicable confirmado","200000"],["alreadyDeposited","Importe ya consignado al fondo","0"]],defaults:{},notice:"Mecanismo de consignación al fondo previamente confirmado, 8.33% de la base. No es pago directo, no liquida intereses ni ajuste anual."};
const hourlyForm={name:"Tabla de horas extras y recargos 2026",run:coHourlyTable2026Draft,fields:[["date","Fecha","2026-12-15","date"],["monthlySalary","Salario mensual ordinario","2100000"],["hourlyScope","Jornada confirmada","confirmed-maximum-week",["confirmed-maximum-week","unknown"]],["restPolicy","Política de descanso","gradual",["gradual","early-full"]]],defaults:{},notice:"Valor por hora en jornada máxima ordinaria. Incluye base y recargos; no incluye descanso remunerado independiente."};
const variableForm=id=>({name:id==="CO03"?"Cesantías con salario variable":id==="CO04"?"Prima con salario variable":"Salario variable durante vacaciones",run:coVariableBenefit2026Draft,fields:[["date","Fecha de referencia","2026-12-31","date"],["confirmedSalaryTotal","Total salarial legalmente computable confirmado","14400000"],["confirmedTransportTotal","Total auxilio aplicable confirmado",id==="CO06"?"0":"1200000"],["confirmedReferenceDays","Días computables del período de promedio (convención 360)","180"],["confirmedEligibleDays",id==="CO06"?"Días remunerados de disfrute confirmados":"Días de prestación computables confirmados",id==="CO06"?"15":"180"],["paid","Importe ya pagado o acreditado","0"],...(id==="CO03"?[["priorAdvance","Anticipos o mensualización","none",["none","yes"]],["interestPaid","Intereses pagados","0"]]:[])],defaults:{scope:"confirmed-variable-reference",kind:id==="CO03"?"cesantias":id==="CO04"?"prima":"vacation"},notice:id==="CO06"?"Promedio del año anterior confirmado, excluya extras, descanso remunerado obligatorio y auxilio. Solo salario durante disfrute, no compensación por terminación.":id==="CO03"?"Promedio del último año de servicio o todo el tiempo si menor; confirme días y factores salariales, sin anticipos.":"Promedio del semestre computable confirmado; confirme inclusión salarial y auxilio aplicable."});
const extraForms=[
 {name:"Nómina por períodos de 7, 10 o 15 días",run:mxShortPayroll2026Draft,fields:[["date","Fecha de pago y fin del período","2026-12-15","date"],["period","Período de pago","15",["7","10","15"]],["gross","Bruto del período","7500"],["taxableBase","Base gravable del período","7500"],["confirmedMonthlyTaxable","Base gravable total mensual confirmada","15000"],["subsidyStatus","Elegibilidad de subsidio confirmada","not-eligible",["eligible","not-eligible","unknown"]],["priorAllocatedSubsidy","Subsidio ya asignado en el mes (no solo aplicado)","0"],["confirmedImss","IMSS del período confirmado","200"],["confirmedOtherDeductions","Otras deducciones confirmadas","0"]],defaults:{scope:"confirmed-ordinary-short-period"},notice:"Período dentro del mismo mes; base mensual total confirmada, régimen ordinario, sin excepción de salario mínimo ni ajustes. Cuotas IMSS previamente calculadas."},
 {name:"Conversión de salario diario",run:mxDailyConversionDraft,fields:[["period","Período de cuota fija","monthly",["weekly","fortnight","monthly"]],["periodSalary","Salario fijo del período","15000"]],defaults:{scope:"confirmed-fixed-period"},notice:"Convierte cuota fija por período; no calcula SBC ni salario integrado."},
 {name:"Sueldo neto a bruto (deducciones fijas)",run:mxInverseMonthly2026Draft,fields:[["date","Fecha","2026-12-15","date"],["targetNet","Neto objetivo","13189.19"],["subsidyStatus","Elegibilidad del subsidio","eligible",["eligible","not-eligible","unknown"]],["confirmedImss","IMSS fijo confirmado","407.99"],["confirmedOtherDeductions","Otras deducciones fijas","0"]],defaults:{scope:"confirmed-fixed-deductions-all-taxable",subsidyStatus:"eligible"},notice:"Todo el sueldo es gravable; las deducciones permanecen fijas. No recalcula IMSS. Puede haber cero o varias soluciones."},
 {name:"Estimación de SBC con factor de integración",run:mxFixedSbcEstimateDraft,fields:[["serviceYear","Año de servicio","1"],["dailySalary","Salario diario","500"],["contractualVacationDays","Vacaciones superiores (opcional)",""],["aguinaldoDays","Aguinaldo superior (opcional)",""],["vacationPremiumPct","Prima superior (opcional)",""]],defaults:{scope:"fixed-benefits-only"},notice:"Solo prestaciones fijas de la fórmula V1. Verifique el SBC real antes de usarlo en nómina."}
];
function ExtraForm({spec}){
 const fieldPrefix=useId();
 const [values,setValues]=useState(()=>({...spec.defaults,...Object.fromEntries(spec.fields.map(([key,,v])=>[key,v]))})),[confirmed,setConfirmed]=useState(false),[out,setOut]=useState(null);
 return <section className="v3-panel"><h2>{spec.name}</h2><p>{spec.notice}</p><form onSubmit={e=>{e.preventDefault();setOut(spec.run(values));}}><div className="v3-fields">{spec.fields.map(([key,title,v,type])=><div key={key} className="v5-field"><label htmlFor={fieldPrefix+"-"+key}>{title}</label>{Array.isArray(type)?<select id={fieldPrefix+"-"+key} data-field={key} value={values[key]} onChange={e=>{setValues(x=>({...x,[key]:e.target.value}));setOut(null);setConfirmed(false);}}>{type.map(option=><option key={option} value={option}>{label(option)}</option>)}</select>:<input id={fieldPrefix+"-"+key} data-field={key} type={type??"text"} required={v!==""} maxLength={32} value={values[key]} onChange={e=>{setValues(x=>({...x,[key]:e.target.value}));setOut(null);setConfirmed(false);}}/>}</div>)}</div><label className="v3-check"><input type="checkbox" checked={confirmed} onChange={e=>{setConfirmed(e.target.checked);setOut(null);}}/>Confirmo los supuestos de prueba.</label><button disabled={!confirmed}>Calcular</button></form>{out&&<div aria-live="polite">{out.status==="calculated"?<Result value={out.result}/>:<p role="alert">{statusMessage(out.status)}</p>}</div>}</section>;
}
function PayrollExtras(){return <div className="v3-grid">{extraForms.map(s=><ExtraForm key={s.name} spec={s}/>)}</div>;}
