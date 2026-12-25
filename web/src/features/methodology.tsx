import React,{useEffect,useRef,useState} from "react";
import {useMutation,useQuery} from "@tanstack/react-query";
import {api,Block,Scan,Check,Conditions,Technique,Source,verdicts} from "../api";
import {history,saveEntry,removeEntry,clearHistory,Entry} from "../history";
import {Note,Tech,pct,link} from "../components/ui";
export function Info(){const tax=useQuery({queryKey:["taxonomy"],queryFn:()=>api<{code:string;name:string;explanation:string;advice:string}[]>("/taxonomy")}),info=useQuery({queryKey:["model"],queryFn:()=>api<any>("/model-info")});
 return <><header className="section-title"><div><p className="eyebrow">06 / МЕТОДИКА</p><h1>Как работает «Крючок»</h1><p>Прозрачное объяснение вместо чёрного ящика.</p></div></header><section className="card"><h2>AWMI</h2><p>Сумма произведений доли внимания каждого блока на выраженность его сигнала. Вне текстовых блоков вклад равен нулю; пересечения учитываются один раз.</p><Note>Нельзя определить, настоящий ли таймер, намерения автора страницы или правдивость информации только по снимку. M1 обучен на синтетических примерах и отобранных англоязычных данных Mathur по К6–К8. M2 оценена на мобильных интерфейсах, не на реальной силе давления.</Note><h3>Версии</h3><p>{info.data?.m1.version||"—"} · {info.data?.m2.version||"—"}</p><h2>Таксономия</h2>{tax.data?.map(t=><div className="source" key={t.code}><h3>{t.code} · {t.name}</h3><p>{t.explanation}</p><p className="muted">{t.advice}</p></div>)}</section></>
}
