import {importAndReconcilePayroll,IMPORT_LIMITS} from "../lib/v3-payroll-import.mjs";
import {createPayrollTemplateDraft,createPayrollReportDraft} from "../lib/v3-payroll-template.mjs";
self.onmessage=async({data})=>{
 try{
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
