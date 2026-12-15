import React,{useState,useRef,useEffect} from "react";
import Result from "./V3Result.jsx";
export function Payroll({reviewed=false}){
 const [file,setFile]=useState(null),[delimiter,setDelimiter]=useState(","),[busy,setBusy]=useState(false),[error,setError]=useState(""),[data,setData]=useState(null);
 const worker=useRef(null),timer=useRef(null),picker=useRef(null);
 const [referenceDate,setReferenceDate]=useState("2026-12-15"),[confirmed,setConfirmed]=useState(false);
 function stop(){worker.current?.terminate();worker.current=null;clearTimeout(timer.current);}
 useEffect(()=>()=>stop(),[]);
 function cancel(){stop();setBusy(false);setError("");setData(null);setFile(null);setConfirmed(false);if(picker.current)picker.current.value="";}
 function start(action){
  if(reviewed&&!confirmed){setError("Confirme el alcance y la fecha.");return;}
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
   w.postMessage({action,file,format,delimiter,rows:action==="report"?data?.rows:undefined,reviewed,referenceDate,confirmed});
  }catch{stop();setBusy(false);setError("El navegador no pudo iniciar el procesamiento local.");}
 }
 const review=data?.review;
 return <section className="v3-panel"><h2>Archivo de nómina</h2><p className="v6-file-intro">Descargue la plantilla y revise sus importes localmente. No calcula cotizaciones legales.</p><details className="v6-file-rules"><summary>Formato admitido y privacidad</summary><p>{reviewed?"Use identificadores internos, sin datos personales innecesarios.":"Utilice datos ficticios."} Conserve el formato de texto. Se rechazan fórmulas, celdas combinadas, hojas ocultas, vínculos externos y estructuras ajenas a esta plantilla.</p></details>
 {reviewed&&<><label>Fecha de revisión<input type="date" value={referenceDate} disabled={busy} onChange={e=>{setReferenceDate(e.target.value);setConfirmed(false);setData(null);setError("");}}/></label><label className="v3-check"><input type="checkbox" checked={confirmed} disabled={busy} onChange={e=>{setConfirmed(e.target.checked);setData(null);setError("");}}/>Confirmo el alcance de revisión.</label></>}
 <div className="v3-actions"><button type="button" disabled={busy||reviewed&&!confirmed} onClick={()=>start("template")}>Descargar plantilla XLSX</button><button type="button" onClick={cancel}>Limpiar / cancelar</button></div>
 <label>Archivo XLSX o CSV<input ref={picker} type="file" accept=".xlsx,.csv" disabled={busy} onChange={e=>{setFile(e.target.files?.[0]??null);setData(null);setError("");}}/></label>
 <label>Separador CSV<select value={delimiter} disabled={busy} onChange={e=>{setDelimiter(e.target.value);setData(null);}}><option value=",">Coma</option><option value=";">Punto y coma</option><option value={"\t"}>Tabulador</option></select></label>
 <button type="button" disabled={!file||busy||reviewed&&!confirmed} onClick={()=>start("import")}>Importar y revisar</button>
 {busy&&<p role="status">Procesando en el dispositivo…</p>}{error&&<p role="alert">{error}</p>}
 {review?.status==="invalid_input"&&<div role="alert"><h3>Corrija los registros</h3><ul>{review.errors.slice(0,30).map((e,i)=><li key={i}>Fila {e.row}: {e.message}</li>)}</ul><p>{review.errors.length} incidencias.</p></div>}
 {review?.status==="calculated"&&<div aria-live="polite"><h3>Resumen de revisión · COP</h3><Result value={review.totals}/><p>{review.rows.length} registros; vista de los primeros 30.</p><div className="v3-table"><table><thead><tr>{["ID","Neto esperado","Pago","Saldo","Excedente"].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{review.rows.slice(0,30).map((r,i)=><tr key={i}>{[r.employeeId,r.expected,r.paid,r.balance,r.excess].map((x,j)=><td key={j}>{x}</td>)}</tr>)}</tbody></table></div><button type="button" disabled={busy||!review.rows.length} onClick={()=>start("report")}>Exportar revisión XLSX</button></div>}
 </section>;
}

export default function V3Payroll({reviewed=false,publicPage=false}) {
 const [ready,setReady]=useState(false);
 useEffect(()=>{setReady(true);},[]);
 return <div className="v3-workbench" data-preview-ready={ready?"true":"false"} data-reviewed-mode={reviewed?"true":"false"}><p className="v6-environment" role="note">{publicPage?"Referencia 2026. Valores iniciales de ejemplo. Confirme sus datos; los períodos sin reglas revisadas se bloquean.":reviewed?"Ensayo de publicación: solo reglas registradas; use datos ficticios.":"Vista interna, no publicada. Use exclusivamente datos ficticios."}</p><Payroll reviewed={reviewed}/></div>;
}
