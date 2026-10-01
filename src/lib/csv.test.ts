import { describe, expect, it } from "vitest";
import { decodeCsv, detectCsvDelimiter, parseCsv } from "./csv";

describe("CSV local", () => {
  it("conserva filas vacías y números de línea para la selección de encabezados", () => {
    const rows = parseCsv('Título\r\n\r\nEmpleado,Neto\r\n001,100\r\n\r\n002,200', ",", true);
    expect(rows.map((row) => row.sourceRowNumber)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(rows[2]).toEqual(Object.assign(["Empleado", "Neto"], { sourceRowNumber: 3 }));
  });

  it("cuenta las líneas físicas dentro de campos entre comillas", () => {
    const rows = parseCsv('Empleado,Nota\n001,"Primera\nsegunda"\n002,Normal', ",", true);
    expect(rows.map((row) => row.sourceRowNumber)).toEqual([1, 2, 4]);
    expect(rows[1][1]).toBe("Primera\nsegunda");
  });

  it("mantiene el comportamiento existente cuando no se pide trazabilidad", () => {
    expect(parseCsv('A,B\n\n1,2', ",")).toEqual([["A", "B"], ["1", "2"]]);
  });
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
