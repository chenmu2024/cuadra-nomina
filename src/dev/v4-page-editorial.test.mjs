import {describe,it,expect} from "vitest";
import manifest from "../config/v3-tool-rules.json";
import drafts from "../../docs/research/v3-seo-page-drafts.json";
import content from "./v4-page-content.json";
import faq from "./v4-page-faq.json";
describe("V4 individual page editorial coverage",()=>{
 it("matches all twelve planned IDs and URLs",()=>{expect(Object.keys(content).sort()).toEqual(manifest.tools.map(t=>t.id).sort());expect(Object.keys(faq).sort()).toEqual(Object.keys(content).sort());for(const t of manifest.tools){const d=drafts.pages.find(x=>x.id===t.id);expect(d.url).toBe("/"+t.country+"/"+t.slug+"/");expect(t.enabled).toBe(false)}});
 it("has unique titles, H1 and descriptions",()=>{for(const key of ["title","h1","description"])expect(new Set(drafts.pages.map(p=>p[key])).size).toBe(12)});
 it.each(Object.entries(faq))("has substantive questions for %s",(_,items)=>{expect(items.length).toBeGreaterThanOrEqual(2);for(const [q,a] of items){expect(q.length).toBeGreaterThan(15);expect(a.length).toBeGreaterThan(60)}});
});
