import { readFile } from "node:fs/promises";
import { expect, it } from "vitest";

it("keeps wide payroll previews inside their scrolling grid cells", async () => {
  const css = await readFile(new URL("./global.css", import.meta.url), "utf8");
  expect(css).toMatch(/\.quality-grid > \*, \.preview-grid > \* \{ min-width: 0; \}/);
});
