import { describe, expect, it } from "vitest";
import { canManageComparisonProfile, escapeSqlLike, normalizeAccountRun, PRODUCT_DATA_DELETE_TABLES, rateLimitRetryAfterSeconds, readComparisonConfiguration, readComparisonSummary, readFactorServiceYear, readJson, readQueryInteger, readRunFilters } from "./api";

function requestWithBody(body: string): Request {
  return new Request("https://cuadranomina.com/api/v1/runs", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });
}

describe("límite real del cuerpo JSON", () => {
  const overhead = new TextEncoder().encode(JSON.stringify({ value: "" })).length;

  it("acepta exactamente 32 KB sin Content-Length", async () => {
    const value = "a".repeat(32_768 - overhead);
    const request = requestWithBody(JSON.stringify({ value }));
    expect(request.headers.has("content-length")).toBe(false);
    await expect(readJson(request)).resolves.toEqual({ value });
  });

  it("rechaza un byte adicional aunque no haya Content-Length", async () => {
    const value = "a".repeat(32_769 - overhead);
    const request = requestWithBody(JSON.stringify({ value }));
    expect(request.headers.has("content-length")).toBe(false);
    await expect(readJson(request)).rejects.toMatchObject({ status: 413 });
  });

  it("cuenta bytes UTF-8, no caracteres", async () => {
    const request = requestWithBody(JSON.stringify({ value: "é".repeat(16_384) }));
    await expect(readJson(request)).rejects.toMatchObject({ status: 413 });
  });

  it("rechaza JSON mal formado", async () => {
    await expect(readJson(requestWithBody("{"))).rejects.toMatchObject({ status: 400 });
  });
});

describe("cabecera Retry-After", () => {
  it("calcula los segundos restantes sin filtrar el estado interno", () => {
    expect(rateLimitRetryAfterSeconds("2026-09-22T00:00:00.000Z", 60_000, new Date("2026-09-22T00:00:30.100Z"))).toBe(30);
    expect(rateLimitRetryAfterSeconds(undefined, 60_000, new Date("2026-09-22T00:00:30.100Z"))).toBe(60);
  });
});

describe("paginación de la cuenta", () => {
  it("usa el tamaño predeterminado cuando no se indica una página", () => {
    expect(readQueryInteger(null, "La página", 1, 1_000, 1)).toBe(1);
  });

  it("acepta límites dentro del rango público", () => {
    expect(readQueryInteger("50", "El límite", 1, 100, 50)).toBe(50);
  });

  it("rechaza páginas fuera del rango público", () => {
    expect(() => readQueryInteger("0", "La página", 1, 1_000, 1)).toThrow("La página debe estar entre 1 y 1000.");
    expect(() => readQueryInteger("1001", "La página", 1, 1_000, 1)).toThrow("La página debe estar entre 1 y 1000.");
  });
});

describe("filtros del historial", () => {
  it("acepta los filtros permitidos", () => {
    const url = new URL("https://cuadranomina.com/api/v1/runs?country=mx&tool=vacaciones&q=EMP-001&from=2026-01-01&to=2026-12-31");
    expect(readRunFilters(url)).toEqual({
      countryCode: "mx", toolCode: "vacaciones", employeeRef: "EMP-001", from: "2026-01-01", to: "2026-12-31",
    });
  });

  it("rechaza países y periodos no válidos", () => {
    expect(() => readRunFilters(new URL("https://cuadranomina.com/api/v1/runs?country=xx"))).toThrow("El país no está permitido.");
    expect(() => readRunFilters(new URL("https://cuadranomina.com/api/v1/runs?from=2026-12-31&to=2026-01-01"))).toThrow("La fecha inicial no puede ser posterior a la fecha final.");
  });

  it("trata los comodines LIKE como texto literal", () => {
    expect(escapeSqlLike("EMP_01%\\")).toBe("EMP\\_01\\%\\\\");
  });
});

