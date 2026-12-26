import {extensionApi} from "./compat";
/* Мелочи для окна расширения: без React оно открывается мгновенно. */
export const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
export const input=(id:string)=>$<HTMLInputElement>(id);
export const area=(id:string)=>$<HTMLTextAreaElement>(id);
export const button=(id:string)=>$<HTMLButtonElement>(id);
type Inside=Node|string|null|undefined|false;
export function el<K extends keyof HTMLElementTagNameMap>(tag:K,cls="",...inside:Inside[]):HTMLElementTagNameMap[K]{
 const node=document.createElement(tag);if(cls)node.className=cls;for(const x of inside)if(x)node.append(x);return node;
}
export function press(label:string,cls:string,action:(b:HTMLButtonElement)=>void){const b=el("button",cls,label);b.type="button";b.onclick=()=>action(b);return b}
export function status(text:string,error=false){const s=$("status");s.hidden=!text;s.textContent=text;s.classList.toggle("error",error)}
export function outside(url:string,label:string){
 const a=el("a","",label);
 try{const u=new URL(url);if(["https:","http:"].includes(u.protocol)&&!u.username&&!u.password){a.href=u.href;a.target="_blank";a.rel="noreferrer"}}catch{}
 return a;
}
export async function ask<T=any>(message:Record<string,unknown>):Promise<T>{const r=await extensionApi.runtime.sendMessage(message);if(r?.error)throw Error(r.error);return r}
/** Кнопка занята, пока идёт работа. Ошибка появляется вверху окна. */
export async function busy(b:string|HTMLButtonElement,work:()=>Promise<void>){
 const node=typeof b==="string"?button(b):b;node.disabled=true;status("");
 try{await work()}catch(e){status(e instanceof Error?e.message:"Не получилось. Попробуйте ещё раз.",true)}finally{node.disabled=false}
}
/** Сохранить можно один раз: дальше кнопка просто говорит, что запись уже есть. */
export const saver=(cls:string,label:string,work:()=>Promise<void>)=>press(label,cls,b=>void busy(b,work).then(()=>{if($("status").hidden){b.textContent="Сохранено";b.disabled=true}}));
export const dec=(n:number,digits=2)=>n.toFixed(digits).replace(".",",");
/** Ярлык уловки: такой же висит на странице. */
export function label(name:string,color:string){const t=el("span","tag",name);t.style.setProperty("--c",color);return t}
/**
 * Открыть страницу и сразу прокрутить к фразе. Это умеет сам браузер: ссылка с #:~:text= находит слова и подсвечивает их.
 * Числа в таймерах меняются, поэтому по ним не ищем.
 */
export function openPage(url:string,phrase=""){
 const words=phrase.replace(/\s+/g," ").replace(/^[…\s]+|[…\s]+$/g,"").slice(0,120),part=words&&!/\d\d:\d\d/.test(words)?"#:~:text="+encodeURIComponent(words).replace(/-/g,"%2D"):"";
 void extensionApi.tabs.create({url:url.replace(/#.*$/,"")+part});
}
