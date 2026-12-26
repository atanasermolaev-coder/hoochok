import {useEffect,useState} from "react";
import {flushSync} from "react-dom";
export const PAGES={home:"Крючок находит уловки на сайтах",scan:"Снимок экрана",text:"Текст",fact:"Правда ли это",terms:"Условия",history:"История",game:"Тренировка",info:"Как это работает",extension:"Расширение для браузера"} as const;
export type Page=keyof typeof PAGES;
/** Всё, что живёт под пунктом «Проверить». */
export const CHECKS:Page[]=["scan","text","fact","terms","history"];
const read=():Page=>{const k=location.hash.replace(/^#\/?/,"");return k in PAGES?k as Page:"home"};
export const href=(p:Page)=>p==="home"?"#/":"#/"+p;
export const go=(p:Page)=>{fresh=true;location.hash=href(p)};
// Переход по ссылке начинается сверху страницы, «Назад» возвращает туда, где вы были.
let fresh=false;
const places=new Map<Page,number>();
const calm=()=>matchMedia("(prefers-reduced-motion:reduce)").matches;
if(typeof document!=="undefined")document.addEventListener("click",e=>{
 const a=(e.target as Element).closest?.('a[href^="#/"]');if(!a)return;fresh=true;
 // Адрес тот же, и браузер промолчит: логотип на главной просто возвращает наверх.
 if(a.getAttribute("href")===location.hash){fresh=false;scrollTo({top:0,behavior:calm()?"auto":"smooth"})}
},true);
export function usePage(){
 const [page,setPage]=useState<Page>(read);
 useEffect(()=>{
  history.scrollRestoration="manual";let current=read(),y=scrollY;
  const track=()=>{y=scrollY};
  const change=()=>{
   const next=read(),top=fresh;fresh=false;places.set(current,y);
   if(next===current){if(top)scrollTo({top:0,behavior:calm()?"auto":"smooth"});return}
   const apply=()=>{flushSync(()=>setPage(next));current=next;scrollTo(0,top?0:places.get(next)||0)};
   "startViewTransition" in document&&!calm()?document.startViewTransition(apply):apply();
  };
  addEventListener("scroll",track,{passive:true});addEventListener("hashchange",change);
  return()=>{removeEventListener("scroll",track);removeEventListener("hashchange",change)};
 },[]);
 useEffect(()=>{document.title=page==="home"?PAGES.home:PAGES[page]+" — Крючок";document.documentElement.dataset.page=page},[page]);
 return page;
}
