import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from "react";
import {Block,Scan} from "../api";
import {Depths,DepthsHandle,Sunk} from "../components/depths";
import {dec,Marked,paint,pct,plural,Save,Switch} from "../components/ui";
import {Keeper} from "../App";
import {Hang} from "../tackle/tackle";
import {system} from "../browser";
import {href} from "../router";
import {HEAT_SCALE,heatPicture} from "../../../shared/attention";
import {certain,certainty,trickOf} from "../../../shared/tricks";
import {fileDate,reportPicture,saveFile} from "../../../shared/report";
import {Pick,Shot,ShotError} from "./shot";

const Key=({children}:{children:React.ReactNode})=><kbd>{children}</kbd>;
/** Сделать снимок умеют не все: показываем способ для того устройства, с которого зашли. */
const HOW:Record<typeof system,[string,React.ReactNode]>={
 windows:["Windows",<>Нажмите <Key>Win</Key> + <Key>Shift</Key> + <Key>S</Key> и обведите страницу мышью. Потом вернитесь сюда и нажмите <Key>Ctrl</Key> + <Key>V</Key>.</>],
 mac:["Mac",<>Нажмите <Key>⌘</Key> + <Key>Ctrl</Key> + <Key>Shift</Key> + <Key>4</Key> и обведите страницу. Потом вернитесь сюда и нажмите <Key>⌘</Key> + <Key>V</Key>.</>],
 iphone:["iPhone",<>Нажмите сразу боковую кнопку и громкость вверх. Потом выберите снимок здесь.</>],
 android:["Android",<>Нажмите сразу питание и громкость вниз. Потом выберите снимок здесь.</>],
 linux:["Linux",<>Нажмите <Key>PrtSc</Key> и обведите страницу. Потом вернитесь сюда и нажмите <Key>Ctrl</Key> + <Key>V</Key>.</>],
};

/** Пока файла нет: место, куда его положить. Снимок висит на крючке, пока его читают. */
function Drop({shot}:{shot:Shot}){
 const example=(name:"pressure"|"neutral",label:string)=><button className="sample" disabled={shot.busy} onClick={()=>shot.demo(name)}><img src={`/demo/${name}.png`} width="900" height="660" loading="lazy" alt=""/><strong>{label}</strong></button>;
 return <>
  <header className="title"><h1>Проверьте снимок экрана</h1><p>Подойдёт магазин, реклама, новость, приложение. Лишь бы на картинке был текст.</p></header>
  <div className="drop-row">
   <div className={"drop"+(shot.busy?" busy":"")}>
    <Hang kind="hook" fixed className="drop-hook" style={{"--u":shot.busy?46:84} as React.CSSProperties}>{shot.busy&&<img className="drop-shot" src={shot.url} alt=""/>}</Hang>
    <div className="drop-text"><p className="drop-title" role="status">{shot.busy?"Читаем надписи…":"Перетащите снимок сюда"}</p>
     {!shot.busy&&<Pick shot={shot} label="Выбрать файл"/>}<ShotError shot={shot}/></div>
   </div>
   <aside className="drop-side">
    <section className="how"><h2>Как сделать снимок</h2><p>{HOW[system][1]}</p>
     <details><summary>На другом устройстве</summary><dl>{Object.entries(HOW).filter(([k])=>k!==system).map(([k,[name,text]])=><div key={k}><dt>{name}</dt><dd>{text}</dd></div>)}</dl></details></section>
    <section className="samples"><h2>Или возьмите готовый</h2><div>{example("pressure","С уловками")}{example("neutral","Без уловок")}</div></section>
   </aside>
  </div>
  <p className="fine">PNG, JPEG или WebP до 8 МБ. Снимок уходит на сервер Крючка и там не сохраняется.</p>
 </>;
}

