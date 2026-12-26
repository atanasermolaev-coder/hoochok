import React,{useCallback,useEffect,useLayoutEffect,useRef,useState} from "react";
import {api,Technique} from "../api";
import {paint,plural,Tag} from "../components/ui";
import {LAYOUT_TRICKS,trickOf} from "../../../shared/tricks";
import type {Scene} from "./scenes";
import {SpotContext} from "./spot";
type Note={id:string;good:boolean};
type Cast={id:string;x:number;y:number};
/** Тренировка: на учебной странице нужно найти все уловки. */
export function Hunt({scene,after}:{scene:Scene;after?:React.ReactNode}){
 const ids=Object.keys(scene.baits),[found,setFound]=useState<string[]>([]),[shown,setShown]=useState(false),[note,setNote]=useState<Note|null>(null),[slips,setSlips]=useState<string[]>([]);
 const [machine,setMachine]=useState<string[]|null>(null),[casts,setCasts]=useState<Cast[]>([]),page=useRef<HTMLDivElement>(null);
 const done=shown||found.length===ids.length;
 const press=useCallback((id:string)=>{
  if(id in scene.baits){setFound(f=>f.includes(id)?f:[...f,id]);setNote({id,good:true})}
  else{setSlips(s=>s.includes(id)?s:[...s,id]);setNote({id,good:false})}
 },[scene]);
 // Леска до каждой найденной уловки; при смене ширины пересчитываем.
 const measure=useCallback(()=>{
  const root=page.current;if(!root)return;const r=root.getBoundingClientRect();
  setCasts([...found].map((id,i)=>{const el=root.querySelector(`[data-spot="${id}"]`)!.getBoundingClientRect();return {id,x:el.left-r.left+Math.min(el.width-16,Math.max(14,el.width*[.22,.68,.44,.82,.34,.58][i%6])),y:el.top-r.top}}));
 },[found]);
 useLayoutEffect(measure,[measure]);
 useEffect(()=>{const ro=new ResizeObserver(measure);if(page.current)ro.observe(page.current);return()=>ro.disconnect()},[measure]);
 // Тот же список фраз проверяет сервер: сравниваем человека и программу на равных.
 useEffect(()=>{if(!done||machine)return;let off=false;
  Promise.all(ids.map(id=>api<{techniques:Technique[]}>("/text",{text:scene.baits[id].text}).then(r=>r.techniques.length?id:""))).then(r=>{if(!off)setMachine(r.filter(Boolean))}).catch(()=>{});
  return()=>{off=true}},[done]);
 const mark=(id:string)=>found.includes(id)?"caught":shown&&id in scene.baits?"missed":slips.includes(id)?"clean":"";
 function again(){setFound([]);setShown(false);setNote(null);setSlips([])}
 const code=(id:string)=>scene.baits[id]?.code,hidden=ids.filter(id=>LAYOUT_TRICKS.some(t=>t.code===code(id))).length;
 const list=done?[...found,...ids.filter(id=>!found.includes(id))]:[...found].reverse();
 return <div className={"hunt"+(done?" done":"")}>
  <div className="hunt-page" ref={page}><SpotContext.Provider value={{mark,press,code}}><scene.View/></SpotContext.Provider>
   {casts.map(c=><span className="hunt-cast" key={c.id} style={{left:c.x,height:c.y}} aria-hidden="true"><svg viewBox="0 0 26 32" fill="none"><circle cx="13" cy="4" r="2.500" stroke="currentColor" strokeWidth="2"/><path d="M13 7v13a6 6 0 0 0 12 0v-3l-4 3.500" stroke="currentColor" strokeWidth="2.500" strokeLinecap="round" strokeLinejoin="round"/></svg></span>)}</div>
  <div className="hunt-side">
   <p className="hunt-score" role="status">{done?`Вы нашли ${found.length} из ${ids.length}`:`Найдено ${found.length} из ${ids.length}`}</p>
   <p className="hunt-hooks" aria-hidden="true">{ids.map((id,i)=><i key={id} className={i<found.length?"on":""} style={paint(code(found[i]))}/>)}</p>
   {!done&&<div className="hunt-note" aria-live="polite">{!note?<p>{scene.task}</p>:note.good?<><Tag code={code(note.id)}/><p>{scene.baits[note.id].why}</p></>:<><strong>Здесь чисто</strong><p>{scene.clean[note.id]}</p></>}</div>}
   {done&&<div className="hunt-note"><p>{machine&&compare(found.length,machine.length+hidden,ids.length)}{slips.length>0&&` ${slips.length} ${plural(slips.length,"раз","раза","раз")} вы нажали там, где чисто.`}</p></div>}
   <div className="row">{done?<>{after}<button className="secondary" onClick={again}>Начать заново</button></>:<button className="link" onClick={()=>setShown(true)}>Сдаюсь, показать все</button>}</div>
  </div>
  {done&&<ul className="hunt-list">{list.map(id=><li key={id} style={paint(code(id))}><mark>{scene.baits[id].text}</mark><p><strong>{trickOf(code(id))?.name}.</strong> {scene.baits[id].why}{!found.includes(id)&&<em> Вы это пропустили.</em>}</p></li>)}</ul>}
 </div>;
}
/** it: сколько нашло бы расширение. Фразы проверяет сервер, галочки и мелкие кнопки видно по устройству страницы. */
function compare(you:number,it:number,all:number){
 if(you===all)return it===all?"Крючок нашёл столько же. Ничья.":`Крючок нашёл ${it}. Вы внимательнее.`;
 return it>you?`Крючок нашёл ${it}.`:it===you?`Крючок тоже нашёл ${it}.`:`Крючок нашёл ${it}. Вы внимательнее.`;
}
