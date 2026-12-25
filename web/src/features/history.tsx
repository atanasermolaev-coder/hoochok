import React,{useEffect,useRef,useState} from "react";
import {useMutation,useQuery} from "@tanstack/react-query";
import {api,Block,Scan,Check,Conditions,Technique,Source,verdicts} from "../api";
import {history,saveEntry,removeEntry,clearHistory,Entry} from "../history";
import {Note,Tech,pct,link} from "../components/ui";
export function History({items,setItems}:{items:Entry[];setItems:(x:Entry[])=>void}){
 const [open,setOpen]=useState("");
 return <><header className="section-title"><div><p className="eyebrow">05 / ЛОКАЛЬНО</p><h1>История проверок</h1><p>Только сохранённые вручную результаты. Данные не отправляются на сервер.</p></div><button className="secondary" disabled={!items.length} onClick={()=>{if(confirm("Удалить всю историю?")){setItems(clearHistory());setOpen("")}}}>Очистить всё</button></header><section className="card">{!items.length&&<Note>Пока нет сохранённых результатов.</Note>}{items.map(e=><div className="source" key={e.id}><div className="row wrap"><span className="tag">{e.mode}</span><span className="muted small">{new Date(e.date).toLocaleString("ru-RU")}</span><button className="ghost" onClick={()=>setItems(removeEntry(e.id))}>Удалить</button></div><button className="blockbtn" onClick={()=>setOpen(open===e.id?"":e.id)}>{e.title} <span>{open===e.id?"Свернуть":"Открыть"}</span></button>{open===e.id&&<><p>{e.outcome}</p>{e.links.map(u=><p key={u}><a href={link(u)} rel="noreferrer" target="_blank">Источник</a></p>)}<pre className="historydetail">{JSON.stringify(e.result,null,2)}</pre></>}</div>)}</section></>
}
