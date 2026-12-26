import React,{useEffect,useRef} from "react";
import {Hang} from "../tackle/tackle";
import type {Check} from "../api";
import {depths} from "../../../shared/facts";
/*
 * Лот: груз на верёвке, которым меряли глубину. Пока Крючок ищет, груз идёт вниз по шагам проверки,
 * а потом остаётся на самом глубоком, где что-то нашлось.
 */
export function Sounding({claim,google,net,abroad,result,busy}:{claim:string;google:boolean;net:boolean;abroad:boolean;result?:Check;busy:boolean}){
 const box=useRef<HTMLDivElement>(null),steps=depths(claim,google,result,abroad);
 // Каждая галочка опускает груз на шаг, набранная фраза ещё чуть ниже.
 const depth=busy?steps.length:result?steps.reduce((d,s,i)=>s.hit?i+1:d,0):Number(net)+Number(abroad)+(claim.trim()?.4:0);
 // На телефоне лот стоит ниже кнопки: показываем, что проверка пошла.
 useEffect(()=>{if(busy)box.current?.scrollIntoView({block:"nearest",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"})},[busy]);
 return <div ref={box} className={"sounding"+(busy?" busy":"")} style={{"--at":depth} as React.CSSProperties}>
  <div className="sounding-lead" aria-hidden="true"><Hang kind="sinker" style={{"--u":58} as React.CSSProperties}/></div>
  <h2>{result&&!busy?"Докуда дошло грузило":"Как Крючок проверяет"}</h2>
  <ul>{steps.map((s,i)=><li key={s.name} className={busy||s.hit?"on":""} style={{"--i":i} as React.CSSProperties}><span><strong>{s.name}</strong> {s.about}</span>{s.count&&!busy&&<b>{s.count}</b>}</li>)}</ul>
 </div>;
}
