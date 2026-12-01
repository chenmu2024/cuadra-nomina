# SEO/GEO re-audit — 2026-12-01

The production project is CuadraNómina, not the historical LaboraFacil Next.js starter. Do not deploy the old repository over the current Astro/Workers application.

## Existing implementation
- Mexican engine uses Decimal.js ROUND_HALF_UP, a fixed 365-day denominator, separate completed service years and applicable service year, and rule version MX-LFT-LSS-2026-09-2. The tests cover year boundaries, first year, leap year, rounding and mixed salary.
- Dedicated Excel landing page, local batch validator, shared-rule workbook generation, official source links, editorial methodology, country-specific canonical URLs, redirects and sitemap already exist.
- The recorded legal review is AI-assisted internal review. No external professional certification is asserted. The original historical specification requested written external review; this remains unverified.
- Public search returned the actual Mexico calculator, table, template, guide and error pages. This is discovery evidence, not full Google Search Console coverage or current HTTP status verification.

## This change
- Explicit AI search and user-retrieval crawler groups; API paths excluded from all public crawl groups. Existing GPTBot opt-out preserved; other training preferences unchanged.
- Validate all sitemap URLs for same canonical origin, no duplicates, actual static HTML and absence of noindex.
- Distinguish the actual page update date from the existing legal review date; add a distinct second worked example without changing the numeric rules.
- Preserve country routes, payment, data handling and existing indexable public pages. No paid dependencies.

## Public acceptance
Run npm run quality and both release checks before deployment. After deployment run:
```sh
node scripts/verify-live-seo.mjs
```
The HTTP check validates the deployed robots, sitemap, public HTML/canonical/noindex, www redirect and 404. It does not authenticate crawler IP addresses or prove indexing. Inspect Cloudflare Security Events, AI Crawl Control and any managed robots additions for verified Googlebot, Bingbot, OAI-SearchBot, Claude-SearchBot and PerplexityBot. Preserve authentication and WAF protection. Do not bypass WAF for arbitrary spoofed user-agent strings.
Use verified Google Search Console and Bing Webmaster Tools for actual indexing coverage and Mexico search query positions. Review the current legal sources and record any real professional review separately. No fictitious review, ranking or traffic evidence.
