export type Technique={code:string;name:string;score:number;model_score:number;origin:string;confidence:string;explanation:string;advice:string;evidence:{start:number;end:number;text:string}[]}
export type Block={id:string;text:string;bbox:[number,number,number,number];kind:string;ocr_confidence:number;attention:number;strength:number;contribution:number;techniques:Technique[]}
export type Scan={width:number;height:number;awmi:number;blocks:Block[];heatmap:string;top_blocks:string[];counts:Record<string,number>;warnings:string[];timings_ms:Record<string,number>}
export type Source={title:string;url:string;snippet:string;author?:string;date?:string;provider?:string;source_type?:string;evidence?:{coverage:number;shared_terms:string[];claim_numbers:string[];source_numbers:string[];matching_numbers:string[];note:string}}
export type Check={origin?:{url?:string;title?:string;author?:string;date?:string;note:string};advertising_review?:{kind:string;quote:string;question:string;requirements:string;provided_hint:boolean}[];claim:string;mode:string;verdict:string;explanation:string;sources:Source[];comparison:{a:number;b:number;relation:string;overlap:number;shared_terms:string[];numbers_a:string[];numbers_b:string[];quote_a:string;quote_b:string}[];search_used:boolean;provider_errors:string[];warnings:string[]}
export type Conditions={mode:string;categories:{code:string;title:string;found:boolean;quotes:{quote:string;match:string;ref?:string;url?:string}[]}[];found_count:number;note:string}
const BASE="/api/v1";
export async function api<T>(path:string,body?:unknown):Promise<T>{
 const raw=body instanceof Blob||body instanceof FormData;
 let r:Response;
 try{r=await fetch(BASE+path,{method:body===undefined?"GET":"POST",headers:body!==undefined&&!raw?{"Content-Type":"application/json"}:raw&&body instanceof Blob?{"Content-Type":body.type||"application/octet-stream"}:{},body:body===undefined?undefined:raw?body as BodyInit:JSON.stringify(body),signal:AbortSignal.timeout(60000)});}
 catch{throw new Error("Сервер недоступен или запрос занял слишком много времени. Проверьте запуск.");}
 if(!r.ok){const e=await r.json().catch(()=>({}));throw new Error(typeof e.detail==='string'?e.detail:"Не удалось выполнить запрос ("+r.status+").");}
 return r.json();
}
export const verdicts:Record<string,string>={supported:"Подтверждается в указанном источнике",contradicted:"Расходится с указанным источником",partially_supported:"Частично подтверждается",unverified:"Недостаточно данных"};
