// Static HTML content evidence, not ranking/indexation or a rich-result guarantee.
const attrs = tag => Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*["']([^"']*)["']/g)].map(([,k,v])=>[k.toLowerCase(),v]));
const normalize = value => value.replace(/<[^>]+>/g," ").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/\s+/g," ").trim();
export function inspectSeoContent(html, url) {
  const route = new URL(url).pathname, origin = new URL(url).origin;
  const meta = [...html.matchAll(/<meta\b[^>]*>/gi)].map(([tag])=>attrs(tag));
  const links = [...html.matchAll(/<link\b[^>]*>/gi)].map(([tag])=>attrs(tag));
  const values = key => meta.filter(m=>m.name===key||m.property===key).map(m=>normalize(m.content??""));
  const titles = [...html.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)].map(m=>normalize(m[1]));
  const headings = [...html.matchAll(/<h1(?:\s[^>]*)?>([\s\S]*?)<\/h1>/gi)].map(m=>normalize(m[1]));
  const lang = attrs(html.match(/<html\b[^>]*>/i)?.[0]??"").lang;
  const canonical = links.filter(l=>(l.rel??"").split(/\s+/).includes("canonical")).map(l=>l.href);
  const schemas=[], invalidJson=[];
  for(const [,tag,raw] of html.matchAll(/(<script\b[^>]*>)([\s\S]*?)<\/script>/gi)){
    if(attrs(tag).type!=="application/ld+json")continue;
    try{const parsed=JSON.parse(raw);schemas.push(...(Array.isArray(parsed)?parsed:parsed["@graph"]??[parsed]));}catch{invalidJson.push("invalid JSON-LD");}
  }
  const page=schemas.find(x=>x?.["@type"]==="WebPage");
  const main=html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1]??"";
  const errors=[...invalidJson],warnings=[];
  const expect=(condition,message)=>{if(!condition)errors.push(message)};
  expect(titles.length===1&&!!titles[0],"unique nonempty title");
  expect(values("description").length===1&&!!values("description")[0],"unique nonempty description");
  expect(headings.length===1&&!!headings[0],"unique nonempty H1");
  expect(canonical.length===1&&canonical[0]===url,"exact single canonical");
  expect(/^es(?:-[A-Z]{2})?$/i.test(lang??""),"Spanish document language");
  expect(values("og:url").length===1&&values("og:url")[0]===url,"Open Graph URL");
  expect(!!page&&page.url===url&&page["@id"]===url+"#webpage","WebPage schema identity");
  expect(page?.publisher?.["@id"]===origin+"/#organization","publisher identity");
  expect(page?.isPartOf?.["@id"]===origin+"/#website","website identity");
  expect(page?.inLanguage===lang,"schema language matches HTML");
  expect(!!main,"crawlable main content");
  if((titles[0]?.length??0)>70)warnings.push("title >70 characters (advisory)");
  if((values("description")[0]?.length??0)>170)warnings.push("description >170 characters (advisory)");
  const mainLinks=[...new Set([...main.matchAll(/<a\b[^>]*>/gi)].map(([tag])=>attrs(tag).href).filter(Boolean))];
  return {route,title:titles[0]??"",description:values("description")[0]??"",h1:headings[0]??"",lang,canonical,schemaTypes:schemas.map(x=>x?.["@type"]),dateModified:page?.dateModified??null,mainLinks:mainLinks.length,errors,warnings};
}
export function duplicateMetadata(rows) {
  const errors=[];
  for(const key of ["title","description"]){
    const seen=new Map();
    for(const row of rows){const value=row[key].toLocaleLowerCase("es").trim();if(!value)continue;if(seen.has(value))errors.push(key+" duplicated: "+seen.get(value)+" / "+row.route);else seen.set(value,row.route);}
  }
  return errors;
}
