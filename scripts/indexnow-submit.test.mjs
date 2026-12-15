import { describe, expect, it } from "vitest";
import { buildIndexNowPayload, changedMetadataRoutes, routesForChangedFiles } from "./indexnow-submit.mjs";

const publicRoutes = ["/", "/mx/", "/es/", "/cuenta/"];

describe("IndexNow incremental", () => {
  it("notifica solo la ruta de una página modificada", () => {
    expect(routesForChangedFiles(["src/pages/mx/como-calcular-factor-de-integracion.astro"], publicRoutes)).toEqual([
      "/mx/como-calcular-factor-de-integracion/",
    ]);
  });

  it("expande una regla mexicana solo al clúster mexicano", () => {
    const routes = routesForChangedFiles(["src/lib/rules.ts"], publicRoutes);
    expect(routes).toContain("/mx/factor-de-integracion-imss/");
    expect(routes).toContain("/rules/mx/current.json");
    expect(routes).not.toContain("/es/");
  });

  it("una plantilla compartida notifica las páginas públicas y excluye cuenta", () => {
    expect(routesForChangedFiles(["src/layouts/BaseLayout.astro"], publicRoutes)).toEqual(["/", "/es/", "/mx/"]);
  });

  it("notifica las herramientas dinámicas publicadas sin rutas candidatas", () => {
    const routes = ["/", "/calculadoras/", "/mx/", "/co/", "/cuenta/", "/mx/calculadora-nomina/", "/co/plantilla-nomina-excel/"];
    expect(routesForChangedFiles(["src/dev/v4-page-faq.json"], routes)).toEqual(["/co/plantilla-nomina-excel/", "/mx/calculadora-nomina/"]);
    expect(routesForChangedFiles(["src/lib/v5-tool-directory.mjs"], routes)).toEqual(["/", "/calculadoras/", "/co/", "/co/plantilla-nomina-excel/", "/mx/", "/mx/calculadora-nomina/"]);
    expect(routesForChangedFiles(["src/dev/V6ToolBody.astro"], ["/cuenta/"])).toEqual([]);
  });

  it("construye el payload canónico con la clave pública", () => {
    const payload = buildIndexNowPayload(["/mx/"]);
    expect(payload.host).toBe("cuadranomina.com");
    expect(payload.keyLocation).toBe(`https://cuadranomina.com/${payload.key}.txt`);
    expect(payload.urlList).toEqual(["https://cuadranomina.com/mx/"]);
  });

  it("detecta solo lastmod realmente modificados", () => {
    expect(changedMetadataRoutes(
      { "/": { contentUpdatedAt: "2026-09-20" }, "/mx/": { contentUpdatedAt: "2026-09-20" } },
      { "/": { contentUpdatedAt: "2026-09-23" }, "/mx/": { contentUpdatedAt: "2026-09-20" } },
    )).toEqual(["/"]);
  });
});
