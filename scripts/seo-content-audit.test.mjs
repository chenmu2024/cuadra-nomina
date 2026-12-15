import { describe,it,expect } from "vitest";
import { inspectSeoContent, duplicateMetadata } from "./seo-content-audit.mjs";
const url="https://cuadranomina.com/mx/";
const page={"@type":"WebPage","@id":url+"#webpage",url,publisher:{"@id":"https://cuadranomina.com/#organization"},isPartOf:{"@id":"https://cuadranomina.com/#website"},inLanguage:"es-MX"};
const html='<html lang="es-MX"><head><title>Nómina México</title><meta name="description" content="Herramientas de nómina"><link rel="canonical" href="'+url+'"><meta property="og:url" content="'+url+'"><script type="application/ld+json">'+JSON.stringify([page])+'</script></head><body><main><h1>Nómina México</h1><a href="/calculadoras/">Calculadoras</a></main></body></html>';
describe("SEO content evidence",()=>{
 it("accepts a coherent indexable document",()=>expect(inspectSeoContent(html,url).errors).toEqual([]));
 it("detects conflicting canonicals, duplicate H1 and malformed schema",()=>{
  const bad=html.replace("</head>",'<link rel="canonical" href="https://cuadranomina.com/"><script type="application/ld+json">{bad</script></head>').replace("</main>","<h1>Duplicate</h1></main>");
  expect(inspectSeoContent(bad,url).errors).toEqual(expect.arrayContaining(["invalid JSON-LD","unique nonempty H1","exact single canonical"]));
 });
 it("detects duplicate metadata across different URLs",()=>{
  const a=inspectSeoContent(html,url);
  expect(duplicateMetadata([a,{...a,route:"/co/"}])).toHaveLength(2);
 });
});
