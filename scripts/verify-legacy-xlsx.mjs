import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { mkdir,readFile,writeFile } from "node:fs/promises";
import ExcelJS from "exceljs";
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.V3_PLAYWRIGHT_MODULE||"playwright-core");
const origin="http://127.0.0.1:4398",out="qa-legacy-xlsx";
const server=spawn(process.execPath,["node_modules/.bin/astro","preview","--host","127.0.0.1","--port","4398"],{stdio:"inherit"});
const mime="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const makeBook=async amount=>{
 const w=new ExcelJS.Workbook(),s=w.addWorksheet("Nómina");
 s.addRow(["Empleado","Neto"]);s.addRow(["QA-001",amount]);w.addWorksheet("Notas").addRow(["Synthetic only"]);
 return Buffer.from(await w.xlsx.writeBuffer());
};
const a=await makeBook(1000),b=await makeBook(1010);
const imss=await readFile("public/downloads/ejemplo-factor-integracion.xlsx");
const bad=a.subarray(0,a.length-8);
let browser,results=[];
await mkdir(out,{recursive:true});
try{
 for(let i=0;i<100;i++){try{if((await fetch(origin)).ok)break;}catch{}if(i===99)throw Error("preview unavailable");await new Promise(r=>setTimeout(r,300));}
 browser=await chromium.launch({headless:true});
 for(const [name,width,height] of [["desktop",1440,900],["mobile",390,844]]){
  const c=await browser.newContext({viewport:{width,height},acceptDownloads:true});
  const p=await c.newPage(),errors=[],requests=[];
  p.on("pageerror",e=>errors.push(e.message));
  await c.route("**/*",async route=>{
   const r=route.request();
   if(!["GET","HEAD"].includes(r.method())||!r.url().startsWith(origin+"/")){requests.push({method:r.method(),url:r.url()});return route.abort();}
   if(r.url()===origin+"/api/v1/bootstrap")return route.fulfill({json:{session:null,authAvailable:true,billingAvailable:true}});
   return route.continue();
  });
  const hydrate=async selector=>{
   await p.locator(selector).scrollIntoViewIfNeeded();
   await p.locator(selector).evaluate(el=>{el.scrollIntoView();});
   await p.waitForFunction(s=>{const i=document.querySelector(s)?.closest("astro-island");return i&&!i.hasAttribute("ssr");},selector);
  };
  const upload=(selector,filename,buffer)=>p.locator(selector).setInputFiles({name:filename,mimeType:mime,buffer});
  await p.goto(origin+"/validar-nomina-excel/");
  const first='input[aria-label="Seleccionar archivo A"]',second='input[aria-label="Seleccionar archivo B"]';
  await hydrate(first);
  await upload(first,"corrupt.xlsx",bad);
  await p.getByText("El archivo XLSX no tiene una estructura ZIP válida.",{exact:true}).waitFor();
  await upload(first,"valid-a.xlsx",a);
  await p.getByText("valid-a.xlsx",{exact:true}).waitFor();
  await upload(second,"valid-b.xlsx",b);
  await p.getByText("valid-b.xlsx",{exact:true}).waitFor();
  await p.locator("#numeric-format-A").selectOption("decimal-dot");
  await p.locator("#numeric-format-B").selectOption("decimal-dot");
  await p.getByRole("button",{name:"Comparar archivos",exact:true}).click();
  const totals=p.locator(".control-totals");await totals.waitFor();
  assert(/10[,.]00/.test(await totals.innerText()));
  const [d]=await Promise.all([p.waitForEvent("download"),p.getByRole("button",{name:"Exportar informe XLSX"}).click()]);
  assert.equal(await d.failure(),null);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await p.screenshot({path:out+"/"+name+"-compare.png",fullPage:true});
  await p.goto(origin+"/mx/factor-de-integracion-imss/");
  await hydrate("#archivo");
  await upload("#archivo","corrupt.xlsx",bad);
  await p.getByText("El archivo XLSX no tiene una estructura ZIP válida.",{exact:true}).waitFor();
  await upload("#archivo","imss.xlsx",imss);
  await p.getByLabel("Resumen de resultados").waitFor();
  assert((await p.getByLabel("Resumen de resultados").innerText()).includes("5 filas"));
  const [csv]=await Promise.all([p.waitForEvent("download"),p.getByRole("button",{name:"Exportar revisión CSV"}).click()]);
  assert.equal(await csv.failure(),null);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await p.screenshot({path:out+"/"+name+"-imss.png",fullPage:true});
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  results.push({name,compare:"valid workbook, invalid rejected, XLSX report",imss:"valid workbook, invalid rejected, CSV report"});
  console.log("LEGACY_XLSX_PASS",name);await c.close();
 }
 await writeFile(out+"/results.json",JSON.stringify(results,null,2));
}finally{await browser?.close();server.kill();}
