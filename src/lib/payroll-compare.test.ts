import { describe, expect, it } from "vitest";
import { comparePayrollRows, detectColumn, normalizeEmployeeKey, parsePayrollAmount } from "./payroll-compare";

const singleField = {
  keyIndicesA: [0],
  keyIndicesB: [0],
  fields: [{ label: "Neto", amountIndexA: 1, amountIndexB: 1 }],
};

describe("comparación universal de nómina", () => {
  it("normaliza referencias sin cambiar su contenido identificador", () => {
    expect(normalizeEmployeeKey("  ab  01 ")).toBe("AB 01");
  });

  it.each([
    ["1.234,56", 1234.56],
    ["1,234.56", 1234.56],
    ["1234,50", 1234.5],
    ["$ 2 500.00", 2500],
    ["(300,25)", -300.25],
  ])("interpreta %s como importe", (raw, expected) => {
    expect(parsePayrollAmount(raw)).toBe(expected);
  });

  it("clasifica cambios, ausencias e importes inválidos", () => {
    const result = comparePayrollRows(
      [["A", "100"], ["B", "200"], ["D", "texto"]],
      [["A", "110"], ["C", "300"], ["D", "400"]],
      singleField,
    );
    expect(result.rows.map((row) => [row.key, row.status])).toEqual([
      ["A", "CAMBIO"],
      ["B", "SOLO_ARCHIVO_A"],
      ["C", "SOLO_ARCHIVO_B"],
      ["D", "IMPORTE_INVALIDO"],
    ]);
  });

  it("compara varios importes usando una clave compuesta", () => {
    const result = comparePayrollRows(
      [["EMP-1", "2026-09", "1000", "100"]],
      [["emp-1", "2026-09", "1100", "100"]],
      {
        keyIndicesA: [0, 1],
        keyIndicesB: [0, 1],
        fields: [
          { label: "Bruto", amountIndexA: 2, amountIndexB: 2 },
          { label: "Bono", amountIndexA: 3, amountIndexB: 3 },
        ],
      },
    );
    expect(result.rows[0]).toMatchObject({ key: "EMP-1 | 2026-09", status: "CAMBIO", maxAbsoluteDifference: 100 });
    expect(result.rows[0].fields.map((field) => [field.label, field.status, field.difference])).toEqual([
      ["Bruto", "CAMBIO", 100],
      ["Bono", "SIN_CAMBIO", 0],
    ]);
  });

  it("bloquea la comparación por defecto cuando encuentra una clave repetida", () => {
    const result = comparePayrollRows(
      [["A", "100"], ["A", "50"]],
      [["A", "150"]],
      singleField,
    );
    expect(result).toMatchObject({ blocked: true, rows: [], duplicateKeysA: ["A"] });
  });

  it("solo agrega duplicados si la persona lo eligió explícitamente", () => {
    const result = comparePayrollRows(
      [["A", "100"], ["A", "50"]],
      [["A", "150"]],
      { ...singleField, duplicateHandling: "sum" },
    );
    expect(result.rows[0]).toMatchObject({ status: "SIN_CAMBIO" });
    expect(result.rows[0].fields[0]).toMatchObject({ amountA: 150, amountB: 150 });
  });

  it("permite usar la última fila solo con una elección explícita", () => {
    const result = comparePayrollRows(
      [["A", "100"], ["A", "50"]],
      [["A", "50"]],
      { ...singleField, duplicateHandling: "last" },
    );
    expect(result.rows[0].fields[0]).toMatchObject({ amountA: 50, amountB: 50, status: "SIN_CAMBIO" });
  });

  it("compara repetidos por orden solamente cuando se solicita", () => {
    const result = comparePayrollRows(
      [["A", "100"], ["A", "50"]],
      [["A", "100"], ["A", "60"]],
      { ...singleField, duplicateHandling: "separate" },
    );
    expect(result.rows.map((row) => [row.key, row.status])).toEqual([["A · 1", "SIN_CAMBIO"], ["A · 2", "CAMBIO"]]);
  });

  it("alinea la primera fila cuando el repetido existe en un solo archivo", () => {
    const result = comparePayrollRows(
      [["A", "100"], ["A", "50"]],
      [["A", "100"]],
      { ...singleField, duplicateHandling: "separate" },
    );
    expect(result.rows.map((row) => [row.key, row.status])).toEqual([["A · 1", "SIN_CAMBIO"], ["A · 2", "SOLO_ARCHIVO_A"]]);
  });

  it("clasifica diferencias dentro de una tolerancia absoluta o porcentual", () => {
    const absolute = comparePayrollRows([["A", "100"]], [["A", "100.01"]], { ...singleField, tolerance: { kind: "absolute", value: 0.01 } });
    const percent = comparePayrollRows([["A", "100"]], [["A", "101"]], { ...singleField, tolerance: { kind: "percent", value: 1 } });
    expect(absolute.rows[0].status).toBe("DENTRO_TOLERANCIA");
    expect(percent.rows[0].status).toBe("DENTRO_TOLERANCIA");
  });

  it("no aplica tolerancia porcentual a una base cero", () => {
    const result = comparePayrollRows([["A", "0"]], [["A", "0.01"]], { ...singleField, tolerance: { kind: "percent", value: 100 } });
    expect(result.rows[0].status).toBe("CAMBIO");
  });

  it("detecta encabezados usados en distintos países y no inventa una columna", () => {
    expect(detectColumn(["Legajo", "Neto a pagar"], "key")).toBe(0);
    expect(detectColumn(["RUT", "Líquido"], "amount")).toBe(1);
    expect(detectColumn(["Primera", "Segunda"], "amount")).toBe(-1);
  });
});
