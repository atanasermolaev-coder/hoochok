import React,{useEffect,useState} from "react";
import {useMutation,useQuery} from "@tanstack/react-query";
import {api,Check} from "../api";
import {Sounding} from "../components/sounding";
import {link,pct,Save} from "../components/ui";
import {Keeper} from "../App";
import {kindOf} from "../../../shared/history-contract";
import {Hang} from "../tackle/tackle";
import {FACT_MODES,PROMISES,byline,factTitle,said,silent,translated} from "../../../shared/facts";
const TABS=[
 ["verify","Утверждение","Впишите то, в чём сомневаетесь. Крючок найдёт, что об этом известно."],
 ["advertising","Реклама","Впишите обещание из рекламы. Крючок подскажет, чем продавец должен его подтвердить."],
 ["compare","Два текста","Вставьте два текста об одном и том же. Крючок покажет, где они расходятся."],
] as const;
type Tab=typeof TABS[number][0];
/** Все три вкладки живут одновременно: переключились и вернулись, а текст на месте. */
export function Fact({keep}:{keep:Keeper}){
 const [tab,setTab]=useState<Tab>("verify");
 useEffect(()=>{const kind=keep.opened&&kindOf(keep.opened);if(TABS.some(t=>t[0]===kind))setTab(kind as Tab)},[keep.opened]);
 const head=(key:Tab)=><><header className="title"><h1>Правда ли это?</h1><p>{TABS.find(t=>t[0]===key)![2]}</p></header>
  <fieldset className="switch"><legend className="hidden">Что проверить</legend>{TABS.map(([k,name])=><label key={k}><input type="radio" name={"fact-"+key} checked={tab===k} onChange={()=>setTab(k)}/>{name}</label>)}</fieldset></>;
 return <>
  <div className="tool" hidden={tab!=="verify"}><Claim head={head("verify")} keep={keep}/></div>
  <div className="tool" hidden={tab!=="advertising"}><Advert head={head("advertising")} keep={keep}/></div>
  <div className="tool" hidden={tab!=="compare"}><Two head={head("compare")} keep={keep}/></div>
 </>;
}
type Part={head:React.ReactNode;keep:Keeper};
/** Enter отправляет, Shift+Enter переносит строку. */
const enter=(go:()=>void)=>(e:React.KeyboardEvent)=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();go()}};

