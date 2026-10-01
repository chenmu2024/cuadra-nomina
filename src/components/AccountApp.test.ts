import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

describe("creación de empresas", () => {
  it("descarta respuestas abortadas y limpia los datos al cambiar de empresa o salir", async () => {
    const source = await readFile(new URL("./AccountApp.tsx", import.meta.url), "utf8");
    expect(source.match(/if \(signal\?\.aborted\) return;/g)).toHaveLength(3);
    const switchHandler = source.slice(source.indexOf("function selectActiveCompany"), source.indexOf("async function saveCalculation"));
    expect(switchHandler).toContain("setRuns([])");
    expect(switchHandler).toContain("setReminders([])");
    expect(switchHandler).toContain("setComparisonSummaries([])");
    const logout = source.slice(source.indexOf("async function signOut"), source.indexOf("async function createCompany"));
    expect(logout).toContain('setActiveCompanyId("")');
    expect(logout).toContain("setComparisonSummaries([])");
  });
  it("conserva el formulario antes de las operaciones asíncronas", async () => {
    const source = await readFile(new URL("./AccountApp.tsx", import.meta.url), "utf8");
    const handlerStart = source.indexOf("async function createCompany");
    const handlerEnd = source.indexOf("async function updateCompanyDefaultCountry");
    const handler = source.slice(handlerStart, handlerEnd);

    expect(handler).toContain("const formElement = event.currentTarget;");
    expect(handler).toContain("const form = new FormData(formElement);");
    expect(handler).toContain("formElement.reset();");
    expect(handler).not.toContain("event.currentTarget.reset()");
  });

  it("ignora abortos esperados al recargar datos de la cuenta", async () => {
    const source = await readFile(new URL("./AccountApp.tsx", import.meta.url), "utf8");

    expect(source).toContain("function isExpectedAbort(error: unknown): boolean");
    expect(source).toContain('error.message.toLowerCase().includes("signal is aborted")');
    expect(source.match(/if \(isExpectedAbort\(error\)\) return;/g)).toHaveLength(3);
  });
});
