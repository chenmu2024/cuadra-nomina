import { describe, expect, it } from "vitest";
import { comparePayrollRows, detectColumn, normalizeEmployeeKey, parsePayrollAmount } from "./payroll-compare";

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
      [["A", "100"], ["B", "200"], ["D", "texto"]], 0, 1,
      [["A", "110"], ["C", "300"], ["D", "400"]], 0, 1,
    );
    expect(result.rows.map((row) => [row.key, row.status])).toEqual([
      ["A", "CAMBIO"],
      ["B", "SOLO_ARCHIVO_A"],
      ["C", "SOLO_ARCHIVO_B"],
      ["D", "IMPORTE_INVALIDO"],
    ]);
  });

  it("detecta encabezados usados en distintos países", () => {
    expect(detectColumn(["Legajo", "Neto a pagar"], "key")).toBe(0);
    expect(detectColumn(["RUT", "Líquido"], "amount")).toBe(1);
  });
});
