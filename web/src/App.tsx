import React,{useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {api} from "./api";
import {history,saveEntry} from "./history";
import {Screenshot} from "./features/screenshot";
import {TextAnalysis} from "./features/text-analysis";
import {Fact} from "./features/fact-check";
import {Terms} from "./features/terms";
import {History} from "./features/history";
import {Info} from "./features/methodology";
const tabs=[["scan","Скриншот"],["text","Текст"],["fact","Источники"],["terms","Условия"],["history","История"],["info","О методике"]] as const;
type Tab=typeof tabs[number][0];
export function App(){const [tab,setTab]=useState<Tab>("scan"),[items,setItems]=useState(history),[toast,setToast]=useState("");const health=useQuery({queryKey:["health"],queryFn:()=>api<{status:string;ocr:{available:boolean}}>("/health")});
 function save(m:string,t:string,r:unknown){try{setItems(saveEntry(m,t,r));setToast("Сохранено локально")}catch{setToast("Не удалось сохранить: хранилище переполнено или недоступно")}setTimeout(()=>setToast(""),3500)}
 return <div className="shell"><aside><div className="brand"><div className="logo">К</div><div><strong>крючок</strong><small>Проверяй осознанно</small></div></div><nav>{tabs.map(([k,label],i)=><button aria-label={label} onClick={()=>setTab(k)} key={k} className={tab===k?"active":""}><span className="navnumber">0{i+1}</span> {label}</button>)}</nav><div className="sidebar-bottom"><span className={"status "+(health.data?.ocr.available?"online":"offline")}/>{health.data?.ocr.available?"Сервис готов":health.isPending?"Проверка…":"Проверьте сервер"}<p>Локальная обработка<br/>Учебная версия 1.2</p></div></aside><main><div className="top"><span>Цифровая гигиена / Лаборатория</span><span>RU • EN</span></div>
 {/* Keep tabs mounted to preserve unfinished results. */}<div hidden={tab!=="scan"}><Screenshot onSave={save}/></div><div hidden={tab!=="text"}><TextAnalysis onSave={save}/></div><div hidden={tab!=="fact"}><Fact onSave={save}/></div><div hidden={tab!=="terms"}><Terms onSave={save}/></div><div hidden={tab!=="history"}><History items={items} setItems={setItems}/></div><div hidden={tab!=="info"}><Info/></div><footer>Крючок © Учебный проект · А.А. Ермолаев, Д.М. Дыдин · Проверка сигналов, а не обвинение сайта.</footer></main>{toast&&<div className="toast" role="status">{toast}</div>}</div>
}
