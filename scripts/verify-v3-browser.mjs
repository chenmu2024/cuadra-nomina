import manifest from "../src/config/v3-tool-rules.json" with {type:"json"};
import assert from "node:assert/strict";
import {mkdir,readFile,writeFile} from "node:fs/promises";
import {createRequire} from "node:module";
import {spawn} from "node:child_process";
import ExcelJS from "exceljs";
const {Workbook}=ExcelJS;
import {TEMPLATE_HEADERS} from "../src/lib/v3-payroll-template.mjs";
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.V3_PLAYWRIGHT_MODULE||"playwright-core");
const origin="http://127.0.0.1:4397",publicOrigin="http://127.0.0.1:4398",out="qa-v3-browser";
await mkdir(out,{recursive:true});
const server=spawn(process.execPath,["node_modules/.bin/astro","dev","--host","127.0.0.1","--port","4397"],{stdio:"inherit"});
const production=spawn(process.execPath,["node_modules/.bin/astro","preview","--host","127.0.0.1","--port","4398"],{stdio:"inherit"});
const results=[];let browser,activePage,activeViewport,activeTool;
const values=["0001","2026-12-01","2026-12-15","1000","40","40","10","0","900"];
const expected={MX01:"1500.00",MX02:"7500.00",MX03:"13189.19",MX04:"800.00",MX05:"8561.64",CO01:"3500.00",CO02:"5088000.00",CO03:"1200000.00",CO04:"1200000.00",CO06:"1200000.00",CO07:"5000000.00"};
async function ready(){
 for(let i=0;i<120;i++){try{const r=await fetch(origin+"/__v3-preview/");if(r.ok&&(await fetch(publicOrigin+"/")).ok)return;}catch{}await new Promise(r=>setTimeout(r,500));}
 throw Error("Astro preview not ready");
}
async function download(page,button){
 const [d]=await Promise.all([page.waitForEvent("download",{timeout:90000}),button.click()]);
 const filename=await d.path();assert(filename);return new Uint8Array(await readFile(filename));
}
try{
 await ready();browser=await chromium.launch({headless:true});
 for(const [name,width,height] of [["desktop",1440,900],["mobile",390,844]]){
  const context=await browser.newContext({viewport:{width,height},acceptDownloads:true});
  const page=await context.newPage(),errors=[],network=[];
  activePage=page;activeViewport=name;activeTool="initial";
  page.on("pageerror",e=>{errors.push(e.message);console.error("Browser page error:",e.message);});
  page.on("console",m=>{if(m.type()==="error")console.error("Browser console:",m.text());});
  context.on("request",r=>{if(!r.url().startsWith(origin+"/")&&!r.url().startsWith(publicOrigin+"/")&&!r.url().startsWith("blob:")||!["GET","HEAD"].includes(r.method()))network.push({url:r.url(),method:r.method()});});
  await page.goto(origin+"/__v3-preview/");
  await page.locator('.v3-workbench[data-preview-ready="true"]').waitFor({state:"visible",timeout:60000});
  const select=page.locator("#v3-tool-select");
  await select.waitFor({state:"visible",timeout:30000});
  await page.waitForFunction(()=>document.querySelector("#v3-tool-select")?.options.length===12,{},{timeout:30000});
  assert.equal(await select.locator("option").count(),12);
  for(const [id,amount] of Object.entries(expected)){
   activeTool=id;
   console.log("Testing",name,id);
   await select.selectOption(id);
   const confirm=page.getByRole("checkbox"),button=page.getByRole("button",{name:"Calcular prueba"});
   assert(await button.isDisabled());
   await confirm.check();await button.click();
   const result=page.locator(".v3-workbench .v3-grid").first().locator(".v3-panel").last();
   await result.locator("dl").first().waitFor();
   assert((await result.innerText()).includes(amount),id+" incorrect result");
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id+" viewport overflow");
   await page.screenshot({path:out+"/"+name+"-"+id+".png",fullPage:true});
   await page.getByRole("button",{name:"Restablecer ejemplo"}).click();
   assert(await button.isDisabled());
   assert.equal(await result.locator("dl").count(),0);
   results.push({viewport:name,tool:id,calculation:"passed",reset:"passed",overflow:"none"});
  }
  await select.selectOption("MX01");
  await page.getByLabel("Base diaria confirmada",{exact:true}).fill("x");
  await page.getByRole("checkbox").check();await page.getByRole("button",{name:"Calcular prueba"}).click();
  await page.getByRole("alert").waitFor();assert.equal(await page.locator(".v3-workbench .v3-grid").first().locator(".v3-panel").last().locator("dl").count(),0);
  activeTool="CO05";console.log("Testing",name,"CO05");
  await select.selectOption("CO05");
  const template=await download(page,page.getByRole("button",{name:"Descargar plantilla XLSX"}));
  const w=new Workbook();await w.xlsx.load(template);const s=w.getWorksheet("Nómina");assert.equal(s.getCell("A1").value,"ID empleado");s.addRow(values);
  await page.locator("input[type=file]").setInputFiles({name:"synthetic.xlsx",mimeType:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",buffer:Buffer.from(await w.xlsx.writeBuffer())});
  await page.getByRole("button",{name:"Importar y revisar"}).click();
  await page.getByRole("heading",{name:"Resumen de revisión · COP"}).waitFor({timeout:90000});
  assert((await page.locator(".v3-table").innerText()).includes("0001"));assert((await page.locator(".v3-table").innerText()).includes("910.00"));
  const report=await download(page,page.getByRole("button",{name:"Exportar revisión XLSX"}));
  const rep=new Workbook();await rep.xlsx.load(report);assert.equal(rep.getWorksheet("Revisión").getCell("F2").value,"910.00");
  await page.screenshot({path:out+"/"+name+"-CO05.png",fullPage:true});
  const csv=Buffer.from([TEMPLATE_HEADERS.join(","),values.join(",")].join("\n"));
  await page.locator("input[type=file]").setInputFiles({name:"synthetic.csv",mimeType:"text/csv",buffer:csv});
  await page.getByRole("button",{name:"Importar y revisar"}).click();
  await page.getByRole("heading",{name:"Resumen de revisión · COP"}).waitFor({timeout:90000});
  await page.locator("input[type=file]").setInputFiles({name:"bad.csv",mimeType:"text/csv",buffer:Buffer.from("invalid,header\n1,2")});
  await page.getByRole("button",{name:"Importar y revisar"}).click();
  await page.getByRole("alert").waitFor({timeout:90000});
  assert.equal(await page.getByRole("button",{name:"Exportar revisión XLSX"}).count(),0);
  if(name==="desktop"){
   activeTool="CO05-capacity";
   const evidence={rows:20000,viewport:name};
   for(let n=2;n<=20000;n++)s.addRow([String(n).padStart(5,"0"),...values.slice(1)]);
   const bytes=Buffer.from(await w.xlsx.writeBuffer());
   evidence.xlsxBytes=bytes.length;
   assert(bytes.length<=10*1024*1024);
   await page.locator("input[type=file]").setInputFiles({name:"capacity.xlsx",mimeType:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",buffer:bytes});
   let started=Date.now();
   await page.getByRole("button",{name:"Importar y revisar"}).click();
   await page.getByRole("heading",{name:"Resumen de revisión · COP"}).waitFor({timeout:65000});
   evidence.xlsxImportMs=Date.now()-started;
   assert((await page.locator(".v3-workbench").innerText()).includes("20000 registros"));
   assert((await page.locator(".v3-workbench").innerText()).includes("18200000.00"));
   assert((await page.locator(".v3-workbench").innerText()).includes("200000.00"));
   started=Date.now();
   const fullReport=await download(page,page.getByRole("button",{name:"Exportar revisión XLSX"}));
   evidence.xlsxExportMs=Date.now()-started;evidence.reportBytes=fullReport.length;
   const checked=new Workbook();await checked.xlsx.load(fullReport);
   assert.equal(checked.getWorksheet("Revisión").rowCount,20001);
   assert.equal(checked.getWorksheet("Revisión").getCell("A20001").value,"20000");
   assert.equal(checked.getWorksheet("Revisión").getCell("F20001").value,"910.00");
   assert.equal(checked.getWorksheet("Resumen").getCell("B4").value,"200000.00");
   const lines=[TEMPLATE_HEADERS.join(","),...Array.from({length:20000},(_,i)=>[String(i+1).padStart(5,"0"),...values.slice(1)].join(","))];
   const csvMax=Buffer.from(lines.join("\n"));evidence.csvBytes=csvMax.length;
   await page.locator("input[type=file]").setInputFiles({name:"capacity.csv",mimeType:"text/csv",buffer:csvMax});
   started=Date.now();await page.getByRole("button",{name:"Importar y revisar"}).click();
   await page.getByRole("heading",{name:"Resumen de revisión · COP"}).waitFor({timeout:65000});
   evidence.csvImportMs=Date.now()-started;
   assert((await page.locator(".v3-workbench").innerText()).includes("20000 registros"));
   assert((await page.locator(".v3-workbench").innerText()).includes("18200000.00"));
   await page.locator("input[type=file]").setInputFiles({name:"over-limit.csv",mimeType:"text/csv",buffer:Buffer.from(lines.concat([["20001",...values.slice(1)].join(",")]).join("\n"))});
   await page.getByRole("button",{name:"Importar y revisar"}).click();
   await page.getByRole("alert").waitFor({timeout:65000});
   assert.equal(await page.getByRole("button",{name:"Exportar revisión XLSX"}).count(),0);
   evidence.overLimitRejected=true;
   await writeFile(out+"/capacity.json",JSON.stringify(evidence,null,2));
   console.log("CO05 capacity:",JSON.stringify(evidence));
  }
  await page.getByRole("button",{name:"Limpiar / cancelar"}).click();
  assert(await page.getByRole("button",{name:"Importar y revisar"}).isDisabled());
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.goto(origin+"/__v3-preview/catalogo/");
  assert.equal(await page.locator("main h1").count(),1);
  assert.equal(await page.locator('meta[name="robots"]').getAttribute("content"),"noindex, nofollow");
  const hubLinks=await page.locator('main .v5-directory article h3 a').evaluateAll(links=>links.map(a=>a.getAttribute("href")));
  assert.deepEqual(hubLinks.sort(),manifest.tools.map(t=>"/__v3-preview/"+t.country+"/"+t.slug+"/").sort());
  if(name==="mobile"){
   const toggle=page.locator(".nav-toggle");await toggle.click();assert.equal(await toggle.getAttribute("aria-expanded"),"true");
   await page.keyboard.press("Escape");assert.equal(await toggle.getAttribute("aria-expanded"),"false");
  }
  await page.screenshot({path:out+"/"+name+"-catalog.png",fullPage:true});
  for(const tool of manifest.tools){
   activeTool="page-"+tool.id;console.log("Testing individual page",name,tool.id);
   const url=origin+"/__v3-preview/"+tool.country+"/"+tool.slug+"/";
   await page.goto(url);
   await page.locator('.v3-workbench[data-preview-ready="true"]').waitFor({state:"visible",timeout:60000});
   assert.equal(await page.evaluate(()=>document.querySelectorAll("h1").length),1,"Document must have one H1");
   assert.equal(await page.locator("main h1").count(),1,"Main must have one H1");
   assert.equal(await page.locator('meta[name="robots"]').getAttribute("content"),"noindex, nofollow");
   assert.equal(await page.locator("#v3-tool-select").count(),0);
   assert.equal(await page.locator("#primary-navigation").count(),1);
   assert.equal(await page.locator("body").getAttribute("data-disable-analytics"),"true");
   assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"),"https://cuadranomina.com/__v3-preview/"+tool.country+"/"+tool.slug+"/");
   assert((await page.locator('script[type="application/ld+json"]').first().innerText()).includes('"@type":"WebApplication"'));
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),tool.id+" individual page overflow");
   // Capture the actual initial viewport, before clicks/scrolling.
   await page.evaluate(()=>{document.activeElement?.blur();window.scrollTo({top:0,behavior:"instant"});});
   await page.waitForFunction(()=>window.scrollY===0);
   const geometry=await page.evaluate(()=>{
    const h=document.querySelector(".site-header"),main=document.querySelector(".v3-workbench");
    const field=main.querySelector('input:not([type="checkbox"]),select,button');
    const r=field.getBoundingClientRect(),hr=h.getBoundingClientRect();
    return {firstControlTop:Math.round(r.top),firstControlBottom:Math.round(r.bottom),headerTop:Math.round(hr.top),headerBottom:Math.round(hr.bottom),viewportHeight:innerHeight};
   });
   assert(geometry.headerTop>=-1&&geometry.headerTop<=1,tool.id+" header position");
   assert(geometry.firstControlTop>=geometry.headerBottom&&geometry.firstControlBottom<=height,tool.id+" first control below viewport: "+JSON.stringify(geometry));
   await page.screenshot({path:out+"/"+name+"-first-"+tool.id+".png",fullPage:false});
   if(tool.id!=="CO05"){
    const scope=page.locator(".v6-scope details").first();
    assert.equal(await scope.getAttribute("open"),null);
    await scope.locator("summary").click();assert.notEqual(await scope.getAttribute("open"),null);
    await scope.locator("summary").click();
   }
   results.push({viewport:name,tool:tool.id,firstViewport:geometry});

   assert((await page.locator(".v4-editorial a").count())>=2);
   assert((await page.locator(".v4-faq details").count())>=2);
   await page.locator(".v4-faq summary").first().click();assert(await page.locator(".v4-faq details").first().getAttribute("open")!==null);
   if(tool.id!=="CO05"){
    const form=page.locator(".v3-grid").first();await form.getByRole("checkbox").check();await form.getByRole("button",{name:"Calcular prueba"}).click();
    await form.locator(".v4-primary-result").waitFor();assert((await form.locator(".v3-panel").last().innerText()).includes(expected[tool.id]));
   }else{
    const bytes=await download(page,page.getByRole("button",{name:"Descargar plantilla XLSX"}));const wb=new Workbook();await wb.xlsx.load(bytes);assert(wb.getWorksheet("Nómina"));
   }
   if(["MX01","MX02","MX05"].includes(tool.id)){
    const names={MX01:"Prima vacacional exenta y gravada",MX02:"Aguinaldo exento e ISR estimado",MX05:"Indemnización y prima de antigüedad confirmadas"};
    const amounts={MX01:"1759.65",MX02:"3519.30",MX05:"114585.28"};
    const extra=page.locator(".v3-panel").filter({has:page.getByRole("heading",{name:names[tool.id],exact:true})});await extra.getByRole("checkbox").check();await extra.getByRole("button",{name:"Calcular",exact:true}).click();await extra.locator("dl").first().waitFor();assert((await extra.innerText()).includes(amounts[tool.id]));
    if(tool.id==="MX02"){await extra.locator('select[data-field="method"]').selectOption("optional-174");await extra.getByRole("checkbox").check();await extra.getByRole("button",{name:"Calcular",exact:true}).click();await extra.locator("dl").first().waitFor();assert((await extra.innerText()).includes("713.32"));assert((await extra.innerText()).includes("RLISR 174"));}
   }
   if(["MX01","MX02","MX04","MX05"].includes(tool.id)){
    const checks={MX01:[["Prima proporcional al terminar el empleo","756.16"],["Prima vacacional con salario variable","1500.00"]],MX02:[["Aguinaldo con salario variable","7500.00"]],MX04:[["Pago por día de descanso trabajado","1125.00"]],MX05:[["Exención e ISR estimado de pagos por separación","47210.50"]]};
    for(const [heading,amount] of checks[tool.id]){
     const panel=page.locator(".v3-panel").filter({has:page.getByRole("heading",{name:heading,exact:true})});await panel.getByRole("checkbox").check();await panel.getByRole("button",{name:"Calcular",exact:true}).click();await panel.locator("dl").first().waitFor();assert((await panel.innerText()).includes(amount));
    }
   }
   if(tool.id==="CO02"){
    const form=page.locator(".v3-grid").first();
    await form.getByRole("combobox").filter({has:page.locator('option[value="confirmed-art64"]')}).selectOption("confirmed-art64");
    await form.getByRole("checkbox").check();await form.getByRole("button",{name:"Calcular prueba"}).click();
    await form.locator(".v4-primary-result").waitFor();assert((await form.locator(".v4-primary-result").innerText()).includes("8088000.00"));
   }
   if(tool.id==="CO03"){
    const deposit=page.locator(".v3-panel").filter({has:page.getByRole("heading",{name:"Consignación anticipada mensual de cesantías",exact:true})});await deposit.getByRole("checkbox").check();await deposit.getByRole("button",{name:"Calcular",exact:true}).click();await deposit.locator("dl").first().waitFor();assert((await deposit.innerText()).includes("216580.00"));
   }
   if(tool.id==="CO01"){
    const table=page.locator(".v3-panel").filter({has:page.getByRole("heading",{name:"Tabla de horas extras y recargos 2026"})});await table.getByRole("checkbox").check();await table.getByRole("button",{name:"Calcular",exact:true}).click();await table.locator("dl").first().waitFor();assert((await table.innerText()).includes("26500.00"));
   }
   if(["CO03","CO04","CO06"].includes(tool.id)){
    const names={CO03:"Cesantías con salario variable",CO04:"Prima con salario variable",CO06:"Salario variable durante vacaciones"};
    const amounts={CO03:"1300000.00",CO04:"1300000.00",CO06:"1200000.00"};
    const variable=page.locator(".v3-panel").filter({has:page.getByRole("heading",{name:names[tool.id],exact:true})});await variable.getByRole("checkbox").check();await variable.getByRole("button",{name:"Calcular",exact:true}).click();await variable.locator("dl").first().waitFor();assert((await variable.innerText()).includes(amounts[tool.id]));
   }
   if(tool.id==="MX03"){
    const short=page.locator(".v3-panel").filter({has:page.getByRole("heading",{name:"Nómina por períodos de 7, 10 o 15 días",exact:true})});await short.getByRole("checkbox").check();await short.getByRole("button",{name:"Calcular",exact:true}).click();await short.locator("dl").first().waitFor();assert((await short.innerText()).includes("6590.14"));
    const daily=page.locator(".v3-panel").filter({has:page.getByRole("heading",{name:"Conversión de salario diario"})});await daily.getByRole("checkbox").check();await daily.getByRole("button",{name:"Calcular",exact:true}).click();await daily.locator("dl").first().waitFor();assert((await daily.innerText()).includes("500.00"));
    const extras=page.locator(".v3-panel").filter({has:page.getByRole("heading",{name:"Sueldo neto a bruto (deducciones fijas)"})});
    await extras.getByRole("checkbox").check();await extras.getByRole("button",{name:"Calcular",exact:true}).click();await extras.locator("dl").first().waitFor();
    assert((await extras.innerText()).includes("15000.00"));
    const sbc=page.locator(".v3-panel").filter({has:page.getByRole("heading",{name:"Estimación de SBC con factor de integración"})});
    await sbc.getByRole("checkbox").check();await sbc.getByRole("button",{name:"Calcular",exact:true}).click();await sbc.locator("dl").first().waitFor();assert((await sbc.innerText()).includes("524.65"));
   }
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),tool.id+" calculated page overflow");
   await page.evaluate(()=>{document.activeElement?.blur();window.scrollTo({top:0,behavior:"instant"});});
   await page.waitForFunction(()=>window.scrollY===0);
   await page.screenshot({path:out+"/"+name+"-page-"+tool.id+".png",fullPage:true});
   results.push({viewport:name,tool:tool.id,individualPage:"passed",interaction:"passed",indexing:"blocked",overflow:"none"});
  }
  for(const tool of manifest.tools){
   activeTool="public-"+tool.id;
   const route="/"+tool.country+"/"+tool.slug+"/";
   const response=await page.goto(publicOrigin+route);
   assert.equal(response.status(),200,tool.id+" built route");
   await page.locator('.v3-workbench[data-preview-ready="true"][data-reviewed-mode="true"]').waitFor({timeout:60000});
   assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"),"https://cuadranomina.com"+route);
   assert(!(await page.locator('meta[name="robots"]').getAttribute("content")).includes("noindex"));
   assert.equal(await page.locator("h1").count(),1);
   assert.equal(await page.locator('a[href^="/__v3-"]').count(),0);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),tool.id+" public overflow");
   await page.screenshot({path:out+"/"+name+"-public-first-"+tool.id+".png",fullPage:false});
   if(tool.id==="CO05"){
    const panel=page.locator(".v3-workbench .v3-panel").first();
    await panel.getByRole("checkbox").check();
    const bytes=await download(page,panel.getByRole("button",{name:"Descargar plantilla XLSX"}));
    const workbook=new Workbook();await workbook.xlsx.load(bytes);assert.equal(workbook.getWorksheet("Nómina").getCell("A1").value,"ID empleado");
    await panel.locator("input[type=file]").setInputFiles({name:"synthetic.csv",mimeType:"text/csv",buffer:Buffer.from([TEMPLATE_HEADERS.join(","),values.join(",")].join("\n"))});
    await panel.getByRole("button",{name:"Importar y revisar"}).click();
    await panel.getByRole("heading",{name:"Resumen de revisión · COP"}).waitFor({timeout:90000});
    assert((await panel.locator(".v3-table").innerText()).includes("910.00"));
    const report=await download(page,panel.getByRole("button",{name:"Exportar revisión XLSX"}));const w2=new Workbook();await w2.xlsx.load(report);assert.equal(w2.getWorksheet("Revisión").getCell("F2").value,"910.00");
   }else{
    const form=page.locator(".v3-workbench .v3-grid").first();
    await form.getByRole("checkbox").check();await form.getByRole("button",{name:"Calcular",exact:true}).click();
    await form.locator(".v4-primary-result").waitFor();
    assert((await form.locator(".v4-primary-result").innerText()).includes(expected[tool.id]),tool.id+" reviewed primary");
    for(const panel of await page.locator(".v3-workbench .v3-panel").filter({has:page.getByRole("button",{name:"Calcular",exact:true})}).all()){
     if(await panel.locator(".v3-fields").count()===0||await panel.locator('button[type="submit"]').count()>0)continue;
     await panel.getByRole("checkbox").check();await panel.getByRole("button",{name:"Calcular",exact:true}).click();
     await panel.locator("dl").first().waitFor();assert.equal(await panel.getByRole("alert").count(),0);
    }
   }
   results.push({viewport:name,tool:tool.id,publicBuild:"passed",reviewedMode:"calculated",canonical:"passed",overflow:"none"});
  }
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  results.push({viewport:name,tool:"CO05",xlsx:"passed",csv:"passed",invalidFile:"passed",download:"passed",unexpectedNetworkRequests:network.length,pageErrors:errors.length});
  await context.close();
 }
 await writeFile(out+"/results.json",JSON.stringify({status:"passed",results},null,2));
 console.log("Browser checks passed:",results.length);
}catch(e){
 if(activePage) {
  try{await activePage.screenshot({path:out+"/failure-"+activeViewport+"-"+activeTool+".png",fullPage:true});}catch{}
  try{await writeFile(out+"/failure-page.txt",(await activePage.locator("body").innerText({timeout:3000})).slice(0,16000));}catch{}
 }
 await writeFile(out+"/results.json",JSON.stringify({status:"failed",viewport:activeViewport,tool:activeTool,error:String(e),results},null,2));throw e;
}
finally{await browser?.close();server.kill();production.kill();}
