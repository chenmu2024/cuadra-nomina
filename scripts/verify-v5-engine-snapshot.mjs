import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import path from "node:path";
import snapshot from "../src/config/v5-engine-snapshot.json" with {type:"json"};
export async function verifyEngineSnapshot(root){
 const errors=[];
 for(const [file,expected] of Object.entries(snapshot.files)){
  try{
   const bytes=await readFile(path.join(root,file));
   const actual=createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
   if(actual!==expected)errors.push("Motor modificado desde revisión candidata: "+file);
  }catch{errors.push("Falta archivo de revisión candidata: "+file);}
 }
 return errors;
}