/** Снимок с пронумерованными рамками. Номера и цвета те же, что в списке рядом. */
function Picture({url,scan,found,active,pick,eyes,power}:{url:string;scan:Scan;found:Block[];active:string;pick:(id:string)=>void;/** Показать карту внимания. */eyes:boolean;/** Насколько она видна, от 0 до 100. */power:number}){
 const shot=useRef<HTMLImageElement>(null),map=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  if(!eyes)return;let off=false;const source=new Image();
  source.onload=async()=>{
   await shot.current?.decode().catch(()=>{});const out=map.current;if(off||!out||!shot.current)return;
   const drawn=heatPicture(shot.current,source);out.width=drawn.width;out.height=drawn.height;out.getContext("2d")?.drawImage(drawn,0,0);
  };
  source.src=scan.heatmap;return()=>{off=true};
 },[eyes,scan]);
 return <div className={"picture"+(eyes?" hot":"")}><img ref={shot} src={url} width={scan.width} height={scan.height} alt="Ваш снимок"/>
  {eyes&&<canvas ref={map} style={{opacity:power/100}} role="img" aria-label="Карта внимания: чем краснее место, тем раньше туда посмотрят"/>}
  {found.map((b,i)=>{const [x,y,r,d]=b.bbox;return <button key={b.id} className="spotted" style={{...paint(b.techniques[0].code),left:x/scan.width*100+"%",top:y/scan.height*100+"%",width:(r-x)/scan.width*100+"%",height:(d-y)/scan.height*100+"%"}} aria-label={`${i+1}. ${b.text.slice(0,100)}`} aria-pressed={b.id===active} onClick={()=>pick(b.id)}><b>{i+1}</b></button>})}
 </div>;
}

