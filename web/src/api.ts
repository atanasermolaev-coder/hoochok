import {fetchWithTimeout} from "../../shared/network";
export type {Technique,Block,Scan,Source,Check,Conditions,UIRisk} from "../../shared/contracts";
const BASE="/api/v1";
export async function api<T>(path:string,body?:unknown):Promise<T>{
 const raw=body instanceof Blob||body instanceof FormData;
 let r:Response;
 try{r=await fetchWithTimeout(BASE+path,{method:body===undefined?"GET":"POST",headers:body!==undefined&&!raw?{"Content-Type":"application/json"}:raw&&body instanceof Blob?{"Content-Type":body.type||"application/octet-stream"}:{},body:body===undefined?undefined:raw?body as BodyInit:JSON.stringify(body)},60000);}
 catch{throw new Error("Сервер недоступен или запрос занял слишком много времени. Проверьте запуск.");}
 if(!r.ok){const e=await r.json().catch(()=>({}));throw new Error(typeof e.detail==='string'?e.detail:"Не удалось выполнить запрос ("+r.status+").");}
 return r.json();
}
export const verdicts:Record<string,string>={supported:"Фактчек: подтверждено",contradicted:"Фактчек: опровергнуто",partially_supported:"Фактчек: частично подтверждено",unverified:"Недостаточно данных"};