const CLAIMS=[["про Луну","Высадку на Луну сняли в павильоне"],["про мозг","Человек использует мозг только на 10 процентов"],["про антибиотики","Антибиотики помогают от гриппа"]];
function Claim({head,keep}:Part){
 const [claim,setClaim]=useState(""),[net,setNet]=useState(true),[far,setFar]=useState(false),[old,setOld]=useState<Check|null>(null);
 const info=useQuery({queryKey:["search-info"],staleTime:60000,queryFn:()=>api<{search:boolean;google:boolean;translator:boolean}>("/search-info")}),google=Boolean(info.data?.google),translator=Boolean(info.data?.translator),abroad=net&&far&&translator;
 const mut=useMutation({mutationFn:(text:string)=>api<Check>("/check",{claim:text,mode:"verify",allow_search:true,allow_source_read:true,abroad},abroad?95000:60000)}),r=old||mut.data,quiet=r?silent(r):"";
 const drop=()=>{setOld(null);if(mut.data||mut.error)mut.reset()};
 // Из истории показываем сохранённый ответ: за месяц в интернете могло найтись другое.
 useEffect(()=>{const e=keep.opened;if(!e||kindOf(e)!=="verify")return;mut.reset();setClaim(e.input||e.subject);setOld(e.result as Check)},[keep.opened]);
 const go=(text=claim)=>{if(!text.trim()||mut.isPending||!net)return;setOld(null);setClaim(text);mut.mutate(text)};
 // Поменяли галочку: прежний ответ искали иначе, он больше не годится.
 const tick=(set:(on:boolean)=>void)=>(e:React.ChangeEvent<HTMLInputElement>)=>{set(e.target.checked);drop()};
 return <>
  <div className="tool-main">{head}
   <label className="big">Утверждение<textarea rows={3} maxLength={2000} value={claim} onChange={e=>{setClaim(e.target.value);drop()}} onKeyDown={enter(()=>go())} placeholder="Например: девять из десяти врачей советуют эту пасту"/></label>
   <p className="tries">Примеры: {CLAIMS.map(([name,text])=><button key={name} className="link" disabled={mut.isPending||!net} onClick={()=>go(text)}>{name}</button>)}</p>
   <div className="ticks">
    <label className="tick"><input type="checkbox" checked={net} disabled={mut.isPending} onChange={tick(setNet)}/><span>Искать в интернете<small>{google?"Google и Википедия":"Википедия"} увидят эту фразу</small></span></label>
    {translator&&<label className="tick"><input type="checkbox" checked={net&&far} disabled={mut.isPending||!net} onChange={tick(setFar)}/><span>Искать и за рубежом<small>Нейросеть переведёт фразу и найденное, это дольше</small></span></label>}
   </div>
   <button className="primary" disabled={!claim.trim()||mut.isPending||!net} onClick={()=>go()}>{mut.isPending?abroad?"Ищем и переводим…":"Ищем…":"Проверить"}</button>
   <p className="muted small">{net?"Не пишите в утверждении ничего личного: оно уйдёт в интернет.":"Без поиска в интернете проверить фразу не получится. Включите первую галочку."}</p>
   {mut.error&&<p role="alert" className="error">{mut.error.message}</p>}
  </div>
  <div className="tool-side"><Sounding claim={claim} google={google} net={net} abroad={abroad} result={r} busy={mut.isPending}/></div>
  {r&&<section className="result tool-wide" aria-live="polite">
   <div className="row spread"><h2>{factTitle(r)}</h2>{r.sources.length>0&&<Save kept={keep.has("verify",r.completedAt)} onClick={()=>keep.save(FACT_MODES.verify,claim,r,{input:claim})}/>}</div>
   <p>{r.explanation}</p>
   {quiet&&<p className="error">{quiet}</p>}
   {r.translation_error&&<p className="error">За рубежом поискать не вышло. {r.translation_error}</p>}
   {translated(r)&&<p className="muted small">{translated(r)}</p>}
   {r.sources.map(s=>{const t=said(s);return <article className="source" key={s.url+(s.review?.claim||"")}>
    <h3><a href={link(s.url)} target="_blank" rel="noreferrer">{t.title}</a></h3>
    <p className="muted small">{byline(s)}</p>
    {s.review?<><p className="passage">{t.claim}</p><p><strong>{s.review.publisher||"Редакция"}: {t.rating}.</strong> {s.review.match==="exact"?"Проверяли ровно это утверждение.":"Проверяли похожее утверждение."}</p></>
     :<>{t.text&&<p>{t.text}</p>}{t.quotes.map(q=><blockquote className="passage" key={q}>{q}</blockquote>)}</>}
   </article>})}
  </section>}
 </>;
}

const AD="Наш порошок на 50% эффективнее и гарантированно отстирывает любые пятна";
function Advert({head,keep}:Part){
 const [text,setText]=useState(""),mut=useMutation({mutationFn:(claim:string)=>api<Check>("/check",{claim,mode:"advertising"})}),r=mut.data;
 const go=(t=text)=>{if(!t.trim()||mut.isPending)return;setText(t);mut.mutate(t)};
 useEffect(()=>{const e=keep.opened;if(e&&kindOf(e)==="advertising")go(e.input||e.subject)},[keep.opened]);
 const review=r?.advertising_review||[],vague=review.find(a=>!PROMISES.some(p=>p[0]===a.kind));
 return <>
  <div className="tool-main">{head}
   <label className="big">Обещание<textarea rows={3} maxLength={2000} value={text} onChange={e=>{setText(e.target.value);mut.reset()}} onKeyDown={enter(()=>go())} placeholder="Например: волосы растут в два раза быстрее"/></label>
   <div className="row actions"><button className="primary" disabled={!text.trim()||mut.isPending} onClick={()=>go()}>Разобрать</button><button className="secondary" onClick={()=>go(AD)}>Показать пример</button>{r&&<Save kept={keep.has("advertising",text)} onClick={()=>keep.save(FACT_MODES.advertising,text,r,{input:text})}/>}</div>
   {mut.error&&<p role="alert" className="error">{mut.error.message}</p>}
   {vague&&<p role="status" className="advice"><strong>{vague.question}</strong> {vague.requirements}</p>}
  </div>
  <Side title={r?factTitle(r):"Что Крючок ищет"} note={r&&!vague?r.explanation:undefined}>{PROMISES.map(([kind,name,like])=>{
   const hits=review.filter(a=>a.kind===kind);
   return <Item key={kind} name={name} state={r?hits.length?"found":"absent":""} about={r?"нет в этой фразе":like}>
    {hits.length>0&&<><p className="small muted">«{[...new Set(hits.map(a=>a.quote))].join("», «")}»</p><p><strong>{hits[0].question}</strong> {hits[0].requirements}</p></>}</Item>})}</Side>
 </>;
}

