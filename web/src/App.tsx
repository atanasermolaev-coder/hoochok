import React,{useEffect,useRef,useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {api} from "./api";
import {history,saveEntry} from "./history";
import {CHECKS,go,href,usePage,Page} from "./router";
import {CheckTabs,Masthead} from "./components/masthead";
import {useFileDrop,useShot} from "./features/shot";
import {Home} from "./features/home";
import {Screenshot} from "./features/screenshot";
import {TextAnalysis} from "./features/text-analysis";
import {Fact} from "./features/fact-check";
import {Terms} from "./features/terms";
import {Game} from "./features/game";
import {History} from "./features/history";
import {Info} from "./features/info";
import {Extension} from "./features/extension";
import {REPO} from "../../shared/project";
declare const __APP_VERSION__:string;

export function App(){
 const page=usePage(),current=useRef(page);current.current=page;
 const [items,setItems]=useState(history),[toast,setToast]=useState("");
 const health=useQuery({queryKey:["health"],queryFn:()=>api<{status:string;ocr:{available:boolean}}>("/health")});
 // Снимок можно бросить и на главную: когда ответ готов, открываем разбор.
 const shot=useShot(()=>{if(current.current==="home")go("scan")});
 const over=useFileDrop(page==="home"||page==="scan",shot.choose);
 // Нажали «Скачать»: файл уже загружается, а мы показываем, что с ним делать.
 const [got,setGot]=useState(false),get=()=>{setGot(true);if(current.current!=="extension")setTimeout(()=>go("extension"),350)};
 const timer=useRef(0);
 function say(text:string){setToast(text);clearTimeout(timer.current);timer.current=window.setTimeout(()=>setToast(""),3500)}
 function save(mode:string,title:string,result:unknown){
  try{setItems(saveEntry(mode,title,result));say("Сохранено в истории")}
  catch{say("Не сохранилось: в браузере закончилось место")}
 }
 // Проверка началась или закончилась: показываем её с начала, даже если пример выбрали внизу страницы.
 useEffect(()=>{if(current.current==="scan")scrollTo({top:0,behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth"})},[shot.busy]);
 const broken=health.isError||health.data&&!health.data.ocr.available;
 // Разделы остаются в памяти: незаконченная проверка не пропадает при переходе.
 const tab=(key:Page,view:React.ReactNode)=><div className="page" hidden={page!==key} key={key}>{view}</div>;
 return <>
  <Masthead page={page}/>
  <main className={over?"dropping":undefined}>
   {CHECKS.includes(page)&&<CheckTabs page={page}/>}
   {broken&&page!=="home"&&<p className="down" role="alert">{health.isError?"Сервер Крючка не отвечает. Попробуйте обновить страницу через минуту.":"Сервер сейчас не читает текст с картинок. Остальные проверки работают."}</p>}
   {tab("home",<Home shot={shot} shown={page==="home"} over={over} onGet={get}/>)}
   {tab("scan",<Screenshot shot={shot} onSave={save}/>)}
   {tab("text",<TextAnalysis onSave={save}/>)}
   {tab("fact",<Fact onSave={save}/>)}
   {tab("terms",<Terms onSave={save}/>)}
   {tab("history",<History items={items} setItems={setItems}/>)}
   {tab("game",<Game/>)}
   {tab("info",<Info/>)}
   {tab("extension",<Extension got={got} onGet={get}/>)}
  </main>
  <footer>
   <span>Учебный проект А.А. Ермолаева и Д.М. Дыдина</span><span>Версия {__APP_VERSION__}</span>
   <a href={href("info")}>Как это работает</a><a href={href("extension")}>Расширение для браузера</a><a href={REPO} target="_blank" rel="noreferrer">Код на GitHub</a>
  </footer>
  {toast&&<div className="toast" role="status">{toast}</div>}
 </>;
}
