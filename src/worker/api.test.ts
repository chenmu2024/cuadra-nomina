import { describe, expect, it } from "vitest";
import { escapeSqlLike, readJson, readQueryInteger, readRunFilters } from "./api";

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
