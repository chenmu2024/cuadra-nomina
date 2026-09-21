import { describe, expect, it } from "vitest";
import { decodeCsv, detectCsvDelimiter, parseCsv } from "./csv";

describe("CSV local", () => {
  it("lee UTF-8 con acentos", () => {
    const bytes = new TextEncoder().encode("Código,Nómina,Líquido\n001,Mensual,1000").buffer;
    expect(decodeCsv(bytes)).toMatchObject({ detectedEncoding: "utf-8", text: expect.stringContaining("Líquido") });
  });

  it("detecta Windows-1252 sin convertirlo en texto dañado", () => {
    const bytes = Uint8Array.from([67, 243, 100, 105, 103, 111, 59, 78, 243, 109, 105, 110, 97, 59, 76, 237, 113, 117, 105, 100, 111]).buffer;
    expect(decodeCsv(bytes)).toEqual({ detectedEncoding: "windows-1252", text: "Código,Nómina,Líquido".replaceAll(",", ";") });
  });

  it.each([[",", "a,b\n1,2"], [";", "a;b\n1;2"], ["\t", "a\tb\n1\t2"]] as const)("detecta el separador %s", (delimiter, text) => {
    expect(detectCsvDelimiter(text)).toBe(delimiter);
  });

  it("respeta comillas y el separador elegido", () => {
    expect(parseCsv('Código;Descripción\n001;"Bono; especial"', ";")).toEqual([["Código", "Descripción"], ["001", "Bono; especial"]]);
  });
});
