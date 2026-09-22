import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

describe("creación de empresas", () => {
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
});
