import React,{useEffect,useRef,useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {api} from "./api";
import {Entry,history,saveEntry} from "./history";
import {Kind,kindOf} from "../../shared/history-contract";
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
/** История глазами разделов: сохранить, узнать, сохранено ли уже, и показать запись, которую открыли. */
export type Keeper={save:(...x:Parameters<typeof saveEntry>)=>void;has:(kind:Kind,key?:string)=>boolean;opened:Entry|null};
/** Где открывать запись: на той же вкладке, где её проверяли. */
const PLACE:Partial<Record<Kind,Page>>={shot:"scan",text:"text",verify:"fact",advertising:"fact",compare:"fact",conditions:"terms",privacy:"terms"};

export function App(){
 const page=usePage(),current=useRef(page);current.current=page;
 const [items,setItems]=useState(history),[opened,setOpened]=useState<Entry|null>(null),[toast,setToast]=useState("");
 const health=useQuery({queryKey:["health"],queryFn:()=>api<{status:string;ocr:{available:boolean}}>("/health")});
 // Снимок можно бросить и на главную: когда ответ готов, открываем разбор.
 const shot=useShot(()=>{if(current.current==="home")go("scan")});
 const over=useFileDrop(page==="home"||page==="scan",shot.choose);
 // Нажали «Скачать»: файл уже загружается, а мы показываем, что с ним делать.
 // Без цвета всё видно и так: у каждой уловки есть название, у рамки номер. Выбор помним.
 const [plain,setPlain]=useState(()=>{try{return localStorage.getItem("kruchok-plain")==="1"}catch{return false}});
 useEffect(()=>{document.documentElement.classList.toggle("plain",plain);try{localStorage.setItem("kruchok-plain",plain?"1":"")}catch{/* не запомнится, и ладно */}},[plain]);
 const [got,setGot]=useState(false),get=()=>{setGot(true);if(current.current!=="extension")setTimeout(()=>go("extension"),350)};
 const timer=useRef(0);
 function say(text:string){setToast(text);clearTimeout(timer.current);timer.current=window.setTimeout(()=>setToast(""),3500)}
 const keep:Keeper={opened,
  save:(...x)=>void saveEntry(...x).then(list=>{setItems(list);say("Сохранено в истории")},()=>say("Не сохранилось: в браузере закончилось место")),
  // Снимок и поиск узнаём по времени проверки, остальное по самому тексту.
  has:(kind,key)=>Boolean(key)&&items.some(e=>kindOf(e)===kind&&(kind==="shot"||kind==="verify"?e.checkedAt:e.input)===key)};
 async function open(e:Entry){
  const kind=kindOf(e),place=PLACE[kind];if(!place)return;
  if(kind==="shot")await shot.open(e);else setOpened({...e});
  go(place);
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
   {tab("scan",<Screenshot shot={shot} keep={keep}/>)}
   {tab("text",<TextAnalysis keep={keep}/>)}
   {tab("fact",<Fact keep={keep}/>)}
   {tab("terms",<Terms keep={keep}/>)}
   {tab("history",<History items={items} shown={page==="history"} setItems={setItems} onOpen={e=>void open(e)}/>)}
   {tab("game",<Game/>)}
   {tab("info",<Info/>)}
   {tab("extension",<Extension got={got} onGet={get}/>)}
  </main>
  <footer>
   <span>Учебный проект А.А. Ермолаева и Д.М. Дыдина</span><span>Версия {__APP_VERSION__}</span>
   <a href={href("info")}>Как это работает</a><a href={href("extension")}>Расширение для браузера</a><a href={REPO} target="_blank" rel="noreferrer">Код на GitHub</a><button className="link" onClick={()=>setPlain(!plain)}>{plain?"Вернуть цвет":"Без цвета"}</button>
  </footer>
  {toast&&<div className="toast" role="status">{toast}</div>}
 </>;
}
