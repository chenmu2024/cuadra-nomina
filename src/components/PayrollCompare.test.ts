import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { Workbook } from "exceljs";
import { readWorkbook, toSheetData } from "./PayrollCompare";

describe("importación local del comparador", () => {
  it("mantiene los números de fila originales sin comparar filas vacías", async () => {
    const workbook = await readWorkbook(new File(['Título\n\nEmpleado,Neto\n001,100\n\n002,200'], "prueba.csv"));
    const sheet = toSheetData(workbook, 0, 2);
    expect(sheet.headers).toEqual(["Empleado", "Neto"]);
    expect(sheet.rows.map((row) => row.sourceRowNumber)).toEqual([4, 6]);
    expect(sheet.rows).toHaveLength(2);
  });

  it("rechaza una hoja sin datos reales", async () => {
    const workbook = await readWorkbook(new File(['Empleado,Neto\n,\n,'], "vacio.csv"));
    expect(() => toSheetData(workbook, 0, 0)).toThrow("no contiene filas de datos");
  });

  it("lee fórmulas compartidas y texto enriquecido sin ejecutar fórmulas", async () => {
    const source = new Workbook();
    const sheet = source.addWorksheet("Nómina");
    sheet.addRow(["Empleado", "Neto"]);
    sheet.getCell("A2").value = { richText: [{ text: "EMP" }, { text: "001" }] };
    sheet.getCell("B2").value = { formula: "50+50", result: 100 };
    sheet.getCell("A3").value = "EMP002";
    sheet.getCell("B3").value = { sharedFormula: "B2", result: 100 };
    sheet.getCell("A4").value = "EMP003";
    sheet.getCell("B4").value = { formula: "50+50" };
    const workbook = await readWorkbook(new File([await source.xlsx.writeBuffer()], "formulas.xlsx"));
    const data = toSheetData(workbook, 0, 0);
    expect(data.rows[0][0]).toEqual({ displayText: "EMP001", rawValue: "EMP001" });
    expect(data.rows[1][1]).toEqual({ displayText: "100", rawValue: 100 });
    expect(data.rows[2][1]).toEqual({ displayText: "", rawValue: null });
    expect(workbook.formulaCellCount).toBe(3);
  });

  it("bloquea los controles durante operaciones asíncronas y cancela perfiles obsoletos", async () => {
    const source = await readFile(new URL("./PayrollCompare.tsx", import.meta.url), "utf8");
    expect(source).toContain("<fieldset disabled={busy}");
    expect(source).toContain("if (!controller.signal.aborted) setProfiles(data.profiles)");
    expect(source).toContain("return () => controller.abort()");
  });
});
