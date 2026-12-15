import {TEMPLATE_HEADERS,rowsFromLiteralCells,reconcilePayrollDraft} from "./v3-payroll-template.mjs";

// Conservative limits for the narrow payroll-template format, not a general Excel reader.
export const IMPORT_LIMITS=Object.freeze({fileBytes:10*1024*1024,expandedBytes:32*1024*1024,entryBytes:16*1024*1024,entries:64,rows:20000,columns:9,cellChars:256});
const L=IMPORT_LIMITS;
const fail=message=>{throw new Error(message)};
const decoder=new TextDecoder("utf-8",{fatal:true});
const xmlName=/^(?:\[Content_Types\]\.xml|_rels\/\.rels|docProps\/(?:core|app|custom)\.xml|xl\/(?:workbook|styles|sharedStrings)\.xml|xl\/_rels\/workbook\.xml\.rels|xl\/theme\/theme\d+\.xml|xl\/worksheets\/sheet\d+\.xml)$/;
function bytesOf(buffer){
 if(!(buffer instanceof ArrayBuffer)&&!(buffer instanceof Uint8Array))fail("Archivo inválido.");
 const b=buffer instanceof Uint8Array?buffer:new Uint8Array(buffer);
 if(!b.length||b.length>L.fileBytes)fail("Tamaño de archivo no admitido.");
 return b;
}
function crc32(data){
 let crc=0xffffffff;
 for(const b of data){crc^=b;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
 return (crc^0xffffffff)>>>0;
}
async function expand(method,data,expected){
 if(method===0){if(data.length!==expected)fail("Tamaño ZIP incoherente.");return data;}
 if(method!==8||typeof DecompressionStream==="undefined")fail("Compresión no admitida en este navegador.");
 const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
 const parts=[];let size=0;
 try{
  while(true){
   const {done,value}=await reader.read();if(done)break;
   size+=value.length;
   if(size>expected||size>L.entryBytes){await reader.cancel();fail("Expansión ZIP superior al límite.");}
   parts.push(value);
  }
 }finally{reader.releaseLock();}
 if(size!==expected)fail("Tamaño descomprimido incoherente.");
 const result=new Uint8Array(size);let offset=0;
 for(const part of parts){result.set(part,offset);offset+=part.length;}
 return result;
}
function checkXml(name,data){
 const xml=decoder.decode(data);
 // XLSX generated here uses ordinary UTF-8 OOXML. Reject active/unsupported parts.
 if(/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(xml)||/\bTargetMode\s*=\s*["']External["']/i.test(xml)||
    /macroEnabled|vbaProject|externalLink/i.test(xml)&&name==="[Content_Types].xml")fail("Contenido XML no admitido.");
 if(/^xl\/worksheets\//.test(name)){
  const rows=xml.match(/<(?:[\w.-]+:)?row(?:\s|\/?>)/g)??[];
  const cells=xml.match(/<(?:[\w.-]+:)?c(?:\s|\/?>)/g)??[];
  if(rows.length>L.rows+1||cells.length>(L.rows+1)*32)fail("Hoja demasiado grande.");
  // Reject extreme sparse coordinates before handing the file to ExcelJS.
  for(const match of xml.matchAll(/<(?:[\w.-]+:)?(?:row|c)\s[^>]*?\br\s*=\s*["']([A-Z]*)(\d+)["']/g)){
   let col=0;for(const ch of match[1])col=col*26+ch.charCodeAt(0)-64;
   if(Number(match[2])>L.rows+1||col>32)fail("Coordenada de hoja fuera de límite.");
  }
 }
}
export async function inspectPayrollXlsx(buffer){
 const b=bytesOf(buffer),v=new DataView(b.buffer,b.byteOffset,b.byteLength);
 const bounds=(o,n)=>{if(!Number.isSafeInteger(o)||!Number.isSafeInteger(n)||o<0||n<0||o+n>b.length)fail("ZIP truncado.");};
 const u16=o=>{bounds(o,2);return v.getUint16(o,true);},u32=o=>{bounds(o,4);return v.getUint32(o,true);};
 if(b.length<22)fail("ZIP inválido.");
 let e=-1;
 for(let i=b.length-22;i>=Math.max(0,b.length-65557);i--)if(u32(i)===0x06054b50&&i+22+u16(i+20)===b.length){e=i;break;}
 if(e<0||u16(e+4)||u16(e+6)||u16(e+8)!==u16(e+10))fail("ZIP dividido o inválido.");
 const count=u16(e+10),size=u32(e+12),offset=u32(e+16);
 if(!count||count>L.entries||offset+size!==e)fail("Directorio ZIP no admitido.");
 let p=offset,total=0;const entries=[],names=new Set();
 for(let i=0;i<count;i++){
  bounds(p,46);if(u32(p)!==0x02014b50)fail("Directorio ZIP inválido.");
  const flags=u16(p+8),method=u16(p+10),crc=u32(p+16),compressed=u32(p+20),expanded=u32(p+24),nl=u16(p+28),xl=u16(p+30),cl=u16(p+32),disk=u16(p+34),local=u32(p+42);
  bounds(p+46,nl+xl+cl);
  const name=decoder.decode(b.subarray(p+46,p+46+nl));
  p+=46+nl+xl+cl;
  if(p>e||disk||flags&~0x080e||![0,8].includes(method)||!nl||names.has(name))fail("Entrada ZIP no admitida.");
  names.add(name);
  const directory=/^(?:_rels|docProps|xl|xl\/_rels|xl\/theme|xl\/worksheets)\/$/.test(name);
  if(!directory&&!xmlName.test(name))fail("Parte XLSX no admitida: "+name.slice(0,80));
  if(directory&&(expanded!==0||compressed!==0))fail("Directorio ZIP inválido.");
  total+=expanded;
  if(expanded>L.entryBytes||total>L.expandedBytes)fail("Expansión XLSX superior al límite.");
  bounds(local,30);
  if(local>=offset||u32(local)!==0x04034b50||u16(local+6)!==flags||u16(local+8)!==method)fail("Cabecera ZIP incoherente.");
  const lnl=u16(local+26),lxl=u16(local+28),start=local+30+lnl+lxl;
  bounds(local+30,lnl+lxl);
  if(decoder.decode(b.subarray(local+30,local+30+lnl))!==name)fail("Nombre ZIP incoherente.");
  let end=start+compressed;bounds(start,compressed);
  if(flags&8){
   if(u32(end)===0x08074b50)end+=4;
   if(u32(end)!==crc||u32(end+4)!==compressed||u32(end+8)!==expanded)fail("Descriptor ZIP incoherente.");
   end+=12;
  }else if(u32(local+14)!==crc||u32(local+18)!==compressed||u32(local+22)!==expanded)fail("Tamaños ZIP incoherentes.");
  if(end>offset)fail("Entrada ZIP fuera de límites.");
  entries.push({name,method,crc,expanded,local,start,compressed,end,directory});
 }
 if(p!==e||!names.has("[Content_Types].xml")||!names.has("xl/workbook.xml")||!names.has("xl/worksheets/sheet1.xml"))fail("Estructura XLSX inválida.");
 entries.sort((a,b)=>a.local-b.local);let expected=0;
 for(const entry of entries){if(entry.local!==expected)fail("Entradas ZIP solapadas o datos ocultos.");expected=entry.end;}
 if(expected!==offset)fail("Datos ZIP no reconocidos.");
 const sheets=entries.filter(x=>/^xl\/worksheets\/sheet\d+\.xml$/.test(x.name));
 if(sheets.length>4)fail("Demasiadas hojas.");
 for(const entry of entries){
  if(entry.directory)continue;
  const content=await expand(entry.method,b.subarray(entry.start,entry.start+entry.compressed),entry.expanded);
  if(crc32(content)!==entry.crc)fail("CRC ZIP incorrecto.");
  checkXml(entry.name,content);
 }
 return {entries:entries.length,expandedBytes:total,sheets:sheets.length};
}
function literal(value){
 if(typeof value!=="string"||value.length>L.cellChars||/[\u0000-\u001f]/.test(value))fail("Celda no literal o demasiado larga.");
 return value;
}
export async function importPayrollXlsx(buffer){
 const b=bytesOf(buffer);await inspectPayrollXlsx(b);
 const excel=await import("exceljs");
 const Workbook=excel.Workbook??excel.default?.Workbook;
 if(typeof Workbook!=="function")throw new Error("No se pudo cargar ExcelJS.");
 const w=new Workbook();await w.xlsx.load(b);
 const sheet=w.getWorksheet("Nómina");
 if(!sheet||sheet.rowCount>L.rows+1||sheet.columnCount>L.columns)fail("Hoja Nómina no reconocida o demasiado grande.");
 const cells=[];
 for(let i=1;i<=sheet.rowCount;i++){
  const row=sheet.getRow(i),values=[];
  for(let j=1;j<=L.columns;j++)values.push(literal(row.getCell(j).value));
  cells.push(values);
 }
 return rowsFromLiteralCells(cells);
}
// Strict UTF-8 template CSV: explicit delimiter, bounded rows/cells, quotes
// only at field start, no formula objects, no silent coercion or missing values.
export function importPayrollCsv(buffer,delimiter=","){
 if(![",",";","\t"].includes(delimiter))fail("Separador CSV no admitido.");
 const text=decoder.decode(bytesOf(buffer)).replace(/^\uFEFF/,"");
 const rows=[];let row=[],field="",quoted=false,closed=false;
 const push=()=>{row.push(literal(field));field="";closed=false;if(row.length>L.columns)fail("Demasiadas columnas.");};
 const finish=()=>{push();rows.push(row);row=[];if(rows.length>L.rows+1)fail("Demasiadas filas.");};
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=c;}
  else if(c===delimiter)push();
  else if(c==="\r"||c==="\n"){if(c==="\r"&&text[i+1]==="\n")i++;finish();}
  else if(c==='"'){if(field||closed)fail("Comillas CSV inválidas.");quoted=true;}
  else{if(closed)fail("Texto después de comillas CSV.");field+=c;}
  if(field.length>L.cellChars)fail("Celda demasiado larga.");
 }
 if(quoted)fail("Comillas CSV sin cerrar.");
 if(field||row.length||closed)finish();
 return rowsFromLiteralCells(rows);
}
export async function importAndReconcilePayroll(buffer,{format,delimiter=","}={}){
 const rows=format==="xlsx"?await importPayrollXlsx(buffer):format==="csv"?importPayrollCsv(buffer,delimiter):fail("Formato no admitido.");
 return {rows,review:reconcilePayrollDraft(rows)};
}
