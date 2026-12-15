import {describe,it,expect} from "vitest";
import {Workbook} from "exceljs";
import {TEMPLATE_HEADERS,createPayrollTemplateDraft} from "./v3-payroll-template.mjs";
import {inspectPayrollXlsx,importPayrollXlsx,importPayrollCsv,importAndReconcilePayroll,IMPORT_LIMITS} from "./v3-payroll-import.mjs";
const values=["0001","2026-12-01","2026-12-15","1000","40","40","10","0","900"];
const enc=s=>new TextEncoder().encode(s);
const csv=(rows,delimiter=",")=>enc(rows.map(r=>r.join(delimiter)).join("\r\n"));
async function book(value=values){
 const w=new Workbook(),s=w.addWorksheet("Nómina");
 s.addRow(TEMPLATE_HEADERS);s.addRow(value);
 return new Uint8Array(await w.xlsx.writeBuffer());
}
function central(b){
 const v=new DataView(b.buffer,b.byteOffset,b.byteLength);
 for(let i=b.length-22;i>=0;i--)if(v.getUint32(i,true)===0x06054b50)return {v,offset:v.getUint32(i+16,true),end:i};
 throw Error("fixture");
}
describe("bounded template XLSX import",()=>{
 it("accepts generated template",async()=>{const b=new Uint8Array(await createPayrollTemplateDraft());expect((await inspectPayrollXlsx(b)).sheets).toBe(2);expect(await importPayrollXlsx(b)).toEqual([])});
 it("reads actual literal workbook and preserves leading zeros",async()=>{const r=await importAndReconcilePayroll(await book(),{format:"xlsx"});expect(r.rows[0].employeeId).toBe("0001");expect(r.review.totals.balance).toBe("10.00")});
 it("rejects formula including cached result",async()=>{const row=[...values];row[3]={formula:"500+500",result:1000};await expect(importPayrollXlsx(await book(row))).rejects.toThrow()});
 it("rejects numeric ID that may lose zeros",async()=>{const row=[...values];row[0]=1;await expect(importPayrollXlsx(await book(row))).rejects.toThrow()});
 it("rejects missing cell",async()=>await expect(importPayrollXlsx(await book(values.slice(0,8)))).rejects.toThrow());
 it("rejects corrupt signature",async()=>await expect(inspectPayrollXlsx(enc("not a zip"))).rejects.toThrow());
 it("rejects oversized input before parsing",async()=>await expect(inspectPayrollXlsx(new Uint8Array(IMPORT_LIMITS.fileBytes+1))).rejects.toThrow());
 it("rejects declared oversized entry",async()=>{const b=await book(),{v,offset}=central(b);v.setUint32(offset+24,IMPORT_LIMITS.entryBytes+1,true);await expect(inspectPayrollXlsx(b)).rejects.toThrow()});
 it("rejects inconsistent local header",async()=>{const b=await book(),{v,offset}=central(b);const local=v.getUint32(offset+42,true);v.setUint32(local,0,true);await expect(inspectPayrollXlsx(b)).rejects.toThrow()});
 it("rejects corrupt central directory",async()=>{const b=await book(),{v,offset}=central(b);v.setUint32(offset,0,true);await expect(inspectPayrollXlsx(b)).rejects.toThrow()});
 it("rejects duplicate central entry name",async()=>{const b=await book(),{v,offset}=central(b);v.setUint32(offset+42,0xffffffff,true);await expect(inspectPayrollXlsx(b)).rejects.toThrow()});
 it("rejects extreme sparse coordinate",async()=>{const w=new Workbook(),s=w.addWorksheet("Nómina");s.addRow(TEMPLATE_HEADERS);s.getCell("AZ25000").value="bad";await expect(importPayrollXlsx(new Uint8Array(await w.xlsx.writeBuffer()))).rejects.toThrow()});
});
describe("strict template CSV import",()=>{
 it("accepts UTF-8 CSV",()=>expect(importPayrollCsv(csv([TEMPLATE_HEADERS,values]))[0].employeeId).toBe("0001"));
 it("supports explicit semicolon",()=>expect(importPayrollCsv(csv([TEMPLATE_HEADERS,values],";"),";")[0].paid).toBe("900"));
 it("supports a UTF-8 BOM",()=>expect(importPayrollCsv(enc("\uFEFF"+TEMPLATE_HEADERS.join(",")+"\n"+values.join(",")))).toHaveLength(1));
 it("preserves literal quotes",()=>{const data=TEMPLATE_HEADERS.join(",")+"\n"+['"0001"',...values.slice(1)].join(",");expect(importPayrollCsv(enc(data))[0].employeeId).toBe("0001")});
 it("rejects unclosed quote",()=>expect(()=>importPayrollCsv(enc(TEMPLATE_HEADERS.join(",")+'\n"0001'))).toThrow());
 it("rejects mid-field quote",()=>expect(()=>importPayrollCsv(enc(TEMPLATE_HEADERS.join(",")+'\n0"001"'))).toThrow());
 it("rejects characters after closing quote",()=>expect(()=>importPayrollCsv(enc(TEMPLATE_HEADERS.join(",")+'\n"0001"x'))).toThrow());
 it("rejects oversized cell",()=>expect(()=>importPayrollCsv(csv([TEMPLATE_HEADERS,["a".repeat(257),...values.slice(1)]]))).toThrow());
 it("rejects extra column",()=>expect(()=>importPayrollCsv(csv([TEMPLATE_HEADERS,[...values,"x"]]))).toThrow());
 it("rejects unsupported delimiter",()=>expect(()=>importPayrollCsv(csv([TEMPLATE_HEADERS,values]),"|")).toThrow());
 it("rejects blank amount without inventing zero",async()=>{const v=[...values];v[4]="";const r=await importAndReconcilePayroll(csv([TEMPLATE_HEADERS,v]),{format:"csv"});expect(r.review.status).toBe("invalid_input");expect(r.review).not.toHaveProperty("totals")});
 it("blocks spreadsheet formula ID",async()=>{const v=[...values];v[0]="=1+1";const r=await importAndReconcilePayroll(csv([TEMPLATE_HEADERS,v]),{format:"csv"});expect(r.review.status).toBe("invalid_input")});
 it("rejects unknown format",async()=>await expect(importAndReconcilePayroll(enc("x"),{format:"xls"})).rejects.toThrow());
});
