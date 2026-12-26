import type {Check,Source} from "../../../shared/contracts";
import {FACT_MODES,PROMISES,byline,factTitle,said,silent,translated} from "../../../shared/facts";
import {$,area,ask,busy,button,el,outside,saver} from "../ui";
import * as history from "../history";
import {ApiClient} from "../api-client";
/* Проверка утверждения: что о нём известно. Нажатие «Проверить» и есть согласие отправить фразу. */
let origin:Record<string,unknown>={},tabId:number|undefined;
export function setClaim(text:string,from:Record<string,unknown>={}){area("claim").value=text;origin=from;$("fact-result").replaceChildren()}

function source(s:Source){
 const about=byline(s),t=said(s);
 return el("section","item",el("p","title",outside(s.url,t.title)),about?el("p","small muted",about):null,
  s.review?el("p","quote-text",t.claim):t.text?el("p","",t.text):null,
  s.review?el("p","small",`${s.review.publisher||"Редакция"}: ${t.rating}. ${s.review.match==="exact"?"Проверяли ровно это утверждение.":"Проверяли похожее утверждение."}`):null,
  ...t.quotes.map(q=>el("p","quote-text",q)));
}
/** Ответ целиком. Его же показывает история. */
export function answer(r:Check):Node[]{
 const ads=r.advertising_review||[],quiet=silent(r),how=translated(r);
 return [el("h2","",factTitle(r)),el("p","",r.explanation),
  ...[...new Set(ads.map(a=>a.kind))].map(kind=>{
   const same=ads.filter(a=>a.kind===kind),name=PROMISES.find(p=>p[0]===kind)?.[1];
   return el("section","item",name?el("p","title",name):null,name?el("p","quote-text",[...new Set(same.map(a=>a.quote))].join(", ")):null,el("p","",`${same[0].question} ${same[0].requirements}`));
  }),
  ...(quiet?[el("p","small error",quiet)]:[]),...(r.translation_error?[el("p","small error","За рубежом поискать не вышло. "+r.translation_error)]:[]),...(how?[el("p","small muted",how)]:[]),
  ...r.sources.map(source)];
}
export function setupFact(tab:number|undefined,allowServer:()=>Promise<void>){
 tabId=tab;const box=$("fact-result");
 button("read-selection").onclick=()=>void busy("read-selection",async()=>{
  if(tabId===undefined)throw Error("Откройте сайт и нажмите на крючок ещё раз.");
  const r=await ask<{text:string;origin:Record<string,unknown>}>({type:"READ_SELECTED_TEXT",tabId});setClaim(r.text,r.origin);
 });
 const run=(id:string,mode:"verify"|"advertising",wait:string)=>{
  const go=button(id),name=go.textContent;
  go.onclick=()=>void busy(id,async()=>{
   await allowServer();const claim=area("claim").value.trim();if(!claim)throw Error("Впишите утверждение, которое нужно проверить.");
   box.replaceChildren();const abroad=mode==="verify"&&$<HTMLInputElement>("abroad").checked;go.textContent=abroad?"Ищу и перевожу…":wait;
   const data={claim,mode,allow_search:mode==="verify",allow_source_read:false,abroad,sources:[],origin};
   try{
    // Перевод идёт долго, а фоновый скрипт браузер выключает через полминуты: спрашиваем прямо из окна.
    const r=abroad?await new ApiClient().request<Check>("check",data):await ask<Check>({type:"CHECK",data});
    box.replaceChildren(...answer(r));if(r.sources.length||r.advertising_review?.length)box.append(saver("secondary","Сохранить",()=>history.add(FACT_MODES[r.mode]||r.mode,claim,r,{input:claim})));
   }finally{go.textContent=name}
  });
 };
 run("check","verify","Ищу…");run("check-ad","advertising","Разбираю…");
 area("claim").onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();button("check").click()}};
}
