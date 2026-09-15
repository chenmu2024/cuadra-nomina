import { describe, expect, it } from "vitest";
import releaseConfig from "../config/release.json";
import { makeBreadcrumbSchema } from "./seo";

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
});
