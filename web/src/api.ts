import {fetchWithTimeout} from "../../shared/network";
export type {Technique,Block,Scan,Source,Check,Conditions,UIRisk} from "../../shared/contracts";
const BASE="/api/v1";
export async function api<T>(path:string,body?:unknown,wait=60000):Promise<T>{
 const raw=body instanceof Blob||body instanceof FormData;
 let r:Response;
 try{r=await fetchWithTimeout(BASE+path,{method:body===undefined?"GET":"POST",headers:body!==undefined&&!raw?{"Content-Type":"application/json"}:raw&&body instanceof Blob?{"Content-Type":body.type||"application/octet-stream"}:{},body:body===undefined?undefined:raw?body as BodyInit:JSON.stringify(body)},wait);}
 catch{throw new Error("Сервер Крючка не отвечает. Проверьте интернет и попробуйте ещё раз.");}
 if(!r.ok){const e=await r.json().catch(()=>({}));throw new Error(typeof e.detail==='string'?e.detail:"Не получилось: сервер ответил ошибкой "+r.status+". Попробуйте ещё раз.");}
 return r.json();
}
export {VERDICTS as verdicts} from "../../shared/facts";
