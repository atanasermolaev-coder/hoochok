import React from "react";
import type {Technique} from "../api";
export const pct=(x:number)=>Math.round(x*100)+"%";
export const link=(url:string)=>/^https?:\/\//i.test(url)?url:undefined;
export function Note({children}:{children:React.ReactNode}){return <div className="note">{children}</div>}
export function Tech({t,text}:{t:Technique,text:string}){
 const spans=t.evidence.slice().sort((a,b)=>a.start-b.start);let i=0;const parts:React.ReactNode[]=[];
 for(const s of spans){if(s.start<i||s.start<0||s.end>text.length||s.end<=s.start)continue;parts.push(text.slice(i,s.start));parts.push(<mark key={s.start}>{text.slice(s.start,s.end)}</mark>);i=s.end;}parts.push(text.slice(i));
 return <div className="tech"><div className="row"><strong><span className="tag">{t.code}</span> {t.name}</strong><span className="muted">{pct(t.score)} · {t.confidence}</span></div><p className="quote">{parts}</p><p>{t.explanation}</p><p className="advice">{t.advice}</p></div>
}
