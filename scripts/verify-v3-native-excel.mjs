// Direct Node ESM check: Vitest's module interop does not prove native Node imports.
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import {createPayrollTemplateDraft,createPayrollReportDraft} from "../src/lib/v3-payroll-template.mjs";
import {importPayrollXlsx} from "../src/lib/v3-payroll-import.mjs";
const template=await createPayrollTemplateDraft();
const book=new ExcelJS.Workbook();
await book.xlsx.load(template);
assert.equal(book.getWorksheet("Nómina").getCell("A1").value,"ID empleado");
const rows=await importPayrollXlsx(new Uint8Array(template));
assert.deepEqual(rows,[]);
const sample={employeeId:"0001",from:"2026-12-01",to:"2026-12-15",gross:"1000",health:"40",pension:"40",withholding:"10",other:"0",paid:"900"};
const report=new ExcelJS.Workbook();
await report.xlsx.load(await createPayrollReportDraft([sample]));
assert.equal(report.getWorksheet("Revisión").getCell("F2").value,"910.00");
console.log("Native Node ExcelJS template/import/report checks passed.");

import {verifyEngineSnapshot} from "./verify-v5-engine-snapshot.mjs";
assert.deepEqual(await verifyEngineSnapshot(process.cwd()),[]);
console.log("Candidate engine snapshot checked; not an approval.");