function Result({shot,scan,keep}:{shot:Shot;scan:Scan;keep:Keeper}){
 const [sure,setSure]=useState(false),all=useMemo(()=>scan.blocks.filter(b=>b.techniques.length).sort((a,b)=>b.contribution-a.contribution),[scan]),firm=useMemo(()=>all.filter(b=>b.techniques.some(certain)),[all]);
 const found=sure?firm:all,n=found.length,rest=useMemo(()=>scan.blocks.filter(b=>!b.techniques.length).sort((a,b)=>b.attention-a.attention),[scan]);
 const [active,setActive]=useState(""),[hover,setHover]=useState(""),[eyes,setEyes]=useState(false),[power,setPower]=useState(100),[deep,setDeep]=useState(false);
 const depths=useRef<DepthsHandle>(null),scene=useRef<HTMLDivElement>(null),[size,setSize]=useState({room:0,unit:56});
 const pick=(id:string)=>setActive(active===id?"":id);
 const baits=useMemo<Sunk[]>(()=>found.map(b=>({id:b.id,kind:trickOf(b.techniques[0].code)?.kind||"hook",name:b.text,bbox:b.bbox,weight:b.contribution})),[found]);
 useLayoutEffect(()=>{
  const fit=()=>{const w=scene.current?.offsetWidth||0,h=Math.min(innerHeight*.72,w*scan.height/scan.width);if(w)setSize({room:Math.max(h,400),unit:Math.min(70,w/Math.max(6,baits.length*1.6+2))})};
  fit();const ro=new ResizeObserver(fit);ro.observe(scene.current!);return()=>ro.disconnect();
 },[scan]);
 useEffect(()=>depths.current?.to(deep?1:0),[deep]);
 const {heatmap,...plain}=scan,bare=!shot.url,name="kruchok-"+fileDate(scan.completedAt);
 async function download(){const image=new Image();image.src=shot.url;await image.decode();saveFile(await reportPicture(image,scan),name+".png")}
 return <>
  <header className="title verdict"><h1>{n?`${n} ${plural(n,"уловка","уловки","уловок")} на этом снимке`:"Уловок не нашлось"}</h1>
   <div className="row"><button className="secondary" onClick={shot.reset}>Другой снимок</button>{!bare&&<button className="secondary" onClick={()=>void download()}>Скачать</button>}<Save kept={keep.has("shot",scan.completedAt)} onClick={()=>keep.save("Снимок экрана",shot.file?.name||"Снимок",plain,{shot:shot.file,map:heatmap})}/></div>
   {n?<p>Уловки забирают {pct(found.reduce((sum,b)=>sum+b.attention,0))} внимания. Индекс давления <span className="score">{dec(scan.awmi)}</span> из 1. <a href={href("info")}>Что это значит</a></p>:<p>Крючок знает не все приёмы и мог что-то пропустить. <span className="score" hidden>{dec(scan.awmi)}</span></p>}
  </header>
  <div className={"board"+(bare?" bare":"")}>
   <section className="stage" hidden={bare}>
    <div ref={scene} style={{minHeight:deep?size.room:undefined}}>
     <Depths ref={depths} width={scan.width} height={scan.height} baits={baits} room={size.room} unit={size.unit} active={hover||active}>
      <Picture url={shot.url} scan={scan} found={found} active={hover||active} pick={pick} eyes={eyes&&!deep} power={power}/>
     </Depths>
    </div>
    <div className="tools">
     <Switch label="Куда упадёт взгляд" checked={eyes&&!deep} onChange={on=>{setEyes(on);if(on)setDeep(false)}}/>
     {n>0&&<Switch label="Заглянуть под воду" checked={deep} onChange={setDeep}/>}
     {firm.length>0&&firm.length<all.length&&<Switch label="Скрыть сомнительные" checked={sure} onChange={setSure}/>}
     {eyes&&!deep&&<div className="heat"><span className="heat-scale">Посмотрят позже <i style={{background:HEAT_SCALE}}/> сразу</span><label>Карта <input type="range" min="0" max="100" value={power} style={{"--at":power+"%"} as React.CSSProperties} aria-label="Насколько видна карта" onChange={e=>setPower(+e.target.value)}/></label></div>}
     {(eyes||deep)&&<p className="muted small">{deep?"Чем глубже висит приманка, тем сильнее фраза бросается в глаза.":"Это прогноз модели, ваш взгляд никто не записывал."}</p>}
    </div>
   </section>
   <section>
    {n>0&&<ol className="found">{found.map((b,i)=>{const open=b.id===active;return <li key={b.id} style={paint(b.techniques[0].code)} onPointerEnter={()=>setHover(b.id)} onPointerLeave={()=>setHover("")}>
     <button aria-expanded={open} onClick={()=>pick(b.id)}><b className="number">{i+1}</b><span><Marked text={b.text.slice(0,220)} techniques={b.techniques}/><small>{b.techniques.map(t=>trickOf(t.code)?.name||t.name).join(", ")}</small></span></button>
     {open&&<div className="detail">{b.techniques.map(t=><p key={t.code}>{t.explanation} {t.advice} {certainty(t)}</p>)}<p className="small muted">Надпись забирает {pct(b.attention)} внимания, её вклад в индекс {dec(b.contribution,3)}.</p></div>}
    </li>})}</ol>}
    {rest.length>0&&<details className="rest" open={!n}><summary>{n?"Остальной текст":"Весь текст"} со снимка ({rest.length})</summary><p className="muted small">Справа доля внимания.</p>{rest.map(b=><p className="line" key={b.id}><span>{b.text}</span><span>{pct(b.attention)}</span></p>)}</details>}
    <p className="small muted">Это оценка по одному снимку. Правда ли то, что на нём написано, Крючок не проверял.</p>
    <ShotError shot={shot}/>
    <button className="link raw" onClick={()=>saveFile(new Blob([JSON.stringify(plain,null,2)],{type:"application/json"}),name+".json")}>Скачать данные в JSON</button>
   </section>
  </div>
 </>;
}

export function Screenshot({shot,keep}:{shot:Shot;keep:Keeper}){
 return shot.result&&!shot.busy?<Result key={shot.url+shot.result.completedAt} shot={shot} scan={shot.result} keep={keep}/>:<Drop shot={shot}/>;
}