describe("trazabilidad del historial", () => {
  it("conserva los parámetros de vacaciones ya guardados", () => {
    const run = normalizeAccountRun({ source: "country", id: "run-1", employeeRef: "EMP-001", countryCode: "cl", toolCode: "vacaciones", serviceYear: null, startDate: null, calculationDate: null, inferredServiceYear: null, manualServiceYearOverride: null, displayedFactor: null, estimatedFixedSbc: null, resultStatus: "CALCULADO", ruleSetId: "CL-CT-2026-09-2", calculatedAt: "2026-09-22T00:00:00.000Z", createdAt: "2026-09-22T00:00:00.000Z", inputJson: JSON.stringify({ startDate: "2013-09-22", calculationDate: "2026-09-22", previousEmployerYears: 4, completedYears: 13 }), resultJson: JSON.stringify({ vacationDays: 17, vacationUnit: "días hábiles", referenceDateUsed: "2026-09-22" }) });
    expect(run).toMatchObject({ startDate: "2013-09-22", calculationDate: "2026-09-22", previousEmployerYears: 4, referenceDateUsed: "2026-09-22", serviceYear: 13, resultSummary: "17 días hábiles" });
  });

  it("mantiene accesible un registro histórico aunque su JSON esté dañado", () => {
    const run = normalizeAccountRun({ source: "country", id: "run-2", employeeRef: null, countryCode: "ar", toolCode: "vacaciones", serviceYear: null, startDate: null, calculationDate: null, inferredServiceYear: null, manualServiceYearOverride: null, displayedFactor: null, estimatedFixedSbc: null, resultStatus: "CALCULADO", ruleSetId: "AR-LCT-2026-09-2", calculatedAt: "2026-09-22T00:00:00.000Z", createdAt: "2026-09-22T00:00:00.000Z", inputJson: "{", resultJson: "{" });
    expect(run).toMatchObject({ startDate: null, vacationYear: null, resultSummary: "Aún no corresponde el mínimo anual" });
  });
});

describe("perfiles y resúmenes de comparación", () => {
  const configuration = {
    sheetAName: "Nómina A", sheetBName: "Nómina B", headerRowA: 1, headerRowB: 1,
    keyMappings: [{ label: "Empleado", columnA: "Código", columnB: "Legajo" }],
    fields: [{ label: "Neto", columnA: "Neto", columnB: "Líquido", columnAIndex: 2, columnBIndex: 4, decimals: 2, unit: "amount", blankPolicy: "review" }],
    numericFormatA: "decimal-comma", numericFormatB: "decimal-dot", duplicateHandling: "block", tolerance: { kind: "exact" },
  };

  it("migra un perfil V1 sin archivos ni filas de nómina a V3", () => {
    expect(readComparisonConfiguration(configuration)).toMatchObject({ version: 3, importA: { encoding: "auto", delimiter: "auto" }, importB: { encoding: "auto", delimiter: "auto" }, keyMappings: configuration.keyMappings, fields: configuration.fields });
  });

  it("migra posiciones de hoja V2 y ajustes CSV V3", () => {
    expect(readComparisonConfiguration({ ...configuration, version: 2, sheetAIndex: 1, sheetBIndex: 2 })).toMatchObject({ version: 3, sheetAIndex: 1, sheetBIndex: 2, importA: { encoding: "auto", delimiter: "auto" } });
    expect(readComparisonConfiguration({ ...configuration, version: 3, importA: { encoding: "windows-1252", delimiter: ";" }, importB: { encoding: "utf-8", delimiter: "\t" } })).toMatchObject({ version: 3, importA: { encoding: "windows-1252", delimiter: ";" }, importB: { encoding: "utf-8", delimiter: "\t" } });
  });

  it("conserva la importación efectiva solo como traza de una revisión", () => {
    expect(readComparisonConfiguration({ ...configuration, version: 3, effectiveImportA: { kind: "csv", encoding: "windows-1252", delimiter: ";" }, effectiveImportB: { kind: "xlsx" } })).toMatchObject({ effectiveImportA: { kind: "csv", encoding: "windows-1252", delimiter: ";" }, effectiveImportB: { kind: "xlsx" } });
    expect(readComparisonConfiguration(configuration)).not.toHaveProperty("effectiveImportA");
  });

  it("conserva la versión del motor en perfiles nuevos y admite perfiles antiguos", () => {
    expect(readComparisonConfiguration({ ...configuration, engineVersion: "PAYROLL-COMPARE-2026-09-1" })).toMatchObject({ engineVersion: "PAYROLL-COMPARE-2026-09-1" });
    expect(readComparisonConfiguration(configuration)).not.toHaveProperty("engineVersion");
  });

  it("rechaza unidades y formatos fuera de la lista permitida", () => {
    expect(() => readComparisonConfiguration({ ...configuration, fields: [{ ...configuration.fields[0], unit: "currency" }] })).toThrow("configuración de campo");
    expect(() => readComparisonConfiguration({ ...configuration, numericFormatA: "unknown" })).toThrow("comparación no está permitida");
  });

  it("acepta solo el resumen agregado de una revisión", () => {
    const summary = readComparisonSummary({ totalRowsA: 2, totalRowsB: 2, completeKeysA: 2, completeKeysB: 2, incompleteKeysA: 0, incompleteKeysB: 0, duplicateKeysA: 0, duplicateKeysB: 0, invalidAmountsA: 0, invalidAmountsB: 0, counts: { CAMBIO: 1, DENTRO_TOLERANCIA: 0, SOLO_ARCHIVO_A: 0, SOLO_ARCHIVO_B: 0, SIN_CAMBIO: 1, IMPORTE_INVALIDO: 0 }, controlTotals: [{ label: "Neto", unit: "amount", decimals: 2, totalA: 100, totalB: 120, difference: 20, validValuesA: 1, validValuesB: 2, isPartialA: true, isPartialB: false }] });
    expect(summary).toMatchObject({ totalRowsA: 2, counts: { CAMBIO: 1 }, controlTotals: [{ label: "Neto", difference: 20, isPartialA: true }] });
  });

  it("admite resúmenes privados que guardan solo conteos", () => {
    const summary = readComparisonSummary({ totalRowsA: 2, totalRowsB: 2, completeKeysA: 2, completeKeysB: 2, incompleteKeysA: 0, incompleteKeysB: 0, duplicateKeysA: 0, duplicateKeysB: 0, invalidAmountsA: 0, invalidAmountsB: 0, counts: {}, privacyMode: "counts-only", controlTotals: [] });
    expect(summary).toMatchObject({ privacyMode: "counts-only", controlTotals: [] });
  });

  it("acepta moneda opcional sin romper perfiles y resúmenes antiguos", () => {
    expect(readComparisonConfiguration({ ...configuration, fields: [{ ...configuration.fields[0], currency: "MXN" }] }).fields[0].currency).toBe("MXN");
    expect(readComparisonConfiguration(configuration).fields[0].currency).toBe("unspecified");
    expect(readComparisonSummary({ totalRowsA: 1, totalRowsB: 1, completeKeysA: 1, completeKeysB: 1, incompleteKeysA: 0, incompleteKeysB: 0, duplicateKeysA: 0, duplicateKeysB: 0, invalidAmountsA: 0, invalidAmountsB: 0, counts: {}, controlTotals: [{ label: "Neto", unit: "amount", currency: "MXN", decimals: 2, totalA: 1, totalB: 1, difference: 0, validValuesA: 1, validValuesB: 1 }] }).controlTotals[0].currency).toBe("MXN");
  });

  it("rechaza unidades no admitidas en totales de control", () => {
    expect(() => readComparisonSummary({ totalRowsA: 0, totalRowsB: 0, completeKeysA: 0, completeKeysB: 0, incompleteKeysA: 0, incompleteKeysB: 0, duplicateKeysA: 0, duplicateKeysB: 0, invalidAmountsA: 0, invalidAmountsB: 0, counts: {}, controlTotals: [{ label: "Neto", unit: "salary", decimals: 2, totalA: 0, totalB: 0, difference: 0, validValuesA: 0, validValuesB: 0, isPartialA: false, isPartialB: false }] })).toThrow("no está permitida");
  });
});

