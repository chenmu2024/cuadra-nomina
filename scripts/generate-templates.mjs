import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import ExcelJS from "exceljs";
import Decimal from "decimal.js";
import { RULE_SET } from "../src/lib/rules.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = path.join(root, "public", "downloads");
await mkdir(output, { recursive: true });

const headers = ["empleado_ref", "fecha_ingreso", "fecha_calculo", "tipo_salario", "salario_diario", "dias_aguinaldo", "prima_vacacional_pct", "dias_vacaciones_contractuales", "factor_registrado", "sbc_registrado"];
const examples = [
  ["EMP-001", "2025-01-10", "2026-09-13", "fijo", "250.00", "15", "25", "", "1.0507", "262.68"],
  ["EMP-002", "2026-02-01", "2026-09-13", "fijo", "410.50", "15", "25", "12", "1.0493", "430.74"],
  ["EMP-003", "2021-07-20", "2026-09-13", "fijo", "300.00", "20", "30", "22", "1.0729", "321.87"],
  ["EMP-004", "2024-03-15", "2026-09-13", "mixto", "520.00", "15", "25", "", "", ""],
  ["EMP-005", "2015-11-30", "2026-09-13", "variable", "680.00", "15", "25", "", "", ""],
];
const fieldRows = [
  ["empleado_ref", "Sí", "Referencia anónima; no uses nombre, CURP, RFC o NSS."],
  ["fecha_ingreso", "Sí", "Fecha ISO AAAA-MM-DD."],
  ["fecha_calculo", "No", "Vacío usa la fecha elegida en el validador."],
  ["tipo_salario", "Sí", "fijo, variable o mixto."],
  ["salario_diario", "Sí", "Número decimal, por ejemplo 250.00."],
  ["dias_aguinaldo", "No", "Vacío usa 15."],
  ["prima_vacacional_pct", "No", "25 significa 25%."],
  ["dias_vacaciones_contractuales", "No", "Vacío usa el mínimo configurado."],
  ["factor_registrado", "No", "Valor actual para comparar a 4 decimales."],
  ["sbc_registrado", "No", "Valor actual para comparar a 2 decimales."],
];

const workbook = new ExcelJS.Workbook();
workbook.creator = "Cuadra Nómina";
workbook.created = new Date("2026-09-13T00:00:00Z");
for (const [name, rows] of [["Captura", []], ["Ejemplo", examples]]) {
  const sheet = workbook.addWorksheet(name, { views: [{ state: "frozen", ySplit: 1 }] });
  sheet.addRow(headers);
  rows.forEach((row) => sheet.addRow(row));
  sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0D6B5D" } };
  sheet.columns.forEach((column) => { column.width = 27; });
  sheet.autoFilter = { from: "A1", to: "J1" };
}
const fields = workbook.addWorksheet("Campos");
fields.addRow(["Campo", "Obligatorio", "Descripción"]);
fieldRows.forEach((row) => fields.addRow(row));
fields.getRow(1).font = { bold: true };
fields.columns = [{ width: 36 }, { width: 14 }, { width: 70 }];
const notes = workbook.addWorksheet("Privacidad y versión");
[
  ["Versión de regla", RULE_SET.id],
  ["Estado", "Aprobado en revisión interna asistida por IA"],
  ["Privacidad", "Usa referencias anónimas. No incluyas nombre, CURP, RFC, NSS ni datos innecesarios."],
  ["Procesamiento", "El validador procesa este archivo localmente en el navegador."],
  ["Límite", "2 MB y 500 filas."],
  ["Alcance", "El salario variable o mixto requiere revisión adicional."],
].forEach((row) => notes.addRow(row));
notes.columns = [{ width: 24 }, { width: 92 }];
await workbook.xlsx.writeFile(path.join(output, "plantilla-factor-integracion.xlsx"));

const exampleWorkbook = new ExcelJS.Workbook();
exampleWorkbook.creator = "Cuadra Nómina";
exampleWorkbook.created = new Date("2026-09-13T00:00:00Z");
const exampleSheet = exampleWorkbook.addWorksheet("Ejemplo para validar", { views: [{ state: "frozen", ySplit: 1 }] });
exampleSheet.addRow(headers);
examples.forEach((row) => exampleSheet.addRow(row));
exampleSheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
exampleSheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0D6B5D" } };
exampleSheet.columns.forEach((column) => { column.width = 27; });
exampleSheet.autoFilter = { from: "A1", to: "J1" };
await exampleWorkbook.xlsx.writeFile(path.join(output, "ejemplo-factor-integracion.xlsx"));

function csv(rows) {
  return rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\r\n");
}
await writeFile(path.join(output, "ejemplo-factor-integracion.csv"), `\uFEFF${csv([headers, ...examples])}`, "utf8");

Decimal.set({ precision: 24, rounding: Decimal.ROUND_HALF_UP });
const tableRows = RULE_SET.vacationBands.map((band) => {
  const premiumDays = new Decimal(band.days).mul("0.25");
  const factor = new Decimal(365).plus(15).plus(premiumDays).div(365).toDecimalPlaces(4).toFixed(4);
  return [band.fromServiceYear, band.toServiceYear, band.days, 15, 25, factor, RULE_SET.id];
});
await writeFile(path.join(output, "tabla-factor-integracion.csv"), `\uFEFF${csv([["desde_anio_servicio", "hasta_anio_servicio", "dias_vacaciones", "dias_aguinaldo", "prima_vacacional_pct", "factor_referencia", "version_regla"], ...tableRows])}`, "utf8");
