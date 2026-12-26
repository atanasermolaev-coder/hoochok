import type {Check,Source} from "../../../shared/contracts";
import {FACT_MODES,PROMISES,byline,factTitle,said,silent,translated} from "../../../shared/facts";
import {$,area,ask,busy,button,el,outside} from "../ui";
import * as history from "../history";
import {ApiClient} from "../api-client";
/* Проверка утверждения: что о нём известно. Нажатие «Проверить» и есть согласие отправить фразу. */
let fact:Check|undefined,origin:Record<string,unknown>={},tabId:number|undefined;
export function setClaim(text:string,from:Record<string,unknown>={}){area("claim").value=text;origin=from}

function source(s:Source){
 const about=byline(s),t=said(s);
 return el("section","item",el("p","title",outside(s.url,t.title)),about?el("p","small muted",about):null,
  s.review?el("p","quote-text",t.claim):t.text?el("p","",t.text):null,
  s.review?el("p","small",`${s.review.publisher||"Редакция"}: ${t.rating}. ${s.review.match==="exact"?"Проверяли ровно это утверждение.":"Проверяли похожее утверждение."}`):null,
  ...t.quotes.map(q=>el("p","quote-text",q)));
}
function render(r:Check){
 fact=r;const box=$("fact-result"),ads=r.advertising_review||[];
 button("save-fact").hidden=!r.sources.length&&!ads.length;button("save-fact").textContent="Сохранить";
 box.replaceChildren(el("h2","",factTitle(r)),el("p","",r.explanation));
 for(const kind of new Set(ads.map(a=>a.kind))){
  const same=ads.filter(a=>a.kind===kind),name=PROMISES.find(p=>p[0]===kind)?.[1];
  box.append(el("section","item",name?el("p","title",name):null,name?el("p","quote-text",[...new Set(same.map(a=>a.quote))].join(", ")):null,el("p","",`${same[0].question} ${same[0].requirements}`)));
 }
 const quiet=silent(r);if(quiet)box.append(el("p","small error",quiet));
 if(r.translation_error)box.append(el("p","small error","За рубежом поискать не вышло. "+r.translation_error));
 const how=translated(r);if(how)box.append(el("p","small muted",how));
 r.sources.forEach(s=>box.append(source(s)));
}
export function setupFact(tab:number|undefined,allowServer:()=>Promise<void>){
 tabId=tab;
 button("read-selection").onclick=()=>void busy("read-selection",async()=>{
  if(tabId===undefined)throw Error("Откройте сайт и нажмите на крючок ещё раз.");
  const r=await ask<{text:string;origin:Record<string,unknown>}>({type:"READ_SELECTED_TEXT",tabId});setClaim(r.text,r.origin);fact=undefined;button("save-fact").hidden=true;$("fact-result").replaceChildren();
 });
 const run=(id:string,mode:"verify"|"advertising",wait:string)=>{
  const go=button(id),name=go.textContent;
  go.onclick=()=>void busy(id,async()=>{
   await allowServer();const claim=area("claim").value.trim();if(!claim)throw Error("Впишите утверждение, которое нужно проверить.");
   fact=undefined;button("save-fact").hidden=true;$("fact-result").replaceChildren();const abroad=mode==="verify"&&$<HTMLInputElement>("abroad").checked;go.textContent=abroad?"Ищу и перевожу…":wait;
   const data={claim,mode,allow_search:mode==="verify",allow_source_read:false,abroad,sources:[],origin};
   // Перевод идёт долго, а фоновый скрипт браузер выключает через полминуты: спрашиваем прямо из окна.
   try{render(abroad?await new ApiClient().request<Check>("check",data):await ask<Check>({type:"CHECK",data}))}finally{go.textContent=name}
  });
 };
 run("check","verify","Ищу…");run("check-ad","advertising","Разбираю…");
 area("claim").onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();button("check").click()}};
 button("save-fact").onclick=()=>void busy("save-fact",async()=>{if(fact){await history.add(FACT_MODES[fact.mode]||fact.mode,fact.claim||area("claim").value,fact);button("save-fact").textContent="Сохранено"}});
}
