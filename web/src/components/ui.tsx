import React from "react";
import type {Technique} from "../api";
import {trickOf} from "../../../shared/tricks";
export {pct,plural} from "../../../shared/tricks";
export const dec=(x:number,n=2)=>x.toFixed(n).replace(".",",");
export const link=(url:string)=>/^https?:\/\//i.test(url)?url:undefined;
/** Цвет уловки уходит в CSS переменной --c: одна краска на приманку, рамку, подсветку и ярлык. */
export const paint=(code?:string)=>({"--c":trickOf(code||"")?.color||"#e4e4e8"}) as React.CSSProperties;
/** Проверка уже лежит в истории: второй раз сохранять нечего. */
export const Save=({kept,onClick}:{kept:boolean;onClick:()=>void})=><button className="secondary" disabled={kept} onClick={onClick}>{kept?"Сохранено":"Сохранить"}</button>;
export function Logo(){return <svg viewBox="0 0 26 32" fill="none" aria-hidden="true"><path d="M17 8v13a6.5 6.5 0 0 1-13 0v-4l4.5 4" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/><circle cx="17" cy="5" r="3" stroke="currentColor" strokeWidth="2.5"/></svg>}
export function Tag({code}:{code:string}){return <span className="tag" style={paint(code)}>{trickOf(code)?.name}</span>}
export function Switch({label,checked,onChange,hint}:{label:string;checked:boolean;onChange:(on:boolean)=>void;hint?:string}){
 return <label className="toggle"><input type="checkbox" checked={checked} onChange={e=>onChange(e.target.checked)}/><span>{label}{hint&&<small>{hint}</small>}</span></label>;
}
/** Непересекающиеся куски текста с уловками, по порядку. */
export function cues(techniques:Technique[],length:number){
 const out:{start:number;end:number;code:string}[]=[];let end=0;
 for(const c of techniques.flatMap(t=>t.evidence.map(e=>({start:e.start,end:e.end,code:t.code}))).sort((a,b)=>a.start-b.start||b.end-a.end))if(c.start>=end&&c.end<=length&&c.end>c.start){out.push(c);end=c.end}
 return out;
}
export function Marked({text,techniques}:{text:string;techniques:Technique[]}){
 let i=0;const parts:React.ReactNode[]=[];
 for(const c of cues(techniques,text.length)){parts.push(text.slice(i,c.start),<mark key={c.start} style={paint(c.code)}>{text.slice(c.start,c.end)}</mark>);i=c.end}
 parts.push(text.slice(i));return <>{parts}</>;
}
