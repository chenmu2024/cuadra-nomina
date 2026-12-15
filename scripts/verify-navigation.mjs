import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {spawn} from "node:child_process";
import {mkdir,writeFile} from "node:fs/promises";
import manifest from "../src/config/v3-tool-rules.json" with {type:"json"};
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.NAV_PLAYWRIGHT_MODULE||"playwright-core");
const origin="http://127.0.0.1:4398",out="qa-navigation";
const tools=manifest.tools.filter(t=>t.enabled).map(t=>"/"+t.country+"/"+t.slug+"/");
assert.equal(tools.length,12);
await mkdir(out,{recursive:true});
const server=spawn(process.execPath,["node_modules/.bin/astro","preview","--host","127.0.0.1","--port","4398"],{stdio:"inherit"});
let browser,results=[];
const countries=["mx","co","es","ar","pe","cl"].map(c=>"/"+c+"/");
try{
 for(let i=0;i<100;i++){try{if((await fetch(origin)).ok)break;}catch{}if(i===99)throw Error("Preview unavailable");await new Promise(r=>setTimeout(r,300));}
 browser=await chromium.launch({headless:true});
 const context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:"reduce"});
 const page=await context.newPage();
 const readLinks=async selector=>await page.locator(selector).evaluateAll(nodes=>nodes.map(n=>n.getAttribute("href")));
 const index=await (await fetch(origin+"/sitemap-index.xml")).text();
 const extract=s=>[...s.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
 let pages=[];
 for(const url of extract(index)){const path=new URL(url).pathname;pages.push(...extract(await (await fetch(origin+path)).text()).map(u=>new URL(u).pathname));}
 pages=[...new Set([...pages,"/cuenta/","/privacidad/","/terminos/"])];
 assert(pages.length>=39,"Sitemap unexpectedly incomplete");
 const seen=new Set(), anchors=[], known=new Map();
 for(const route of pages){
  assert.equal((await page.goto(origin+route)).status(),200,route);
  const nav=await readLinks("#primary-navigation a[href]");
  for(const target of [...tools,...countries])assert(nav.includes(target),route+" missing nav "+target);
  const data=await page.evaluate(()=>({hrefs:Array.from(document.querySelectorAll("a[href]"),a=>a.getAttribute("href")),ids:Array.from(document.querySelectorAll("[id]"),e=>e.id),width:document.documentElement.scrollWidth,viewport:innerWidth}));
  assert(data.hrefs.length>5,route+" link extraction empty");
  assert(data.width<=data.viewport+1,route+" horizontal overflow");
  known.set(route,new Set(data.ids));
  for(const href of data.hrefs){const url=new URL(href,origin+route);if(url.origin!==origin&&url.origin!=="https://cuadranomina.com")continue;seen.add(url.pathname);if(url.hash)anchors.push({source:route,path:url.pathname,id:decodeURIComponent(url.hash.slice(1))});}
 }
 for(const route of ["/","/calculadoras/","/mx/","/co/"]){
  await page.goto(origin+route);
  const links=await readLinks("main a[href]");
  const expected=tools.filter(t=>route==="/"||route==="/calculadoras/"||t.startsWith(route));
  for(const target of expected)assert(links.includes(target),route+" missing main content "+target);
  console.log("DISCOVERY",route,expected.length);
 }
 for(const route of seen){if(known.has(route))continue;const r=await fetch(origin+route);assert.equal(r.status,200,"Broken internal URL "+route);}
 for(const a of anchors){if(known.has(a.path))assert(known.get(a.path).has(a.id),a.source+" broken anchor "+a.path+"#"+a.id);}
 assert(seen.size>=36,"Internal link extraction unexpectedly small");
 console.log("LINK_AUDIT",pages.length,seen.size,anchors.length);
 await context.close();
 for(const [w,h] of [[320,480],[390,844],[568,320],[850,600],[851,600],[1024,768],[1440,900]]){
  const ctx=await browser.newContext({viewport:{width:w,height:h},reducedMotion:"reduce"});
  const p=await ctx.newPage();
  await p.goto(origin+"/mx/calculadora-nomina/");
  await p.locator(".site-header[data-enhanced=true]").waitFor();
  const toggle=p.locator(".nav-toggle"),nav=p.locator("#primary-navigation"),mobile=w<=850;
  assert.equal(await toggle.isVisible(),mobile);
  if(mobile)await toggle.click();
  const country=nav.locator(".nav-countries"),calc=nav.locator(".nav-calculators");
  assert.equal(await country.getAttribute("data-active"),"true");
  assert.equal(await calc.getAttribute("data-active"),"true");
  await country.locator("summary").click();
  assert(await country.locator('a[href="/co/"]').isVisible());
  await p.screenshot({path:out+"/countries-"+w+"x"+h+".png"});
  await calc.locator("summary").click();
  await country.locator(".nav-panel").waitFor({state:"hidden"});
  assert.equal(await country.getAttribute("open"),null);
  assert(await calc.locator('a[aria-current="page"]').isVisible());
  const panel=mobile?nav:calc.locator(".nav-panel");
  const box=await panel.boundingBox();
  assert(box&&box.x>=-1&&box.x+box.width<=w+1&&box.y+box.height<=h+1,JSON.stringify({w,h,box}));
  await p.screenshot({path:out+"/calculators-"+w+"x"+h+".png"});
  await calc.locator('a[aria-current="page"]').focus();
  await p.keyboard.press("Escape");
  assert.equal(await calc.getAttribute("open"),null);
  assert(await calc.locator("summary").evaluate(e=>document.activeElement===e));
  if(mobile){
   await p.keyboard.press("Escape");
   assert(!(await nav.isVisible()));
   assert(await toggle.evaluate(e=>document.activeElement===e));
   await toggle.click();await p.setViewportSize({width:1100,height:800});await toggle.waitFor({state:"hidden"});await p.waitForFunction(()=>document.querySelector(".nav-toggle").getAttribute("aria-expanded")==="false");await p.setViewportSize({width:w,height:h});await toggle.waitFor({state:"visible"});
   assert(!(await nav.isVisible()),"stale menu after resize");
   await toggle.click();
  }
  await country.locator("summary").click();
  await country.getByRole("link",{name:"Todos los países →"}).click();
  await p.waitForURL(origin+"/#paises");
  await p.waitForTimeout(150);
  const position=await p.evaluate(()=>({top:document.querySelector("#paises").getBoundingClientRect().top,header:document.querySelector(".site-header").getBoundingClientRect().bottom}));
  assert(position.top>=position.header-1,JSON.stringify(position));
  results.push({w,h,mobile,anchor:position});console.log("NAV_PASS",w,h);
  await ctx.close();
 }
 // Simulate a slow module/network: inline navigation must already work before
 // any externally loaded JS completes; no full-height fallback header may flash.
 const slow=await browser.newContext({viewport:{width:390,height:844}});
 const sp=await slow.newPage();
 let releaseScripts;const hold=new Promise(resolve=>{releaseScripts=resolve;});
 await slow.route("**/_astro/*.js",async route=>{await hold;await route.continue();});
 try {
  await sp.goto(origin,{waitUntil:"commit"});
  await sp.locator(".site-header[data-enhanced=true]").waitFor();
  const initial=await sp.locator(".site-header").boundingBox();
  assert(initial&&initial.height<=85,"mobile header expanded before modules loaded");
  assert(!(await sp.locator("#primary-navigation").isVisible()));
  await sp.locator(".nav-toggle").click();
  assert(await sp.locator("#primary-navigation").isVisible());
  await sp.keyboard.press("Escape");
  assert(!(await sp.locator("#primary-navigation").isVisible()));
  console.log("NAV_EARLY_PASS",initial.height);
 } finally {releaseScripts();await slow.close();}
 const nojs=await browser.newContext({viewport:{width:390,height:844},javaScriptEnabled:false});
 const p=await nojs.newPage();await p.goto(origin);
 assert(await p.locator("#primary-navigation").isVisible());
 await p.locator(".nav-countries summary").click();assert(await p.locator('.nav-countries a[href="/co/"]').isVisible());
 await p.locator(".nav-calculators summary").click();assert(await p.locator('.nav-calculators a[href="/mx/calculadora-nomina/"]').isVisible());assert.equal(await p.locator(".nav-countries").getAttribute("open"),null);
 await p.screenshot({path:out+"/no-js.png",fullPage:true});
 console.log("NO_JS_PASS");
 await nojs.close();
 await writeFile(out+"/results.json",JSON.stringify({status:"passed",results,pages:pages.length,links:seen.size,anchors:anchors.length},null,2));
}finally{await browser?.close();server.kill();}
