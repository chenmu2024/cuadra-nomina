import { describe, expect, it } from "vitest";
import { evaluateBatchRow, findUnexpectedHeaders, rowsToRecords } from "./batch";
import { detectCsvDelimiter, escapeCsvFormula, parseCsv, toCsv } from "./csv";

describe("validación por lote", () => {
  it("compara una fila válida", () => {
    const result = evaluateBatchRow({
      empleado_ref: "EMP-001",
      fecha_ingreso: "2025-01-01",
      fecha_calculo: "2026-09-13",
      tipo_salario: "fijo",
      salario_diario: "250.00",
      factor_registrado: "1.0507",
      sbc_registrado: "262.68",
    }, 2, "2026-09-13");
    expect(result.status).toBe("COINCIDE");
  });

  it("aísla un error de fecha en su fila", () => {
    const result = evaluateBatchRow({
      empleado_ref: "EMP-002",
      fecha_ingreso: "no-es-fecha",
      tipo_salario: "fijo",
      salario_diario: "250",
    }, 3, "2026-09-13");
    expect(result.status).toBe("ERROR");
    expect(result.rowNumber).toBe(3);
  });

  it("exige encabezados mínimos", () => {
    expect(() => rowsToRecords([["empleado_ref"], ["EMP-001"]])).toThrow("Faltan columnas");
  });

  it("rechaza fórmulas sin detener otras filas", () => {
    const result = evaluateBatchRow({
      empleado_ref: "EMP-003",
      fecha_ingreso: "2025-01-01",
      tipo_salario: "fijo",
      salario_diario: "__FORMULA_NO_ADMITIDA__",
    }, 4, "2026-09-13");
    expect(result.status).toBe("ERROR");
    expect(result.explanation).toContain("fórmula");
  });

  it("informa y omite columnas adicionales", () => {
    const rows = [["empleado_ref", "fecha_ingreso", "tipo_salario", "salario_diario", "nombre"], ["EMP-004", "2025-01-01", "fijo", "250", "Nombre que no se debe leer"]];
    expect(findUnexpectedHeaders(rows[0])).toEqual(["nombre"]);
    expect(rowsToRecords(rows)[0]).not.toHaveProperty("nombre");
  });
});

describe("CSV seguro", () => {
  it("analiza comas y comillas", () => {
    expect(parseCsv('a,b\r\n"uno, dos","tres"')).toEqual([["a", "b"], ["uno, dos", "tres"]]);
  });

  it("detecta CSV con punto y coma o tabulación", () => {
    const semicolon = "Empleado;Neto;Bruto\n001;1.050,20;1.234,56";
    expect(detectCsvDelimiter(semicolon)).toBe(";");
    expect(parseCsv(semicolon)).toEqual([["Empleado", "Neto", "Bruto"], ["001", "1.050,20", "1.234,56"]]);
    expect(detectCsvDelimiter("Empleado\tNeto\n001\t100")).toBe("\t");
  });

  it("neutraliza fórmulas al exportar", () => {
    expect(escapeCsvFormula("=HYPERLINK(\"x\")")).toMatch(/^'/);
    expect(toCsv([["@SUM(A1:A2)"]])).toBe("'@SUM(A1:A2)");
  });
});
