import { describe, expect, it } from "vitest";
import { formatSpanishDate, getContentMetadata } from "./content-metadata";

describe("metadata editorial", () => {
  it("normaliza rutas y conserva fechas editoriales estables", () => {
    expect(getContentMetadata("/es/calculadora-vacaciones").contentUpdatedAt).toBe("2026-09-23");
    expect(getContentMetadata("/mx/dias-de-vacaciones-mexico/").contentUpdatedAt).toBe("2026-09-23");
  });

  it("rechaza páginas indexables sin metadata registrada", () => {
    expect(() => getContentMetadata("/ruta-inexistente/")).toThrow("Falta metadata editorial");
  });

  it("formatea la fecha sin depender de la zona horaria local", () => {
    expect(formatSpanishDate("2026-09-22")).toBe("22 sept 2026");
  });
});
