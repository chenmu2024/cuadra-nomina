import { describe, expect, it } from "vitest";
import releaseConfig from "../config/release.json";
import { makeBreadcrumbSchema, makeItemListSchema } from "./seo";

describe("datos estructurados", () => {
  it("genera posiciones y URLs absolutas para las migas", () => {
    const schema = makeBreadcrumbSchema([
      { name: "Inicio", path: "/" },
      { name: "Calculadora", path: "/mx/factor-de-integracion-imss" },
    ]);
    expect(schema.itemListElement).toEqual([
      expect.objectContaining({ position: 1, item: `${releaseConfig.site.url}/` }),
      expect.objectContaining({ position: 2, item: `${releaseConfig.site.url}/mx/factor-de-integracion-imss/` }),
    ]);
  });

  it("genera una lista de herramientas con URLs canónicas", () => {
    const schema = makeItemListSchema([
      { name: "Vacaciones en España", path: "/es/calculadora-vacaciones" },
      { name: "Vacaciones en Chile", path: "/cl/calculadora-vacaciones/" },
    ], "Calculadoras");
    expect(schema.itemListElement).toEqual([
      expect.objectContaining({ position: 1, url: `${releaseConfig.site.url}/es/calculadora-vacaciones/` }),
      expect.objectContaining({ position: 2, url: `${releaseConfig.site.url}/cl/calculadora-vacaciones/` }),
    ]);
  });
});
