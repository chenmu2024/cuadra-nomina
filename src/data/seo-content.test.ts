import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { VACATION_PAGE_COPY } from "./vacation-page-copy";
import { EXAMPLE_ROWS_A, EXAMPLE_ROWS_B, EXAMPLE_OPTIONS, PAYROLL_REVIEW_EXAMPLE, DUPLICATE_EXAMPLE_A, DUPLICATE_EXAMPLE_B } from "./payroll-review-example";
import { comparePayrollRows } from "../lib/payroll-compare";

describe("contenido SEO verificable", () => {
  it("mantiene cinco descripciones propias y títulos legibles", () => {
    expect(Object.keys(VACATION_PAGE_COPY)).toEqual(["es", "co", "ar", "pe", "cl"]);
    expect(new Set(Object.values(VACATION_PAGE_COPY).map((copy) => copy.description)).size).toBe(5);
    for (const copy of Object.values(VACATION_PAGE_COPY)) expect(copy.title.length).toBeLessThanOrEqual(65);
  });
  it("explica los límites y entradas específicos sin verificar derechos", () => {
    expect(VACATION_PAGE_COPY.ar.intro).toContain("31 de diciembre");
    expect(VACATION_PAGE_COPY.pe.intro).toContain("no comprueba la jornada");
    expect(VACATION_PAGE_COPY.cl.intro).toContain("10 años anteriores reconocidos");
    expect(VACATION_PAGE_COPY.es.intro).toContain("no calcula vacaciones proporcionales");
  });
  it.each([["A", EXAMPLE_ROWS_A], ["B", EXAMPLE_ROWS_B]] as const)("el CSV público %s reproduce los datos del ejemplo", (side, rows) => {
    const csv = readFileSync(new URL(`../../public/downloads/ejemplo-comparacion-${side}.csv`, import.meta.url), "utf8");
    const parsed = csv.trim().split(/\r?\n/).slice(1).map((line) => { const [key, amount] = line.split(","); return [key, Number(amount)]; });
    expect(parsed).toEqual(rows);
  });
  it("clasifica cambio, tolerancia y base cero con totales íntegros", () => {
    expect(PAYROLL_REVIEW_EXAMPLE.rows.map((row) => row.status)).toEqual(["CAMBIO", "DENTRO_TOLERANCIA", "CAMBIO"]);
    expect(PAYROLL_REVIEW_EXAMPLE.rows[2].fields[0].percentage).toBeNull();
    expect(PAYROLL_REVIEW_EXAMPLE.rows[2].hasZeroBaseChange).toBe(true);
    expect(PAYROLL_REVIEW_EXAMPLE.controlTotals[0]).toMatchObject({ totalA: 1100, totalB: 1210.01, difference: 110.01 });
  });
  it("el caso duplicado bloquea por defecto y respeta la última fila o suma", () => {
    expect(comparePayrollRows(DUPLICATE_EXAMPLE_A, DUPLICATE_EXAMPLE_B, EXAMPLE_OPTIONS).blocked).toBe(true);
    const last = comparePayrollRows(DUPLICATE_EXAMPLE_A, DUPLICATE_EXAMPLE_B, { ...EXAMPLE_OPTIONS, duplicateHandling: "last" });
    expect(last.rows[0].status).toBe("SIN_CAMBIO");
    expect(last.controlTotals[0].totalA).toBe(50);
    const sum = comparePayrollRows(DUPLICATE_EXAMPLE_A, DUPLICATE_EXAMPLE_B, { ...EXAMPLE_OPTIONS, duplicateHandling: "sum" });
    expect(sum.controlTotals[0]).toMatchObject({ totalA: 150, totalB: 50, difference: -100 });
  });
});
