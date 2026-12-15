import {describe,it,expect} from "vitest";
import {Workbook} from "exceljs";
import {inspectPayrollXlsx,importPayrollXlsx,IMPORT_LIMITS} from "./v3-payroll-import.mjs";
import {createPayrollTemplateDraft,TEMPLATE_HEADERS} from "./v3-payroll-template.mjs";
import {checkPayrollXml} from "./v5-payroll-xml.mjs";
const ns='xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
const encode=x=>new TextEncoder().encode(x);
const check=(x,name="xl/worksheets/sheet1.xml")=>checkPayrollXml(name,encode(x),IMPORT_LIMITS);
const ws=body=>'<worksheet '+ns+'>'+body+'</worksheet>';
describe("structural OOXML preflight",()=>{
 it("accepts the generated workbook",async()=>expect(await importPayrollXlsx(new Uint8Array(await createPayrollTemplateDraft()))).toEqual([]));
 it("accepts bounded literal worksheet",()=>expect(()=>check(ws('<dimension ref="A1:I2"/><cols><col min="1" max="9"/></cols><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>0001</t></is></c></row></sheetData>'))).not.toThrow());
 it.each([
 ['large merge','<mergeCells><mergeCell ref="A1:XFD1048576"/></mergeCells>'],
 ['far column','<cols><col min="1" max="16384"/></cols>'],
 ['escaped row coordinate','<sheetData><row r="&#50;0002"/></sheetData>'],
 ['missing row coordinate','<sheetData><row/></sheetData>'],
 ['missing cell coordinate','<sheetData><row r="1"><c/></row></sheetData>'],
 ['cell outside template','<sheetData><row r="1"><c r="J1"/></row></sheetData>'],
 ['inconsistent row','<sheetData><row r="1"><c r="A2"/></row></sheetData>'],
 ['duplicate cell','<sheetData><row r="1"><c r="A1"/><c r="A1"/></row></sheetData>'],
 ['duplicate row','<sheetData><row r="1"/><row r="1"/></sheetData>'],
 ['formula','<sheetData><row r="1"><c r="A1"><f>1+1</f><v>2</v></c></row></sheetData>'],
 ['hidden formula','<conditionalFormatting/>'],
 ['link','<hyperlinks><hyperlink ref="A1"/></hyperlinks>'],
 ['extreme dimension','<dimension ref="A1:XFD1048576"/>'],
 ['large style index','<sheetData><row r="1"><c r="A1" s="99999"/></row></sheetData>'],
 ['oversized inline value','<sheetData><row r="1"><c r="A1"><is><t>'+ "x".repeat(257)+'</t></is></c></row></sheetData>'],
 ['malformed XML','<sheetData><row r="1"></sheetData>'],
 ])("rejects %s",(_,body)=>expect(()=>check(ws(body))).toThrow());
 it("rejects a DTD",()=>expect(()=>check('<!DOCTYPE worksheet [<!ENTITY x "a">]>'+ws(""))).toThrow());
 it("rejects excessive nesting",()=>expect(()=>check(ws("<x>".repeat(65)+"</x>".repeat(65)))).toThrow());
 it("rejects hidden workbook sheets",()=>expect(()=>check('<workbook '+ns+'><sheets><sheet name="Nómina" state="hidden"/></sheets></workbook>',"xl/workbook.xml")).toThrow());
 it("rejects an external relationship even with XML character references",()=>expect(()=>check('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship TargetMode="Ext&#101;rnal" Target="https://example.com"/></Relationships>',"xl/_rels/workbook.xml.rels")).toThrow());
 it("rejects relationship traversal",()=>expect(()=>check('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="../evil.xml"/></Relationships>',"xl/_rels/workbook.xml.rels")).toThrow());
 it("rejects a real workbook merge before ExcelJS load",async()=>{const w=new Workbook(),s=w.addWorksheet("Nómina");s.addRow(TEMPLATE_HEADERS);s.mergeCells("A2:B2");await expect(inspectPayrollXlsx(new Uint8Array(await w.xlsx.writeBuffer()))).rejects.toThrow()});
 it("rejects a real formula in a secondary worksheet",async()=>{const w=new Workbook(),s=w.addWorksheet("Nómina");s.addRow(TEMPLATE_HEADERS);w.addWorksheet("Otra").getCell("A1").value={formula:"1+1",result:2};await expect(inspectPayrollXlsx(new Uint8Array(await w.xlsx.writeBuffer()))).rejects.toThrow()});
});
