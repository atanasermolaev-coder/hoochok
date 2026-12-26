import React,{useEffect,useMemo,useState} from "react";
import {Block,Check,Technique} from "../api";
import {clearHistory,Entry,removeEntry} from "../history";
import {Catch,Caught} from "../components/catch";
import {dec,Marked,plural,Tag} from "../components/ui";
import {href} from "../router";
import {FACT_MODES,factTitle} from "../../../shared/facts";
import {clock,dayOf,Kind,kindOf} from "../../../shared/history-contract";
import {getPicture} from "../../../shared/pictures";
type Saved={awmi?:number;techniques?:Technique[];blocks?:Block[];found_count?:number;categories?:unknown[]};
const NAMES:Record<Kind,string>={shot:"Снимок экрана",text:"Текст",page:"Страница",conditions:"Подписка и оплата",privacy:"Личные данные",verify:FACT_MODES.verify,advertising:FACT_MODES.advertising,compare:FACT_MODES.compare};
const result=(e:Entry)=>(e.result||{}) as Saved;
/** Уловки записи: у снимка они лежат в блоках, у текста в самом ответе. */
const tricks=(e:Entry)=>[...(result(e).techniques||[]),...(result(e).blocks||[]).flatMap(b=>b.techniques||[])];
const codes=(e:Entry)=>[...new Set(tricks(e).map(t=>t.code))];
function outcome(e:Entry){
 const r=result(e),kind=kindOf(e);
 if(kind==="conditions"||kind==="privacy")return `нашлось ${r.found_count} из ${r.categories?.length}`;
 if(kind==="verify"||kind==="advertising"||kind==="compare")return kind==="verify"?factTitle(e.result as Check).toLowerCase():"";
 const n=kind==="shot"?(r.blocks||[]).filter(b=>b.techniques.length).length:tricks(e).length;
 return (n?`${n} ${plural(n,"уловка","уловки","уловок")}`:"уловок нет")+(typeof r.awmi==="number"&&n?`, индекс давления ${dec(r.awmi)}`:"");
}
/** Что проверяли: сами слова, а у снимка самые заметные из найденных. */
function Subject({e}:{e:Entry}){
 const r=result(e),kind=kindOf(e),cut=(t:string)=>t.length>240?t.slice(0,240).trimEnd()+"…":t;
 if(kind==="shot"){
  const found=(r.blocks||[]).filter(b=>b.techniques.length).sort((a,b)=>b.contribution-a.contribution).slice(0,3);
  return <>{found.length?found.map(b=><React.Fragment key={b.id}><Marked text={b.text.slice(0,120)} techniques={b.techniques}/> </React.Fragment>):cut((r.blocks||[]).map(b=>b.text).join(" "))||e.title}</>;
 }
 const text=e.input||e.subject;return kind==="text"?<><Marked text={text.slice(0,240)} techniques={r.techniques||[]}/>{text.length>240&&"…"}</>:<>{cut(text)}</>;
}
function Thumb({id}:{id:string}){
 const [url,setUrl]=useState("");
 useEffect(()=>{let made="",off=false;getPicture(id).then(p=>{if(p&&!off)setUrl(made=URL.createObjectURL(p.shot))}).catch(()=>{});return()=>{off=true;URL.revokeObjectURL(made)}},[id]);
 return <span className="thumb">{url&&<img src={url} alt=""/>}</span>;
}
export function History({items,shown,setItems,onOpen}:{items:Entry[];/** Картинки достаём, только когда на них смотрят. */shown:boolean;setItems:(x:Entry[])=>void;onOpen:(e:Entry)=>void}){
 const [hover,setHover]=useState("");
 const caught=useMemo(()=>{
  const count=new Map<string,number>();items.forEach(e=>codes(e).forEach(c=>count.set(c,(count.get(c)||0)+1)));
  const max=Math.max(1,...count.values());return [...count].map(([code,n])=>({code,n,share:n/max})).sort((a,b)=>b.n-a.n);
 },[items]);
 const days=useMemo(()=>{const map=new Map<string,Entry[]>();for(const e of items){const day=dayOf(e.date);map.set(day,[...(map.get(day)||[]),e])}return [...map]},[items]);
 return <div className="tool">
  <div className="tool-main">
   <header className="title"><h1>История</h1><p>Проверки, которые вы сохранили на сайте. Они лежат только в этом браузере.</p></header>
   {!items.length&&<div className="blank"><p>Пока пусто. Проверьте что-нибудь и нажмите «Сохранить».</p>
    <div className="row"><a className="primary" href={href("scan")}>Проверить снимок</a><a className="secondary" href={href("text")}>Проверить текст</a></div></div>}
   {days.map(([day,list])=><section className="day" key={day}><h2>{day}</h2>
    {list.map(e=>{const kind=kindOf(e),end=outcome(e);return <div className="entry" key={e.id} onPointerEnter={()=>setHover(codes(e)[0]||"")} onPointerLeave={()=>setHover("")}>
     <button className="entry-open" title="Открыть проверку" onClick={()=>onOpen(e)}>
      {e.picture&&shown&&<Thumb id={e.id}/>}
      <span><strong><Subject e={e}/></strong><small>{NAMES[kind]}, {clock(e.date)}{end&&`, ${end}`}</small></span>
     </button>
     <button className="link" onClick={()=>setItems(removeEntry(e.id))}>Удалить</button>
    </div>})}
   </section>)}
   {items.length>0&&<button className="link clear" onClick={()=>{if(confirm("Удалить всю историю вместе со снимками?"))setItems(clearHistory())}}>Удалить всё</button>}
  </div>
  <div className="tool-side haul"><Catch items={caught as Caught[]} active={hover} reach={150} start={50} unit={62}/>
   {caught.length>0&&<section><h2>Что попадалось</h2>
    <ul>{caught.map(c=><li key={c.code} onPointerEnter={()=>setHover(c.code)} onPointerLeave={()=>setHover("")}><Tag code={c.code}/><b>{c.n} {plural(c.n,"раз","раза","раз")}</b></li>)}</ul></section>}</div>
 </div>;
}
