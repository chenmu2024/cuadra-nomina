import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import releaseConfig from "./src/config/release.json" with { type: "json" };

const requiredCountrySections = ["mx", "es", "co", "ar", "pe", "cl"];
const allCountryContentReviewed = requiredCountrySections.every(
  (country) => releaseConfig.content.countryReviews[country],
);
const mexicoTrustReady = Boolean(
  releaseConfig.legal.reviewed
  && releaseConfig.legal.responsibleName
  && releaseConfig.legal.responsibleAddress
  && releaseConfig.legal.privacyEmail
  && releaseConfig.professionalReview.approved
  && releaseConfig.professionalReview.reviewerName
  && releaseConfig.professionalReview.credentials
  && releaseConfig.professionalReview.reviewedAt
  && releaseConfig.content.countryReviews.mx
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
  integrations: [
    react(),
    sitemap({
      filter: (page) => {
        const pathname = new URL(page).pathname.replace(/\/$/, "");
        if (["/404", "/privacidad", "/terminos", "/cuenta"].includes(pathname)) return false;
        if (pathname === "/metodologia-editorial") return globalEditorialReady;
        if (["/mx/errores-factor-integracion-imss", "/mx/sbc-modificacion-aniversario"].includes(pathname)) return mexicoTrustReady;
        return true;
      },
    }),
  ],
  build: {
    inlineStylesheets: "auto",
  },
});
