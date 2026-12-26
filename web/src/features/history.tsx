import React,{useMemo,useState} from "react";
import {Block,Check,Technique} from "../api";
import {clearHistory,Entry,removeEntry} from "../history";
import {Catch,Caught} from "../components/catch";
import {dec,link,plural,Tag} from "../components/ui";
import {href} from "../router";
import {FACT_MODES,factTitle} from "../../../shared/facts";
// Старые записи помнят прежние названия разделов.
const MODES:Record<string,string>={...FACT_MODES,conditions:"Подписка и оплата",purchase:"Подписка и оплата",privacy:"Личные данные","Скриншот":"Снимок экрана","Условия":"Подписка и оплата","Конфиденциальность":"Личные данные"};
/** Какие уловки нашлись в сохранённой проверке: у снимка они лежат в блоках, у текста в самом итоге. */
function codes(e:Entry){
 const r=e.result as {techniques?:Technique[];blocks?:Block[]}|null;
 return [...new Set([...(r?.techniques||[]),...(r?.blocks||[]).flatMap(b=>b.techniques||[])].map(t=>t.code))];
}
function outcome(e:Entry){
 const r=e.result as {awmi?:number;techniques?:unknown[];found_count?:number;categories?:unknown[];mode?:string;verdict?:string;sources?:unknown[]}|null;
 if(typeof r?.awmi==="number")return `Индекс давления ${dec(r.awmi)} из 1.`;
 if(r?.categories)return `Нашлось ${r.found_count} из ${r.categories.length}.`;
 if(r?.mode==="verify"&&r.verdict&&r.sources)return factTitle(r as unknown as Check)+".";
 return r?.sources?`${r.sources.length} ${plural(r.sources.length,"статья","статьи","статей")}.`:"";
}
export function History({items,setItems}:{items:Entry[];setItems:(x:Entry[])=>void}){
 const [open,setOpen]=useState(""),[hover,setHover]=useState("");
 const caught=useMemo(()=>{
  const count=new Map<string,number>();items.forEach(e=>codes(e).forEach(c=>count.set(c,(count.get(c)||0)+1)));
  const max=Math.max(1,...count.values());return [...count].map(([code,n])=>({code,n,share:n/max})).sort((a,b)=>b.n-a.n);
 },[items]);
 return <div className="tool">
  <div className="tool-main">
   <header className="title"><h1>История</h1><p>Здесь то, что вы сохранили сами. Записи лежат только в этом браузере.</p></header>
   {!items.length&&<div className="blank"><p>Пока пусто. Проверьте что-нибудь и нажмите «Сохранить».</p>
    <div className="row"><a className="primary" href={href("scan")}>Проверить снимок</a><a className="secondary" href={href("text")}>Проверить текст</a></div></div>}
   {items.map(e=>{const list=codes(e);return <div className="entry" key={e.id} onPointerEnter={()=>setHover(list[0]||"")} onPointerLeave={()=>setHover("")}>
    <div className="row"><button className="open" aria-expanded={open===e.id} onClick={()=>setOpen(open===e.id?"":e.id)}>{e.title}</button><button className="link" onClick={()=>setItems(removeEntry(e.id))}>Удалить</button></div>
    <p className="muted small">{MODES[e.mode]||e.mode}, {new Date(e.date).toLocaleString("ru-RU",{dateStyle:"long",timeStyle:"short"})}</p>
    {list.length>0&&<p className="tags">{list.map(c=><Tag key={c} code={c}/>)}</p>}
    {open===e.id&&<div className="historydetail"><p>{outcome(e)}</p>{e.links.map(u=><p key={u}><a href={link(u)} rel="noreferrer" target="_blank">{u}</a></p>)}<details><summary>Все данные проверки</summary><pre>{JSON.stringify(e.result,null,2)}</pre></details></div>}
   </div>})}
   {items.length>0&&<button className="link clear" onClick={()=>{if(confirm("Удалить всю историю?")){setItems(clearHistory());setOpen("")}}}>Очистить всё</button>}
  </div>
  <div className="tool-side haul"><Catch items={caught as Caught[]} active={hover} reach={340} start={80} unit={64}/>
   <section><h2>{caught.length?"Ваш улов":"Здесь будет ваш улов"}</h2>
    {caught.length?<ul>{caught.map(c=><li key={c.code} onPointerEnter={()=>setHover(c.code)} onPointerLeave={()=>setHover("")}><Tag code={c.code}/><b>{c.n} {plural(c.n,"раз","раза","раз")}</b></li>)}</ul>
     :<p className="muted">За каждую сохранённую уловку сюда повиснет её приманка.</p>}</section></div>
 </div>;
}