describe("eliminación de datos del producto", () => {
  it("incluye perfiles y resúmenes de comparación junto con los datos de cálculo", () => {
    expect(PRODUCT_DATA_DELETE_TABLES).toEqual(expect.arrayContaining(["comparisonProfile", "comparisonSummary"]));
  });
});

describe("permisos de perfiles", () => {
  it("exige un plan de pago para actualizar perfiles, sin bloquear su consulta o eliminación", () => {
    expect(canManageComparisonProfile("gratis")).toBe(false);
    expect(canManageComparisonProfile("profesional")).toBe(true);
    expect(canManageComparisonProfile("despacho")).toBe(true);
  });
});

describe("Factor IMSS guardado", () => {
  it("infiere el año de servicio desde las fechas", () => {
    expect(readFactorServiceYear({ startDate: "2021-09-21", calculationDate: "2026-09-21" })).toMatchObject({ inferredServiceYear: 6, serviceYear: 6, manualServiceYearOverride: undefined });
  });

  it("registra un ajuste manual sin reemplazar el valor inferido", () => {
    expect(readFactorServiceYear({ startDate: "2021-09-21", calculationDate: "2026-09-21", manualServiceYearOverride: 5 })).toMatchObject({ inferredServiceYear: 6, serviceYear: 5, manualServiceYearOverride: 5 });
  });

  it("no guarda un ajuste cuando coincide con el año inferido", () => {
    expect(readFactorServiceYear({ startDate: "2021-09-21", calculationDate: "2026-09-21", manualServiceYearOverride: 6 })).toMatchObject({ inferredServiceYear: 6, serviceYear: 6, manualServiceYearOverride: undefined });
  });

  it("rechaza fechas invertidas", () => {
    expect(() => readFactorServiceYear({ startDate: "2026-09-22", calculationDate: "2026-09-21" })).toThrow("no puede ser anterior");
  });
});
