import { describe, expect, it } from "vitest";
import { Workbook } from "exceljs";
import { preflightXlsx, XLSX_IMPORT_LIMITS } from "./xlsx-preflight";
import { readWorkbook, toSheetData } from "../components/PayrollCompare";
async function fixture() {
  const w = new Workbook();
  const a = w.addWorksheet("Nómina");
  a.addRow(["Empleado", "Neto"]);
  a.addRow(["0001", 100]);
  a.getCell("B3").value = { formula: "50+50", result: 100 };
  a.getCell("A3").value = "0002";
  w.addWorksheet("Notas").addRow(["Referencia"]);
  const raw = await w.xlsx.writeBuffer();
  return new Uint8Array(raw).slice().buffer;
}
describe("generic XLSX local safety preflight", () => {
  it("preserves normal multi-sheet workbook and cached formula", async () => {
    const b = await fixture();
    await expect(preflightXlsx(b, XLSX_IMPORT_LIMITS.compare)).resolves.toBeUndefined();
    await expect(preflightXlsx(b, XLSX_IMPORT_LIMITS.validator)).resolves.toBeUndefined();
    const book = await readWorkbook(new File([b], "normal.xlsx"));
    expect(book.sheets).toHaveLength(2);
    expect(book.formulaCellCount).toBe(1);
    expect(toSheetData(book,0,0).rows[0][0]).toEqual({displayText:"0001",rawValue:"0001"});
  });
  it("rejects a truncated or non-ZIP workbook", async () => {
    const b = await fixture();
    await expect(preflightXlsx(b.slice(0, b.byteLength-5), XLSX_IMPORT_LIMITS.compare)).rejects.toThrow();
    await expect(preflightXlsx(new TextEncoder().encode("not xlsx").buffer, XLSX_IMPORT_LIMITS.compare)).rejects.toThrow();
  });
  it("rejects excessive declared expansion and entry counts", async () => {
    const b = await fixture();
    await expect(preflightXlsx(b, {...XLSX_IMPORT_LIMITS.compare, expanded: 64})).rejects.toThrow("descompresión segura");
    await expect(preflightXlsx(b, {...XLSX_IMPORT_LIMITS.compare, entries: 1})).rejects.toThrow("descompresión segura");
  });
  it("rejects dishonest decompression lengths before ExcelJS", async () => {
    const b = await fixture();
    const v = new DataView(b);
    const e = b.byteLength-22;
    expect(v.getUint32(e,true)).toBe(0x06054b50);
    let p = v.getUint32(e+16,true);
    const end = e;
    let patched = false;
    while(p<end){
      const method=v.getUint16(p+10,true),flags=v.getUint16(p+8,true);
      if(method===8&&!(flags&8)&&v.getUint32(p+24,true)>10){
        const local=v.getUint32(p+42,true);
        v.setUint32(p+24,1,true);
        v.setUint32(local+22,1,true);
        patched=true;break;
      }
      p+=46+v.getUint16(p+28,true)+v.getUint16(p+30,true)+v.getUint16(p+32,true);
    }
    expect(patched).toBe(true);
    await expect(preflightXlsx(b,XLSX_IMPORT_LIMITS.compare)).rejects.toThrow("descompresión segura");
    await expect(readWorkbook(new File([b],"invalid.xlsx"))).rejects.toThrow();
  });
  it("keeps CSV imports independent of ZIP preflight", async () => {
    const book=await readWorkbook(new File(["Empleado,Neto\n0001,100"],"normal.csv"));
    expect(toSheetData(book,0,0).rows).toHaveLength(1);
  });
});
