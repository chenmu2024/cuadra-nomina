// Synthetic-only files for a manual browser Network audit; nothing is uploaded.
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import ExcelJS from "exceljs";

const directory = await mkdtemp(path.join(tmpdir(), "cn-privacy-"));
const header = ["ID empleado", "Neto"];
for (const [side, value] of [["A", 1000], ["B", 1010]]) {
  const rows = [header, ["CN_SYNTHETIC_PRIVACY_SENTINEL", value]];
  await writeFile(path.join(directory, `${side}.csv`), rows.map((row) => row.join(",")).join("\n"));
  const workbook = new ExcelJS.Workbook();
  workbook.addWorksheet("Prueba ficticia").addRows(rows);
  await workbook.xlsx.writeFile(path.join(directory, `${side}.xlsx`));
}
console.log(directory);
