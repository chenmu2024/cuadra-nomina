import React from "react";
import {LABELS} from "./v3-labels.mjs";
const label=k=>LABELS[k]??k;
export default function Result({value,approved=false}){
 if(value===null||value===undefined)return null;
 if(Array.isArray(value))return <div>{value.map((v,i)=><Result key={i} value={v} approved={approved}/>)}</div>;
 if(typeof value==="object")return <dl className="v3-results">{Object.entries(value).filter(([k])=>k!=="status").map(([k,v])=><React.Fragment key={k}><dt>{label(k)}</dt><dd>{typeof v==="object"?<Result value={v} approved={approved}/>:typeof v==="boolean"?v?"Sí":"No":k==="reviewStatus"&&approved&&typeof v==="string"?v.replace(/Cálculo candidato bruto; no aprobado para publicación\./g,"Estimación bruta de alcance revisado.").replace(/No aprobado para publicación\./g,"Revisión interna de alcance limitado.").replace(/Candidato|candidato|Candidata|candidata/g,"Estimación").replace(/pendiente contraste SUA/g,"sin contraste directo con SUA"):label(v)}</dd></React.Fragment>)}</dl>;
 return <span>{String(value)}</span>;
}
