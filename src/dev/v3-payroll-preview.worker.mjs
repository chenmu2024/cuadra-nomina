import {executeApprovedPayrollFile} from "../lib/v5-approved-runtime.mjs";
import {importAndReconcilePayroll,IMPORT_LIMITS} from "../lib/v3-payroll-import.mjs";
import {createPayrollTemplateDraft,createPayrollReportDraft} from "../lib/v3-payroll-template.mjs";
self.onmessage=async({data})=>{
 try{
  if(data.reviewed===true){
   const operation=({template:"CO05-template",import:"CO05-reconciliation",report:"CO05-report"})[data.action];
   const input=data.action==="import"?{buffer:data.file instanceof File&&data.file.size<=IMPORT_LIMITS.fileBytes?await data.file.arrayBuffer():null,format:data.format,delimiter:data.delimiter}:{rows:data.rows};
   const r=await executeApprovedPayrollFile({operation,toolId:"CO05",country:"co",date:data.referenceDate,confirmed:data.confirmed,input});
   if(r.status==="invalid_input"&&Array.isArray(r.errors)){self.postMessage({kind:"import",review:r});return;}
   if(r.status!=="calculated")throw Error("No hay una operación revisada disponible para estos datos y fecha.");
   if(data.action==="import")self.postMessage({kind:"import",...r.result});
   else self.postMessage({kind:"download",filename:data.action==="template"?"plantilla-nomina.xlsx":"revision-nomina.xlsx",bytes:r.result.bytes});
   return;
  }
  if(data.action==="import"){
   if(!(data.file instanceof File)||data.file.size>IMPORT_LIMITS.fileBytes)throw Error("Archivo no válido o superior a 10 MiB.");
   const result=await importAndReconcilePayroll(await data.file.arrayBuffer(),{format:data.format,delimiter:data.delimiter});
   self.postMessage({kind:"import",...result});
  }else if(data.action==="template"||data.action==="report"){
   const bytes=data.action==="template"?await createPayrollTemplateDraft():await createPayrollReportDraft(data.rows);
   self.postMessage({kind:"download",filename:data.action==="template"?"plantilla-nomina.xlsx":"revision-nomina.xlsx",bytes});
  }else throw Error("Operación desconocida.");
 }catch(error){self.postMessage({kind:"error",message:error instanceof Error?error.message:"No se pudo procesar el archivo."});}
};
