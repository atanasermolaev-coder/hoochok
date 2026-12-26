import React,{useEffect,useLayoutEffect,useRef} from "react";
import {Logo} from "./ui";
import {CHECKS,href,Page} from "../router";
const LINKS:[Page,string][]=[["scan","Проверить"],["game","Тренировка"],["info","Как это работает"]];
const TABS:[Page,string,string][]=[["scan","Снимок экрана","картинка с любого сайта"],["text","Текст","письмо или объявление"],["fact","Правда ли это","что об этом пишут"],["terms","Условия","подписка или договор"]];
const within=(link:Page,page:Page)=>link===page||link==="scan"&&CHECKS.includes(page);

/** Крючок под открытым разделом: при переходе его заносит, как груз на нити. */
function useNavHook(page:Page){
 const nav=useRef<HTMLElement>(null),hook=useRef<HTMLSpanElement>(null);
 const s=useRef({x:0,vx:0,a:0,va:0,y:-1,vy:0,raf:0,last:0,placed:false});
 useLayoutEffect(()=>{
  const el=hook.current,root=nav.current;if(!el||!root)return;
  const st=s.current,still=matchMedia("(prefers-reduced-motion:reduce)").matches;
  const goal=()=>{const link=root.querySelector<HTMLElement>("[aria-current]");return link?{x:link.offsetLeft+link.offsetWidth/2,y:0}:{x:st.x,y:-1}};
  const show=()=>{el.style.transform=`translate(${st.x.toFixed(1)}px,${(st.y*96).toFixed(1)}px) rotate(${st.a.toFixed(4)}rad)`};
  const place=()=>{const g=goal();Object.assign(st,{x:g.x,vx:0,a:0,va:0,y:g.y,vy:0,placed:true});show()};
  const run=(now:number)=>{
   const dt=Math.min(.032,(now-st.last)/1000||.016),g=goal();st.last=now;
   if(st.y<-.9)st.x=g.x;
   const ax=(g.x-st.x)*130-st.vx*19;st.vx+=ax*dt;st.x+=st.vx*dt;
   st.va+=(-st.a*95-st.va*5.5-ax*.0135)*dt;st.a=Math.max(-.62,Math.min(.62,st.a+st.va*dt));
   st.vy+=((g.y-st.y)*120-st.vy*17)*dt;st.y+=st.vy*dt;show();
   const rest=Math.abs(g.x-st.x)<.2&&Math.abs(st.vx)<2&&Math.abs(st.a)<.004&&Math.abs(st.va)<.03&&Math.abs(g.y-st.y)<.004;
   if(rest){place();st.raf=0}else st.raf=requestAnimationFrame(run);
  };
  if(still||!st.placed)place();
  else if(!st.raf){st.last=performance.now();st.raf=requestAnimationFrame(run)}
  const ro=new ResizeObserver(()=>{if(!st.raf)place()});ro.observe(root);
  document.fonts?.ready.then(()=>{if(!st.raf)place()});
  return()=>{ro.disconnect();cancelAnimationFrame(st.raf);st.raf=0};
 },[page]);
 return {nav,hook};
}

export function Masthead({page}:{page:Page}){
 const {nav,hook}=useNavHook(page),menu=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
  // Шапка прозрачна у верхнего края: сквозь неё видна леска блесны.
  const mark=()=>document.documentElement.toggleAttribute("data-scrolled",scrollY>8);
  mark();addEventListener("scroll",mark,{passive:true});return()=>removeEventListener("scroll",mark);
 },[]);
 useEffect(()=>{menu.current?.close()},[page]);
 const at=(p:Page)=>page===p?"page" as const:undefined;
 return <header className="masthead">
  <a className="brand" href={href("home")} aria-label="Крючок, на главную"><span className="brand-hook"><Logo/></span>Крючок</a>
  <nav className="wide" aria-label="Разделы" ref={nav}>{LINKS.map(([key,label])=><a key={key} href={href(key)} aria-current={within(key,page)?at(key)||"true":undefined}>{label}</a>)}
   <span className="nav-hook" ref={hook} aria-hidden="true"><i/><svg viewBox="0 0 26 32" fill="none"><path d="M17 0v21a6.5 6.5 0 0 1-13 0v-4l4.5 4" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg></span></nav>
  <a className="secondary get" href={href("extension")} aria-current={at("extension")}>Скачать расширение</a>
  <button className="menu-open" onClick={()=>menu.current?.showModal()}>Меню</button>
  <dialog className="menu" ref={menu} aria-label="Меню" onClick={e=>{if((e.target as Element).closest("a")||e.target===menu.current)menu.current?.close()}}>
   <button className="menu-close" onClick={()=>menu.current?.close()}>Закрыть</button>
   <nav aria-label="Разделы">
    <a href={href("home")} aria-current={at("home")}>Главная</a>
    <div role="group" aria-label="Проверить"><p>Проверить</p>{TABS.map(([key,label])=><a key={key} href={href(key)} aria-current={at(key)}>{label}</a>)}</div>
    {LINKS.slice(1).map(([key,label])=><a key={key} href={href(key)} aria-current={at(key)}>{label}</a>)}
    <a href={href("extension")} aria-current={at("extension")}>Расширение для компьютера</a>
    <a href={href("history")} aria-current={at("history")}>История</a>
   </nav>
  </dialog>
 </header>;
}

/** Четыре проверки рядом: видно, что ещё можно проверить и что для этого нужно. */
export function CheckTabs({page}:{page:Page}){
 return <nav className="checks" aria-label="Что проверить">
  {TABS.map(([key,name,hint])=><a key={key} href={href(key)} aria-current={page===key?"page":undefined}><strong>{name}</strong><small>{hint}</small></a>)}
  <a className="checks-history" href={href("history")} aria-current={page==="history"?"page":undefined}><strong>История</strong><small>что вы сохранили</small></a>
 </nav>;
}
