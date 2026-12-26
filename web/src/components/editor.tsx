import React,{useId} from "react";
import type {Technique} from "../api";
import {cues,paint} from "./ui";
/*
 * Поле ввода с подсветкой: под прозрачным текстом textarea лежит такой же текст с метками.
 * Метки не меняют ширину строк, поэтому курсор и выделение совпадают с тем, что видно.
 */
export function Editor({label,value,onChange,techniques=[],placeholder,rows=4,maxLength=20000}:{label:string;value:string;onChange:(s:string)=>void;techniques?:Technique[];placeholder?:string;rows?:number;maxLength?:number}){
 const id=useId(),parts:React.ReactNode[]=[];let i=0;
 for(const c of cues(techniques,value.length)){parts.push(value.slice(i,c.start),<mark key={c.start} style={paint(c.code)}>{value.slice(c.start,c.end)}</mark>);i=c.end}
 parts.push(value.slice(i));
 return <div className="editor-field"><label htmlFor={id}>{label}</label><div className="editor" style={{"--rows":rows} as React.CSSProperties}>
  <div className="editor-view" aria-hidden="true">{parts}{"\u200b"}</div>
  <textarea id={id} value={value} rows={1} maxLength={maxLength} placeholder={placeholder} spellCheck={false} onChange={e=>onChange(e.target.value)}/>
 </div></div>;
}
