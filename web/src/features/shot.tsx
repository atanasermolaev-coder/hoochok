import React,{useEffect,useRef,useState} from "react";
import {useMutation} from "@tanstack/react-query";
import {api,Scan} from "../api";
import {Entry} from "../history";
import {getPicture} from "../../../shared/pictures";
/** Одна проверка скриншота на всё приложение: начать её можно и с главной, и со страницы «Снимок экрана». */
export function useShot(onReady:()=>void){
 const [file,setFile]=useState<File|null>(null),[url,setUrl]=useState(""),[error,setError]=useState(""),[old,setOld]=useState<Scan|null>(null);
 const scan=useMutation({mutationFn:(f:File)=>api<Scan>("/analyze",f),onSuccess:onReady});
 useEffect(()=>()=>{if(url)URL.revokeObjectURL(url)},[url]);
 function choose(f:File){
  if(scan.isPending)return;
  if(!["image/png","image/jpeg","image/webp"].includes(f.type)){setError("Это не картинка или редкий формат. Нужен PNG, JPEG или WebP.");return}
  if(f.size>8*1024*1024){setError("Файл больше 8 МБ. Вырежьте из снимка нужную часть.");return}
  setError("");setOld(null);setFile(f);setUrl(URL.createObjectURL(f));scan.mutate(f);
 }
 /** Проверка из истории: тот же снимок и тот же ответ, сервер для этого не нужен. */
 async function open(e:Entry){
  const kept=e.picture?await getPicture(e.id).catch(()=>undefined):undefined;
  scan.reset();setError("");setFile(null);setUrl(kept?URL.createObjectURL(kept.shot):"");setOld({...e.result as Scan,heatmap:kept?.map||""});
 }
 async function demo(name:"pressure"|"neutral"){
  try{const r=await fetch("/demo/"+name+".png");if(!r.ok)throw Error();choose(new File([await r.blob()],name+".png",{type:"image/png"}))}
  catch{setError("Пример не загрузился. Проверьте интернет и попробуйте ещё раз.")}
 }
 return {file,url,result:old||scan.data,busy:scan.isPending,error:error||scan.error?.message||"",canRetry:Boolean(scan.error&&file),
  retry:()=>{if(file)scan.mutate(file)},choose,demo,open,reset:()=>{scan.reset();setOld(null);setError("")}};
}
export type Shot=ReturnType<typeof useShot>;
/** Файл можно перетащить в любое место страницы или вставить из буфера. */
export function useFileDrop(on:boolean,choose:(f:File)=>void){
 const [over,setOver]=useState(false),act=useRef(choose);act.current=choose;
 useEffect(()=>{
  if(!on)return;let depth=0;const files=(e:DragEvent)=>Boolean(e.dataTransfer?.types.includes("Files"));
  const paste=(e:ClipboardEvent)=>{const f=Array.from(e.clipboardData?.items||[]).find(x=>x.type.startsWith("image/"))?.getAsFile();if(f){e.preventDefault();act.current(f)}};
  const enter=(e:DragEvent)=>{if(files(e)){depth++;setOver(true)}},leave=(e:DragEvent)=>{if(files(e)&&--depth<=0){depth=0;setOver(false)}},hold=(e:DragEvent)=>{if(files(e))e.preventDefault()};
  const drop=(e:DragEvent)=>{if(!files(e))return;e.preventDefault();depth=0;setOver(false);const f=e.dataTransfer?.files[0];if(f)act.current(f)};
  addEventListener("paste",paste);addEventListener("dragenter",enter);addEventListener("dragleave",leave);addEventListener("dragover",hold);addEventListener("drop",drop);
  return()=>{setOver(false);removeEventListener("paste",paste);removeEventListener("dragenter",enter);removeEventListener("dragleave",leave);removeEventListener("dragover",hold);removeEventListener("drop",drop)};
 },[on]);
 return over;
}
export function Pick({label,shot,className="primary"}:{label:string;shot:Shot;className?:string}){
 return <label className={"pick "+className}>{label}<input type="file" aria-label={label} disabled={shot.busy} accept="image/png,image/jpeg,image/webp" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)shot.choose(f)}}/></label>;
}
export function ShotError({shot}:{shot:Shot}){
 return shot.error?<p role="alert" className="error">{shot.error} {shot.canRetry&&<button className="link" onClick={shot.retry}>Попробовать ещё раз</button>}</p>:null;
}
