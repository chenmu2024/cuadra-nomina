import { describe, expect, it } from "vitest";
import { compareDifferenceSeverity, comparisonDimension, comparePayrollRows, controlTotalPartialState, detectColumn, differenceHighlight, findAmbiguousAmountCells, inferPayrollFieldUnit, inspectPayrollRows, matchesPayrollAlias, normalizeEmployeeKey, parsePayrollAmount, parseToleranceInput, PAYROLL_COMPARE_VERSION, payrollHeaderSemantic, scorePayrollHeaderAlias, suggestPayrollFieldMappings, suggestPayrollHeaderRow, suggestPayrollKeyMappings, validatePayrollMappings, type PayrollCell, type PayrollInputRow } from "./payroll-compare";

const singleField = {
  keyMappings: [{ label: "Empleado", keyIndexA: 0, keyIndexB: 0 }],
  fields: [{ label: "Neto", amountIndexA: 1, amountIndexB: 1 }],
};

describe("comparación universal de nómina", () => {
  it("expone una versión estable del motor", () => expect(PAYROLL_COMPARE_VERSION).toBe("PAYROLL-COMPARE-2026-10-1"));
  it("no confunde componentes de clave que contienen el separador visible", () => {
    const options = { keyMappings: [{ label: "Empleado", keyIndexA: 0, keyIndexB: 0 }, { label: "Periodo", keyIndexA: 1, keyIndexB: 1 }], fields: [{ label: "Neto", amountIndexA: 2, amountIndexB: 2 }] };
    const result = comparePayrollRows([["A | B", "C", 100]], [["A", "B | C", 100]], options);
    expect(result.rows).toHaveLength(2);
    expect(result.rows.map((row) => row.status).sort()).toEqual(["SOLO_ARCHIVO_A", "SOLO_ARCHIVO_B"]);
  });

  it("no sobrescribe una clave real con el sufijo de una fila duplicada", () => {
    const rows = [["EMP", 100], ["EMP", 200], ["EMP · 1", 300]];
    const result = comparePayrollRows(rows, rows, { ...singleField, duplicateHandling: "separate" });
    expect(result.rows).toHaveLength(3);
    expect(new Set(result.rows.map((row) => row.key)).size).toBe(3);
    expect(result.controlTotals[0]).toMatchObject({ totalA: 600, totalB: 600, validValuesA: 3, validValuesB: 3 });
    expect(result.rows.every((row) => row.status === "SIN_CAMBIO")).toBe(true);
  });
  it("normaliza referencias sin cambiar su contenido identificador", () => expect(normalizeEmployeeKey("  ab  01 ")).toBe("AB 01"));

  it.each([["1.234,56", 1234.56], ["1,234.56", 1234.56], ["1234,50", 1234.5], ["$ 2 500.00", 2500], ["(300,25)", -300.25]])("interpreta %s como importe", (raw, expected) => expect(parsePayrollAmount(raw)).toBe(expected));

  it("no adivina separadores ambiguos sin formato confirmado", () => {
    expect(parsePayrollAmount("1000.000")).toBeNull();
    expect(parsePayrollAmount("1000.000", "decimal-dot")).toBe(1000);
    expect(parsePayrollAmount("1.234", "decimal-comma")).toBe(1234);
  });

  it("conserva números XLSX en vez de reinterpretarlos como texto", () => {
    const numberCell: PayrollCell = { displayText: "1.000,000", rawValue: 1000 };
    const result = comparePayrollRows([["A", numberCell]], [["A", "1000.000"]], { ...singleField, numericFormatB: "decimal-dot" });
    expect(result.rows[0].fields[0]).toMatchObject({ amountA: 1000, amountB: 1000, status: "SIN_CAMBIO" });
  });

  it("usa el resultado almacenado de una fórmula sin ejecutar la fórmula", () => {
    const cachedFormula: PayrollCell = { displayText: "150", rawValue: 150 };
    const result = comparePayrollRows([["A", cachedFormula]], [["A", "150"]], singleField);
    expect(result.rows[0].fields[0]).toMatchObject({ amountA: 150, amountB: 150, status: "SIN_CAMBIO" });
  });

  it("forma la clave con el texto visible para conservar ceros a la izquierda", () => {
    const formattedIdentifier: PayrollCell = { displayText: "001234", rawValue: 1234 };
    const result = comparePayrollRows([[formattedIdentifier, "100"]], [["001234", "100"]], singleField);
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].status).toBe("SIN_CAMBIO");
  });

  it("clasifica cambios, ausencias e importes inválidos", () => {
    const result = comparePayrollRows([["A", "100"], ["B", "200"], ["D", "texto"]], [["A", "110"], ["C", "300"], ["D", "400"]], singleField);
    expect(result.rows.map((row) => [row.key, row.status])).toEqual([["A", "CAMBIO"], ["B", "SOLO_ARCHIVO_A"], ["C", "SOLO_ARCHIVO_B"], ["D", "IMPORTE_INVALIDO"]]);
  });

  it("empareja claves compuestas por mapping, no por el orden físico de columnas", () => {
    const result = comparePayrollRows(
      [["EMP-1", "2026-09", "1000"]],
      [["2026-09", "emp-1", "1000"]],
      { keyMappings: [{ label: "Empleado", keyIndexA: 0, keyIndexB: 1 }, { label: "Periodo", keyIndexA: 1, keyIndexB: 0 }], fields: [{ label: "Neto", amountIndexA: 2, amountIndexB: 2 }] },
    );
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]).toMatchObject({ key: "EMP-1 | 2026-09", status: "SIN_CAMBIO" });
  });

  it("bloquea y registra una fila con cualquier componente de clave incompleto", () => {
    const options = { keyMappings: [{ label: "Empleado", keyIndexA: 0, keyIndexB: 0 }, { label: "Periodo", keyIndexA: 1, keyIndexB: 1 }], fields: [{ label: "Neto", amountIndexA: 2, amountIndexB: 2 }] };
    const result = comparePayrollRows([["EMP-1", "2026-09", "100"], ["EMP-2", "", "200"]], [["EMP-1", "2026-09", "100"]], options);
    expect(result).toMatchObject({ blocked: true, rows: [], invalidKeyRowsA: [{ rowNumber: 2, components: ["EMP-2", ""] }] });
  });

  it("aplica formatos numéricos independientes a cada archivo", () => {
    const result = comparePayrollRows([["A", "1.234,56"]], [["A", "1,234.56"]], { ...singleField, numericFormatA: "decimal-comma", numericFormatB: "decimal-dot" });
    expect(result.rows[0].fields[0]).toMatchObject({ amountA: 1234.56, amountB: 1234.56, status: "SIN_CAMBIO" });
  });

  it("calcula control totals y calidad de datos antes del detalle", () => {
    const result = comparePayrollRows([["A", "100"], ["", "200"], ["B", "texto"]], [["A", "120"], ["C", "30"]], singleField);
    expect(result.controlTotals[0]).toMatchObject({ totalA: 300, totalB: 150, difference: -150, validValuesA: 2, validValuesB: 2 });
    expect(result.qualityA).toMatchObject({ totalRows: 3, completeKeyRows: 2, invalidAmounts: 1 });
    expect(result.qualityA.invalidKeyRows).toHaveLength(1);
  });

  it("ofrece una vista previa que señala claves incompletas", () => {
    const quality = inspectPayrollRows([["A", "100"], ["", "200"]], singleField.keyMappings, singleField.fields, "A", "auto");
    expect(quality.previews).toEqual([{ rowNumber: 1, key: "A", values: [100] }, { rowNumber: 2, key: null, values: [200] }]);
  });

  it("muestra el campo que explica la mayor diferencia", () => {
    const result = comparePayrollRows([["A", "100", "10"]], [["A", "150", "12"]], { keyMappings: singleField.keyMappings, fields: [{ label: "Neto", amountIndexA: 1, amountIndexB: 1 }, { label: "ISR", amountIndexA: 2, amountIndexB: 2 }] });
    expect(result.rows[0]).toMatchObject({ maxAbsoluteDifference: 50, maxDifferenceField: "Neto" });
  });

  it("bloquea la comparación por defecto cuando encuentra una clave repetida", () => {
    const result = comparePayrollRows([["A", "100"], ["A", "50"]], [["A", "150"]], singleField);
    expect(result).toMatchObject({ blocked: true, rows: [], duplicateKeysA: ["A"] });
  });

  it("solo agrega duplicados si la persona lo eligió explícitamente", () => {
    const result = comparePayrollRows([["A", "100"], ["A", "50"]], [["A", "150"]], { ...singleField, duplicateHandling: "sum" });
    expect(result.rows[0].fields[0]).toMatchObject({ amountA: 150, amountB: 150, status: "SIN_CAMBIO" });
  });

  it("calcula totales efectivos con la misma política de última fila", () => {
    const result = comparePayrollRows([["A", "100"], ["A", "50"]], [["A", "50"]], { ...singleField, duplicateHandling: "last" });
    expect(result.rows[0].status).toBe("SIN_CAMBIO");
    expect(result.controlTotals[0]).toMatchObject({ totalA: 50, totalB: 50, difference: 0, validValuesA: 1, validValuesB: 1 });
  });

  it("respeta el tratamiento de vacío, precisión y tolerancia de cada campo", () => {
    const result = comparePayrollRows(
      [["A", "", "8.1250"]],
      [["A", "0", "8.1300"]],
      { keyMappings: singleField.keyMappings, fields: [{ label: "Bono", amountIndexA: 1, amountIndexB: 1, blankPolicy: "zero", decimals: 2 }, { label: "Horas", amountIndexA: 2, amountIndexB: 2, decimals: 4, unit: "hours", tolerance: { kind: "absolute", value: 0.005 } }] },
    );
    expect(result.rows[0].fields).toMatchObject([{ amountA: 0, amountB: 0, status: "SIN_CAMBIO", decimals: 2 }, { amountA: 8.125, amountB: 8.13, status: "DENTRO_TOLERANCIA", decimals: 4, unit: "hours" }]);
  });

  it("detecta mapeos repetidos antes de comparar", () => {
    expect(validatePayrollMappings(singleField.keyMappings, [{ label: "Neto", amountIndexA: 1, amountIndexB: 1 }, { label: "Neto", amountIndexA: 1, amountIndexB: 1 }])).toContain("único");
    expect(validatePayrollMappings([{ label: "Empleado", keyIndexA: 0, keyIndexB: 0 }, { label: "Empleado", keyIndexA: 1, keyIndexB: 1 }], singleField.fields)).toContain("único");
  });

  it("conserva el número de fila de origen seleccionado", () => {
    const sourceRow = Object.assign(["", "100"], { sourceRowNumber: 6 }) as PayrollInputRow;
    const result = comparePayrollRows([sourceRow], [["A", "100"]], singleField);
    expect(result.invalidKeyRowsA).toEqual([{ rowNumber: 6, components: [""] }]);
  });

  it("compara repetidos por orden solamente cuando se solicita", () => {
    const result = comparePayrollRows([["A", "100"], ["A", "50"]], [["A", "100"], ["A", "60"]], { ...singleField, duplicateHandling: "separate" });
    expect(result.rows.map((row) => [row.key, row.status])).toEqual([["A · 1", "SIN_CAMBIO"], ["A · 2", "CAMBIO"]]);
  });

  it("conserva filas reales de origen en el resultado y al agrupar duplicados", () => {
    const a1 = Object.assign(["A", "100"], { sourceRowNumber: 6 }) as PayrollInputRow;
    const a2 = Object.assign(["A", "50"], { sourceRowNumber: 7 }) as PayrollInputRow;
    const b = Object.assign(["A", "150"], { sourceRowNumber: 9 }) as PayrollInputRow;
    const result = comparePayrollRows([a1, a2], [b], { ...singleField, duplicateHandling: "sum" });
    expect(result.rows[0]).toMatchObject({ sourceRowsA: [6, 7], sourceRowsB: [9] });
  });

  it("clasifica diferencias dentro de una tolerancia absoluta o porcentual", () => {
    const absolute = comparePayrollRows([["A", "100"]], [["A", "100.01"]], { ...singleField, tolerance: { kind: "absolute", value: 0.01 } });
    const percent = comparePayrollRows([["A", "100"]], [["A", "101"]], { ...singleField, tolerance: { kind: "percent", value: 1 } });
    expect(absolute.rows[0].status).toBe("DENTRO_TOLERANCIA");
    expect(percent.rows[0].status).toBe("DENTRO_TOLERANCIA");
  });

  it("prioriza un cambio desde cero sin inventar un porcentaje", () => {
    const result = comparePayrollRows([["Desde cero", "0"], ["Cambio menor", "100"]], [["Desde cero", "10000"], ["Cambio menor", "102"]], singleField);
    expect(result.rows.find((row) => row.key === "DESDE CERO")?.fields[0]).toMatchObject({ percentage: null, zeroBaseChange: true });
    expect(result.rows.find((row) => row.key === "CAMBIO MENOR")?.fields[0]).toMatchObject({ percentage: 2, zeroBaseChange: false });
    expect([...result.rows].sort(compareDifferenceSeverity).map((row) => row.key)).toEqual(["DESDE CERO", "CAMBIO MENOR"]);
  });

  it("mantiene el campo que explica la severidad en unidades mixtas", () => {
    const result = comparePayrollRows([["A", "50000", "8"]], [["A", "51000", "12"]], { keyMappings: singleField.keyMappings, fields: [{ label: "Bruto", amountIndexA: 1, amountIndexB: 1, unit: "amount" }, { label: "Horas", amountIndexA: 2, amountIndexB: 2, unit: "hours" }] });
    expect(result.rows[0]).toMatchObject({ maxDifferenceField: "Bruto", severityField: "Horas", severityReason: "PERCENTAGE", severityValue: 50 });
    expect(differenceHighlight(result.rows[0], true)).toMatchObject({ field: "Horas", reason: "PERCENTAGE", value: 50 });
    expect(differenceHighlight(result.rows[0], false)).toMatchObject({ field: "Bruto", reason: "ABSOLUTE", value: 1000 });
  });

  it("atribuye el cambio desde cero al campo correcto", () => {
    const result = comparePayrollRows([["A", "1000", "0"]], [["A", "2000", "8"]], { keyMappings: singleField.keyMappings, fields: [{ label: "Bruto", amountIndexA: 1, amountIndexB: 1, unit: "amount" }, { label: "Horas", amountIndexA: 2, amountIndexB: 2, unit: "hours" }] });
    expect(result.rows[0]).toMatchObject({ severityField: "Horas", severityReason: "ZERO_BASE" });
  });

  it("señala importes ambiguos para que se confirme el formato", () => expect(findAmbiguousAmountCells([["A", "1000.000"]], [1])).toBe(true));

  it("detecta encabezados usados en distintos países y no inventa una columna", () => {
    expect(detectColumn(["Legajo", "Neto a pagar"], "key")).toBe(0);
    expect(detectColumn(["RUT", "Líquido"], "amount")).toBe(1);
    expect(detectColumn(["Primera", "Segunda"], "amount")).toBe(-1);
  });

  it("trata los alias cortos como tokens completos, no como substring", () => {
    expect(detectColumn(["ID", "Importe"], "key")).toBe(0);
    expect(detectColumn(["ID empleado", "Importe"], "key")).toBe(0);
    expect(detectColumn(["Empleado ID", "Importe"], "key")).toBe(0);
    expect(detectColumn(["RFC", "Importe"], "key")).toBe(0);
    expect(detectColumn(["Unidad", "Cantidad", "Liquidación"], "key")).toBe(-1);
    expect(matchesPayrollAlias("Unidad", "id")).toBe(false);
  });

  it("solo detecta una columna automática cuando la señal de encabezado es única y fuerte", () => {
    expect(detectColumn(["Código departamento", "Código empleado", "Neto"], "key")).toBe(1);
    expect(detectColumn(["Código departamento", "Documento"], "key")).toBe(-1);
    expect(detectColumn(["Total empleados", "Total neto"], "amount")).toBe(1);
    expect(detectColumn(["ID empleado", "Código empleado"], "key")).toBe(-1);
    expect(scorePayrollHeaderAlias("Código departamento", "key")).toBe(40);
  });

  it("considera la moneda como parte de la dimensión comparable", () => {
    expect(comparisonDimension({ unit: "amount", currency: "MXN" })).toBe("amount:MXN");
    expect(comparisonDimension({ unit: "amount", currency: "USD" })).toBe("amount:USD");
    expect(comparisonDimension({ unit: "hours" })).toBe("hours");
  });

  it("sugiere una fila de encabezados sin activarla automáticamente", () => {
    expect(suggestPayrollHeaderRow([["Nómina septiembre"], [], ["Código", "Neto", "Horas"], ["001", "100", "8"]])).toBe(2);
    expect(suggestPayrollHeaderRow([["Código", "Neto"], ["001", "100"]])).toBe(0);
    expect(suggestPayrollHeaderRow([["Código", "Neto"], ["Empleado", "Salario"]])).toBeNull();
  });

  it("no eleva una fila por coincidencias substring inseguras", () => {
    expect(suggestPayrollHeaderRow([["Unidad", "Cantidad"], ["Empleado ID", "Neto"], ["001", "100"]])).toBe(1);
  });

  it("solo empareja claves con el mismo significado seguro", () => {
    expect(suggestPayrollKeyMappings(["RFC"], ["RFC"])).toEqual([{ label: "RFC", keyIndexA: 0, keyIndexB: 0 }]);
    expect(suggestPayrollKeyMappings(["RFC"], ["CURP"])).toEqual([]);
    expect(payrollHeaderSemantic("Empleado ID", "key")).toBe("employee_id");
  });

  it("empareja conceptos equivalentes sin cruzar campos distintos", () => {
    expect(suggestPayrollFieldMappings(["Neto"], ["Líquido"])[0]).toMatchObject({ amountIndexA: 0, amountIndexB: 0, unit: "amount", currency: "unspecified" });
    expect(suggestPayrollFieldMappings(["Neto"], ["Bruto"])).toEqual([]);
    expect(suggestPayrollFieldMappings(["Salario bruto"], ["Sueldo bruto"])).toHaveLength(1);
    expect(suggestPayrollFieldMappings(["Horas"], ["Horas trabajadas"])[0]).toMatchObject({ unit: "hours" });
  });

  it("infiere la unidad sin convertir importes ni mezclar dimensiones", () => {
    expect(inferPayrollFieldUnit("Horas trabajadas")).toBe("hours");
    expect(inferPayrollFieldUnit("Factor de integración")).toBe("factor");
    expect(inferPayrollFieldUnit("Cantidad")).toBe("quantity");
    expect(inferPayrollFieldUnit("Neto")).toBe("amount");
    expect(inferPayrollFieldUnit("Horas", "Neto")).toBeNull();
  });

  it("no convierte una tolerancia vacía en cero", () => {
    expect(parseToleranceInput("exact", "")).toEqual({ kind: "exact" });
    expect(parseToleranceInput("absolute", "")).toBeNull();
    expect(parseToleranceInput("percent", "")).toBeNull();
    expect(parseToleranceInput("absolute", "0")).toEqual({ kind: "absolute", value: 0 });
    expect(parseToleranceInput("percent", "0.5")).toEqual({ kind: "percent", value: 0.5 });
  });

  it("marca como parcial solo el lado que contiene un valor por revisar", () => {
    const valid = comparePayrollRows([["A", "100"]], [["A", "100"]], singleField);
    expect(controlTotalPartialState(valid, 0)).toEqual({ isPartialA: false, isPartialB: false });
    const partialA = comparePayrollRows([["A", ""]], [["A", "100"]], singleField);
    expect(controlTotalPartialState(partialA, 0)).toEqual({ isPartialA: true, isPartialB: false });
    const partialB = comparePayrollRows([["A", "100"]], [["A", ""]], singleField);
    expect(controlTotalPartialState(partialB, 0)).toEqual({ isPartialA: false, isPartialB: true });
    const onlyB = comparePayrollRows([], [["B", "100"]], singleField);
    expect(controlTotalPartialState(onlyB, 0)).toEqual({ isPartialA: false, isPartialB: false });
  });
});
