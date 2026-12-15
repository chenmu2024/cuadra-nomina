import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import v3Registry from "./src/config/v3-tool-rules.json" with {type:"json"};
import reviewPacket from "./docs/review/v5-operation-review.json" with {type:"json"};
import {planPublicRoutes} from "./scripts/v6-public-routes.mjs";
import {verifyEngineSnapshot} from "./scripts/verify-v5-engine-snapshot.mjs";
import sitemap from "@astrojs/sitemap";
import contentMetadata from "./src/config/content-metadata.json" with { type: "json" };
import releaseConfig from "./src/config/release.json" with { type: "json" };

const requiredCountrySections = ["mx", "es", "co", "ar", "pe", "cl"];
const allCountryContentReviewed = requiredCountrySections.every(
  (country) => releaseConfig.content.countryReviews[country],
);
const mexicoTrustReady = Boolean(
  releaseConfig.legalReview.internalReviewed
  && releaseConfig.legalReview.officialSourcesChecked
  && releaseConfig.legalReview.privacyReviewed
  && releaseConfig.legalReview.termsReviewed
  && releaseConfig.legal.responsibleName
  && releaseConfig.legal.responsibleAddress
  && releaseConfig.legal.privacyEmail
  && releaseConfig.content.countryReviews.mx
  && releaseConfig.ruleReviews.mx.approved
  && releaseConfig.ruleReviews.mx.officialSourcesVerified
  && releaseConfig.ruleReviews.mx.goldenCasesPassed
  && releaseConfig.ruleReviews.mx.automatedTestsPassed
  && releaseConfig.ruleSet.status === "approved"
  && !/DRAFT/i.test(releaseConfig.ruleSet.id),
);
const globalEditorialReady = Boolean(
  mexicoTrustReady
  && releaseConfig.content.globalSpanishReviewed
  && allCountryContentReviewed,
);

export default defineConfig({
  site: releaseConfig.site.url,
  output: "static",
  devToolbar: { enabled: false },
  integrations: [
    {
      name: "v3-internal-preview",
      hooks: {
        "astro:config:setup": async ({ command, injectRoute }) => {
          const routes=planPublicRoutes({registry:v3Registry,metadata:contentMetadata,packet:reviewPacket,date:v3Registry.releaseReferenceDate??new Date().toISOString().slice(0,10)});
          if(routes.length){
            const errors=await verifyEngineSnapshot(process.cwd());if(errors.length)throw Error(errors.join("\n"));
            injectRoute({pattern:"/[country]/[slug]",entrypoint:new URL("./src/dev/V6PublicToolPage.astro",import.meta.url)});
          }
          if (command === "dev") {
            injectRoute({ pattern: "/__v3-preview", entrypoint: new URL("./src/dev/V3Preview.astro", import.meta.url) });
            injectRoute({ pattern: "/__v3-preview/catalogo", entrypoint: new URL("./src/dev/V5Catalog.astro", import.meta.url) });
            injectRoute({ pattern: "/__v3-reviewed/[country]/[slug]", entrypoint: new URL("./src/dev/V3ToolPage.astro", import.meta.url) });
            injectRoute({ pattern: "/__v3-preview/[country]/[slug]", entrypoint: new URL("./src/dev/V3ToolPage.astro", import.meta.url) });
          }
        },
      },
    },
    react(),
    sitemap({
      filter: (page) => {
        const pathname = new URL(page).pathname.replace(/\/$/, "");
        if (pathname.endsWith(".json")) return false;
        if (["/404", "/privacidad", "/terminos", "/cuenta"].includes(pathname)) return false;
        if (pathname === "/metodologia-editorial") return globalEditorialReady;
        if (["/mx/errores-factor-integracion-imss", "/mx/sbc-modificacion-aniversario"].includes(pathname)) return mexicoTrustReady;
        return true;
      },
      serialize(item) {
        const pathname = new URL(item.url).pathname;
        const metadata = contentMetadata[pathname];
        return metadata ? { ...item, lastmod: new Date(`${metadata.contentUpdatedAt}T00:00:00Z`) } : item;
      },
    }),
  ],
  build: {
    inlineStylesheets: "auto",
  },
});