const PAIR=["Лампа «Гриб» светит 8 часов на одной зарядке. Вернуть её можно в течение 14 дней.","Лампа «Гриб» светит 5 часов на одной зарядке. Вернуть её после покупки не получится."];
function Two({head,keep}:Part){
 const [texts,setTexts]=useState(["",""]),ready=texts.every(t=>t.trim());
 const mut=useMutation({mutationFn:(t:string[])=>api<Check>("/check",{claim:t[0].slice(0,200),mode:"compare",sources:t.map((snippet,i)=>({title:["Первый текст","Второй текст"][i],snippet}))})}),r=mut.data,c=r?.comparison[0];
 useEffect(()=>{const e=keep.opened;if(!e||kindOf(e)!=="compare")return;const pair=(e.result as Check).sources.map(s=>s.snippet);if(pair.length===2){setTexts(pair);mut.mutate(pair)}},[keep.opened]);
 const only=(a:string[]=[],b:string[]=[])=>a.filter(x=>!b.includes(x)).sort((x,y)=>parseFloat(x)-parseFloat(y)),first=only(c?.numbers_a,c?.numbers_b),second=only(c?.numbers_b,c?.numbers_a);
 const has=(t="")=>t.toLowerCase().split(/[^a-zа-яё]+/).some(w=>["не","нет","без","нельзя","not","no","never","without"].includes(w)),denied=c?has(c.quote_a)!==has(c.quote_b):false;
 return <>
  <div className="tool-main">{head}
   {texts.map((t,i)=><label key={i}>{i?"Второй текст":"Первый текст"}<textarea rows={4} maxLength={1600} value={t} onChange={e=>{setTexts(texts.map((x,j)=>i===j?e.target.value:x));mut.reset()}} placeholder={i?"Та же новость или товар с другого сайта":"Новость, описание товара или условия"}/></label>)}
   <div className="row actions"><button className="primary" disabled={!ready||mut.isPending} onClick={()=>mut.mutate(texts)}>Сравнить</button><button className="secondary" onClick={()=>{setTexts(PAIR);mut.mutate(PAIR)}}>Показать пример</button>{r&&<Save kept={keep.has("compare",texts.join("\n"))} onClick={()=>keep.save(FACT_MODES.compare,texts[0].slice(0,80),r,{input:texts.join("\n")})}/>}</div>
   {mut.error&&<p role="alert" className="error">{mut.error.message}</p>}
  </div>
  <Side title={r?factTitle(r):"Что Крючок сверяет"} note={r?.explanation}>
   <Item name="Числа" state={c?first.length||second.length?"found":"absent":""} about={c?"не расходятся":"цены, сроки, проценты"}>
    {first.length>0&&<p>Только в первом: {first.join(", ")}</p>}{second.length>0&&<p>Только во втором: {second.join(", ")}</p>}</Item>
   <Item name="Отрицания" state={c?denied?"found":"absent":""} about={c?"не расходятся":"«не», «нет», «нельзя»"}>
    {denied&&<p>Есть только {has(c!.quote_a)?"в первом":"во втором"}. Возможно, тексты говорят обратное.</p>}</Item>
   <Item name="Общие слова" state={c?"found":""} about="не перепечатка ли это">
    {c&&<p>{c.overlap>=.75?"Почти все одинаковые: похоже на перепечатку.":c.overlap<.1?"Почти нет. Кажется, тексты о разном.":`Совпадает ${pct(c.overlap)}.`}</p>}</Item>
  </Side>
 </>;
}

function Side({title,note,children}:{title:string;note?:string;children:React.ReactNode}){
 return <div className="tool-side">
  <div className="trap" aria-hidden="true"><Hang kind="sinker" style={{"--u":58} as React.CSSProperties}/></div>
  <section className="checklist" aria-live="polite"><h2>{title}</h2><ul>{children}</ul>{note&&<p className="muted small">{note}</p>}</section>
 </div>;
}
function Item({name,about,state,children}:{name:string;about:string;state:string;children?:React.ReactNode}){
 return <li className={state}><strong>{name}</strong>{state!=="found"&&<span className="small muted">{about}</span>}{children}</li>;
}
