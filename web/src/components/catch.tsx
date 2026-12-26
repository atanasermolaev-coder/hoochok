import React,{useEffect,useRef,useState} from "react";
import {Hang} from "../tackle/tackle";
import {trickOf} from "../../../shared/tricks";
/** share от 0 до 1: чем больше, тем глубже висит приманка. */
export type Caught={code:string;share:number};
type Shown=Caught&{gone:boolean};
/**
 * Улов на лесках: они привязаны к полосе под вкладками. Новые приманки падают сверху, лишние уходят вверх.
 * Пока ничего не поймано, висит пустой крючок.
 */
export function Catch({items,active,reach=300,start=70,unit=72,bare=true,label}:{items:Caught[];active?:string;/** Длина лески у самой глубокой и самой мелкой. */reach?:number;start?:number;unit?:number;bare?:boolean;label?:string}){
 const box=useRef<HTMLDivElement>(null),[size,setSize]=useState({width:0,height:0}),width=size.width,[shown,setShown]=useState<Shown[]>([]);
 const key=items.map(i=>i.code+i.share.toFixed(2)).join();
 useEffect(()=>{const ro=new ResizeObserver(()=>setSize({width:box.current?.offsetWidth||0,height:box.current?.offsetHeight||0}));ro.observe(box.current!);return()=>ro.disconnect()},[]);
 useEffect(()=>setShown(old=>[
  ...old.map(o=>{const now=items.find(i=>i.code===o.code);return now?{...now,gone:false}:{...o,gone:true}}),
  ...items.filter(i=>!old.some(o=>o.code===i.code)).map(i=>({...i,gone:false})),
 ].sort((a,b)=>a.code.localeCompare(b.code))),[key]);
 const here=shown.filter(s=>!s.gone),n=Math.max(1,here.length);
 // Чем больше улов, тем мельче снасти, чтобы лески не путались.
 let u=Math.min(unit,width?width/n/1.5:unit),far=reach,near=start;
 // На узком экране у снастей своя полоса: подгоняем размер и глубину под её высоту.
 const strip=size.height>0,most=strip?Math.max(.01,...here.map(s=>s.share)):1;
 if(strip){u=Math.min(u,size.height/5);far=Math.max(20,size.height-u*3.3);near=far*.35}
 let place=-1;
 return <div className="catch" ref={box} role={label?"img":undefined} aria-label={label} aria-hidden={label?undefined:true}>
  {width>0&&shown.map(s=>{const kind=trickOf(s.code)?.kind;if(!kind)return null;if(!s.gone)place++;
   const x=(Math.max(0,place)+.5)/n*100,line=near+(far-near)*Math.max(0,Math.min(1,s.share/most));
   return <div className="catch-slot" key={s.code} style={{left:x+"%"}}><Hang kind={kind} cast up={s.gone} active={active===s.code} onGone={()=>setShown(old=>old.filter(o=>o.code!==s.code||!o.gone))} style={{"--u":u,"--line":line+"px"} as React.CSSProperties}/></div>})}
  {bare&&<div className="catch-slot" style={{left:"50%"}}><Hang kind="hook" cast up={here.length>0} style={{"--u":strip?size.height/3.4:unit*.92,"--line":near+(far-near)*.45+"px"} as React.CSSProperties}/></div>}
 </div>;
}
