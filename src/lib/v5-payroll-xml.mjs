import {SaxesParser} from "saxes";
// Parse actual XML attributes (including character references), not lexical
// regex matches. Narrow literal-template policy; not a general OOXML reader.
const decoder=new TextDecoder("utf-8",{fatal:true});
const fail=()=>{throw Error("Estructura XML de plantilla no admitida.");};
const sheetName=/^xl\/worksheets\/sheet\d+\.xml$/;
const active=new Set(["f","formula","formula1","formula2","mergeCells","mergeCell","hyperlinks","hyperlink","drawing","legacyDrawing","legacyDrawingHF","oleObjects","oleObject","controls","control","tableParts","tablePart","dataValidations","dataValidation","conditionalFormatting","extLst","externalReferences","externalReference","definedNames","definedName","pivotTableParts","pivotTablePart","sheetProtection","protectedRanges","picture"]);
const relTargets=/^(?:\/?xl\/(?:workbook\.xml|(?:styles|sharedStrings)\.xml|theme\/theme\d+\.xml|worksheets\/sheet\d+\.xml)|(?:styles|sharedStrings)\.xml|theme\/theme\d+\.xml|worksheets\/sheet\d+\.xml|\/?docProps\/(?:core|app|custom)\.xml)$/;
const plain=(tag,key)=>tag.attributes[key]?.value;
function positiveInt(v,max){if(typeof v!=="string"||!/^[1-9]\d{0,8}$/.test(v)||Number(v)>max)fail();return Number(v);}
function coord(v,limits){const m=typeof v==="string"&&/^([A-Z]{1,3})([1-9]\d{0,7})$/.exec(v);if(!m)fail();let col=0;for(const c of m[1])col=col*26+c.charCodeAt(0)-64;const row=positiveInt(m[2],limits.rows+1);if(col>limits.columns)fail();return {col,row};}
export function checkPayrollXml(name,bytes,limits){
 const text=decoder.decode(bytes);
 const sheet=sheetName.test(name),shared=name==="xl/sharedStrings.xml",styles=name==="xl/styles.xml",workbook=name==="xl/workbook.xml",rels=name.endsWith(".rels");
 const p=new SaxesParser({xmlns:true});
 let depth=0,elements=0,rows=0,cells=0,strings=0,styleCount=0,sheets=0,activeRow=0,lastRow=0,lastCol=0,textDepth=0,textChars=0;
 p.on("error",()=>fail());p.on("doctype",()=>fail());p.on("processinginstruction",()=>fail());
 p.on("opentag",tag=>{
  const key=tag.local;
  if(++depth>64||++elements>1600000||Object.keys(tag.attributes).length>64)fail();
  for(const attr of Object.values(tag.attributes)){
   if(attr.local==="TargetMode"&&attr.value.toLowerCase()==="external")fail();
   if(name==="[Content_Types].xml"&&attr.local==="ContentType"&&/macroEnabled|vbaProject|externalLink/i.test(attr.value))fail();
  }
  if((sheet||workbook)&&active.has(key))fail();
  if(rels&&key==="Relationship"){
   const target=plain(tag,"Target");
   if(!relTargets.test(target??"")||plain(tag,"TargetMode")&&plain(tag,"TargetMode")!=="Internal")fail();
  }
  if(workbook&&key==="sheet"){
   if(++sheets>4||!["visible",undefined].includes(plain(tag,"state")))fail();
  }
  if(sheet){
   if(key==="row"){
    const row=positiveInt(plain(tag,"r"),limits.rows+1);
    if(activeRow||row<=lastRow||++rows>limits.rows+1)fail();
    activeRow=lastRow=row;lastCol=0;
   }else if(key==="c"){
    const r=coord(plain(tag,"r"),limits);
    if(!activeRow||r.row!==activeRow||r.col<=lastCol||++cells>(limits.rows+1)*limits.columns)fail();
    lastCol=r.col;
    const s=plain(tag,"s");if(s!==undefined&&(!/^\d{1,5}$/.test(s)||Number(s)>2048))fail();
   }else if(key==="col"){
    const lo=positiveInt(plain(tag,"min"),limits.columns),hi=positiveInt(plain(tag,"max"),limits.columns);if(lo>hi)fail();
   }else if(key==="dimension"||key==="autoFilter"){
    const refs=(plain(tag,"ref")??"").split(":");if(!refs.length||refs.length>2)fail();
    for(const ref of refs)coord(ref,limits);
   }
  }
  if(shared&&key==="si"&&++strings>(limits.rows+1)*limits.columns+1024)fail();
  if(styles&&["xf","numFmt","font","fill","border","dxf","cellStyle"].includes(key)&&++styleCount>2048)fail();
  if((sheet||shared)&&key==="t"){if(textDepth)fail();textDepth=depth;textChars=0;}
 });
 function countText(value){if(textDepth&&(textChars+=value.length)>limits.cellChars)fail();}
 p.on("text",countText);p.on("cdata",countText);
 p.on("closetag",tag=>{if(depth===textDepth)textDepth=0;if(sheet&&tag.local==="row")activeRow=0;depth--;});
 p.write(text).close();
 if(depth!==0||sheet&&activeRow)fail();
}
