import React,{useCallback,useEffect,useLayoutEffect,useRef,useState} from "react";
import {Lure} from "../components/lure";
import {Depths,DepthsHandle,Sunk} from "../components/depths";
import {Logo,paint,plural,Tag} from "../components/ui";
import {SCENES} from "../game/scenes";
import {Hang} from "../tackle/tackle";
import {Foil} from "../tackle/foil";
import {LURES} from "../lures";
import {archive,mine,phone} from "../browser";
import {href} from "../router";
import {Marks} from "../../../shared/marks";
import {trickOf} from "../../../shared/tricks";
import {Pick,Shot,ShotError} from "./shot";
import {REPO} from "../../../shared/project";

const calm=()=>matchMedia("(prefers-reduced-motion:reduce)").matches;
const Get=({onGet,className="primary"}:{onGet:()=>void;className?:string})=><a className={className} href={archive(mine)} download onClick={onGet}>Скачать для {mine.whom}</a>;

function Hero({shot,shown,over,onGet}:HomeProps){
 return <section className="start">
  <div>
   <h1>Крючок находит уловки на сайтах</h1>
   <p className="lead">Надписи <mark style={paint("K6")}>только сегодня</mark>, <mark style={paint("K7")}>осталось 2 штуки</mark> и <mark style={paint("K8")}>нет, я не хочу экономить</mark> придуманы, чтобы вы купили не думая. {phone?"Покажите Крючку снимок экрана, и он отметит такие места и объяснит, что с вами делают.":"Расширение отмечает их прямо на странице и объясняет, что с вами делают."}</p>
   <div className="row">
    {phone?<Pick shot={shot} label={shot.busy?"Читаем надписи…":"Проверить снимок"}/>:<Get onGet={onGet}/>}
    <a className="secondary" href={href(phone?"text":"scan")}>{phone?"Проверить текст":"Попробовать на сайте"}</a>
   </div>
   <p className="hint">Бесплатно, без регистрации.</p>
   <ShotError shot={shot}/>
  </div>
  {shown&&<Lure busy={shot.busy} tug={over}/>}
 </section>;
}

/** Ширина окна с примером до уменьшения: в этой вёрстке магазин помещается на экран целиком. */
const PLAN=900,NONE:Sunk[]=[];
/** Лески разной длины, чтобы приманки не висели строем. */
const LENGTHS=[.75,1,.5,.9,.62,1,.7];
/** Где стоит элемент внутри окна. Наклон и масштаб на offsetTop не влияют. */
function boxIn(el:HTMLElement,root:HTMLElement):[number,number,number,number]{
 let x=0,y=0;for(let e:HTMLElement|null=el;e&&e!==root;e=e.offsetParent as HTMLElement|null){x+=e.offsetLeft;y+=e.offsetTop}
 return [x,y,x+el.offsetWidth,y+el.offsetHeight];
}
/**
 * Учебный магазин в окне браузера. Крючок у адреса включает те же отметки, что ставит расширение.
 * На большом экране прокрутка наклоняет страницу, и под ней видно приманки.
 */
function Show(){
 const scene=SCENES[0],ids=Object.keys(scene.baits);
 const wrap=useRef<HTMLElement>(null),box=useRef<HTMLDivElement>(null),win=useRef<HTMLDivElement>(null),page=useRef<HTMLDivElement>(null),depths=useRef<DepthsHandle>(null),marks=useRef<Marks|null>(null),live=useRef(false);
 const [on,setOn]=useState(false),[open,setOpen]=useState(""),[baits,setBaits]=useState<Sunk[]>([]),[size,setSize]=useState({wide:false,k:1,height:0,room:0,unit:60});
 live.current=on;
 useLayoutEffect(()=>{
  const fit=()=>{
   const el=box.current!,w=win.current!;if(!el.offsetWidth)return;
   const wide=innerWidth>1000&&!calm(),room=innerHeight-84-56,k=wide?Math.min(1,el.offsetWidth/PLAN,room/w.offsetHeight):1;
   setSize({wide,k,height:w.offsetHeight,room,unit:Math.max(44,Math.min(68,el.offsetWidth/13))});
  };
  fit();const ro=new ResizeObserver(fit);ro.observe(box.current!);ro.observe(win.current!);addEventListener("resize",fit);return()=>{ro.disconnect();removeEventListener("resize",fit)};
 },[]);
 useLayoutEffect(()=>{if(size.wide)setBaits(ids.map((id,i)=>{const t=trickOf(scene.baits[id].code)!;return {id,kind:t.kind,name:t.name,bbox:boxIn(page.current!.querySelector(`[data-spot="${id}"]`)!,win.current!),weight:LENGTHS[i]}}))},[size.wide,size.height]);
 const tilt=useCallback(()=>{
  const el=wrap.current;if(!el)return;const r=el.getBoundingClientRect(),way=r.height-innerHeight,p=way>80&&!calm()?-r.top/(way*.66):0;
  // Долистали, а на крючок не нажали: показываем сами, иначе главное останется незамеченным.
  if(p>.03&&!live.current)setOn(true);
  depths.current?.to(live.current?p:0);el.toggleAttribute("data-deep",live.current&&p>.6);
 },[]);
 useEffect(()=>{tilt();addEventListener("scroll",tilt,{passive:true});addEventListener("resize",tilt);return()=>{removeEventListener("scroll",tilt);removeEventListener("resize",tilt)}},[tilt]);
 useEffect(()=>{
  if(!on){marks.current?.clear();setOpen("");tilt();return}
  marks.current||=new Marks(page.current!,id=>setOpen(id||""));
  marks.current.show(ids.map(id=>{const b=scene.baits[id],t=trickOf(b.code)!;return {id,el:page.current!.querySelector<HTMLElement>(`[data-spot="${id}"]`)!,phrase:t.kind==="hook"?undefined:b.text,name:t.name,color:t.color,why:t.why,advice:t.advice}}),{cast:true});
  tilt();
 },[on]);
 useEffect(()=>()=>marks.current?.clear(),[]);
 // Окно на виду, а человек не нажимает: через несколько секунд крючок забросится сам.
 useEffect(()=>{
  let t=0;const io=new IntersectionObserver(([e])=>{clearTimeout(t);if(e.isIntersecting)t=window.setTimeout(()=>{setOn(true);io.disconnect()},5000)},{threshold:.7});
  io.observe(win.current!);return()=>{clearTimeout(t);io.disconnect()};
 },[]);
 // Обёртка всегда одна и та же: при смене ширины окно не создаётся заново, и отметки на нём остаются.
 const shop=<div className="window" ref={win} style={size.wide?{width:PLAN,transform:`scale(${size.k})`}:undefined}>
  <div className="window-bar"><span className="window-address">abazhur.example</span>{!on&&<span className="window-here" aria-hidden="true">Нажмите сюда</span>}
   <button className="window-hook" aria-pressed={on} aria-label="Проверить эту страницу" onClick={()=>setOn(!on)}><Logo/>{on&&<b>{ids.length}</b>}</button></div>
  <div className="window-page" ref={page}><scene.View/></div>
 </div>;
 return <section className="show" ref={wrap}><div className="show-pin">
  <div className="show-text">
   <h2>Посмотрите, как это выглядит</h2>
   <p aria-live="polite">{on?`Нашлось ${ids.length} ${plural(ids.length,"уловка","уловки","уловок")}. Нажмите на любую, чтобы узнать, что она делает.`:"Это учебный магазин. Нажмите на крючок справа от адреса, будто расширение у вас уже стоит."}</p>
   {on&&<ul>{ids.map(id=><li key={id}><button aria-pressed={open===id} onClick={()=>marks.current?.open(id,{scroll:!size.wide})}><span>{scene.baits[id].text}</span><Tag code={scene.baits[id].code}/></button></li>)}</ul>}
   <p className="show-more">Под каждой уловкой висит приманка, которая ловит так же.</p>
  </div>
  <div className="show-scene" ref={box} style={size.wide?{height:size.room}:undefined}>
   <Depths ref={depths} width={PLAN} height={size.height} baits={size.wide?baits:NONE} room={size.room} unit={size.unit} active={open} label><div style={size.wide?{width:PLAN*size.k,height:size.height*size.k}:undefined}>{shop}</div></Depths></div>
 </div></section>;
}

/** Таймер, который торопит, пока идёт, и ничего не меняет, когда кончился. Фольга блестит, пока он давит. */
function Rush(){
 const box=useRef<HTMLParagraphElement>(null),[seen,setSeen]=useState(false),[left,setLeft]=useState(10),over=left===0;
 useEffect(()=>{const io=new IntersectionObserver(([e])=>setSeen(e.isIntersecting),{threshold:.6});io.observe(box.current!);return()=>io.disconnect()},[]);
 useEffect(()=>{if(!seen||over)return;const t=setTimeout(()=>setLeft(left-1),1000);return()=>clearTimeout(t)},[seen,left,over]);
 return <section className={"rush"+(over?" over":"")}>
  <h2>{over?"Ничего не случилось":"Решайте быстрее!"}</h2>
  <p className="rush-clock" ref={box} role="timer" aria-label={`Осталось секунд: ${left}`}><Foil/><span aria-hidden="true">00:{String(left).padStart(2,"0")}</span></p>
  <div className="rush-text">{over
   ?<><p>В магазинах бывает так же. Исследователи дождались нуля у 393 таймеров: у 157 отсчёт начался заново или скидка осталась. <a href="https://arxiv.org/abs/1907.07032" target="_blank" rel="noreferrer">Исследование 2019 года</a></p><p>Расширение запоминает таймеры и скажет, если какой-то пошёл по второму кругу.</p><button className="secondary" onClick={()=>setLeft(10)}>Запустить ещё раз</button></>
   :<p>Осталось несколько секунд. Потом может быть поздно.</p>}</div>
 </section>;
}

/** Перемёт: одна верёвка через всю ширину и девять поводков. */
function Rack(){
 const [at,setAt]=useState(5),[hover,setHover]=useState(-1),lure=LURES[at],tabs=useRef<(HTMLButtonElement|null)[]>([]),strip=useRef<HTMLDivElement>(null);
 // На телефоне перемёт прокручивается: выбранная приманка всегда посередине.
 const centre=(i:number,behavior:ScrollBehavior)=>{const el=strip.current,b=tabs.current[i];if(el&&b&&el.scrollWidth>el.clientWidth)el.scrollTo({left:b.offsetLeft-(el.clientWidth-b.offsetWidth)/2,behavior})};
 useEffect(()=>{const io=new IntersectionObserver(([e])=>{if(e.isIntersecting){centre(at,"auto");io.disconnect()}},{rootMargin:"400px"});io.observe(strip.current!);return()=>io.disconnect()},[]);
 const pick=(i:number)=>{setAt(i);centre(i,calm()?"auto":"smooth")};
 const sag=(i:number)=>{const x=(i+.5)/LURES.length*2-1;return 1-x*x};
 const key=(e:React.KeyboardEvent)=>{const step=e.key==="ArrowRight"?1:e.key==="ArrowLeft"?-1:0;if(!step)return;e.preventDefault();const next=(at+step+LURES.length)%LURES.length;pick(next);tabs.current[next]?.focus({preventScroll:true})};
 return <section className="rack">
  <header><h2>Девять уловок, которые он знает</h2></header>
  <div className="rack-scroll" ref={strip}><div className="rack-line" role="tablist" aria-label="Уловки" onKeyDown={key}>
   <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0Q50 200 100 0" vectorEffect="non-scaling-stroke"/></svg>
   {LURES.map((l,i)=><button key={l.code} ref={el=>{tabs.current[i]=el}} role="tab" id={"tab-"+l.code} aria-selected={at===i} aria-controls="rack-card" tabIndex={at===i?0:-1} style={{"--sag":sag(i),...paint(l.code)} as React.CSSProperties}
     onClick={()=>pick(i)} onPointerEnter={()=>setHover(i)} onPointerLeave={()=>setHover(-1)}>
    <Hang kind={l.kind} active={hover===i}/><span>{l.name}</span></button>)}
  </div></div>
  <div className="rack-card" id="rack-card" role="tabpanel" aria-labelledby={"tab-"+lure.code} key={lure.code} style={paint(lure.code)}>
   <div><h3>{lure.name}</h3><p>{lure.why}</p><p>{lure.advice}</p></div>
   <dl><div><dt>Как пишут</dt><dd><mark>{lure.bait}</mark></dd></div><div><dt>Как было бы честно</dt><dd>{lure.honest}</dd></div></dl>
   <p className="rack-about">{lure.lure} {lure.about}</p>
  </div>
 </section>;
}

const WAYS=[
 ["scan","Снимок экрана","Покажите картинку с сайта или из приложения, и Крючок отметит уловки на ней."],
 ["text","Текст","Вставьте письмо или объявление. Уловки подсветятся сразу."],
 ["fact","Правда ли это","Впишите то, в чём сомневаетесь, и Крючок найдёт, что об этом известно."],
 ["terms","Условия","Вставьте договор или правила подписки. Крючок найдёт автопродление, доплаты и то, кому отдают ваши данные."],
] as const;
function Ways(){
 return <section className="ways"><h2>Можно ничего не устанавливать</h2>
  <div>{WAYS.map(([key,name,text])=><a key={key} href={href(key)}><span className="ways-hook" aria-hidden="true"><i/><svg viewBox="0 0 26 32" fill="none"><path d="M17 0v21a6.5 6.5 0 0 1-13 0v-4l4.5 4" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg></span><strong>{name}</strong><span>{text}</span></a>)}</div>
 </section>;
}

const PARTS=[
 ["Читает надписи на картинках","Tesseract","https://github.com/tesseract-ocr/tesseract","Лицензия Apache 2.0."],
 ["Сравнивает фразы по смыслу","RuBERT-tiny","https://huggingface.co/cointegrated/rubert-tiny","Лицензия MIT."],
 ["Узнаёт уловки и прикидывает, куда посмотрят сначала","Две наши модели",REPO+"/tree/main/models","В проекте есть и скрипты, которыми мы их обучали."],
];
/** Из чего сделан Крючок: код и модели, которые можно открыть и проверить. */
function Open(){
 return <section className="open-source"><div><h2>Код и модели открыты</h2>
   <p>Можно посмотреть, как Крючок устроен внутри. Снимки и тексты разбирают маленькие модели на его сервере, чужим нейросетям они не достаются.</p>
   <a className="secondary" href={REPO} target="_blank" rel="noreferrer">Открыть проект на GitHub</a></div>
  <dl>{PARTS.map(([what,name,url,note])=><div key={what}><dt>{what}</dt><dd><a href={url} target="_blank" rel="noreferrer">{name}</a>. {note}</dd></div>)}</dl>
 </section>;
}

function Questions(){
 return <section className="faq"><h2>Что обычно спрашивают</h2><div>
  <details><summary>Увидит ли расширение мои пароли и карты?</summary><p>Нет. Страницы с полем для пароля, почту и переписку оно не читает. Там, где вводят номер карты, оно смотрит только на условия оплаты. То, что вы печатаете в полях, не читает нигде.</p></details>
  <details><summary>Куда уходят данные?</summary><p>Страницу расширение проверяет внутри браузера и никуда не отправляет. На сервер Крючка попадает только то, что вы отправили сами: снимок экрана, текст или утверждение. Снимки там не сохраняются. Утверждение сервер ищет в Википедии, а если подключён Google Fact Check, то и там. Если включить поиск за рубежом, фразу и найденное переведёт нейросеть через сервис OpenRouter.</p></details>
  <details><summary>Если ничего не нашлось, магазину можно верить?</summary><p>Нет. Крючок знает девять уловок и часть русских фраз пропускает. Честный ли магазин, он не проверяет.</p></details>
  <details><summary>Почему расширения нет в магазине Chrome?</summary><p>Это учебный проект, туда его не отправляли. Поэтому ставить придётся вручную, <a href={href("extension")}>по шагам</a>.</p></details>
 </div></section>;
}

/** Кнопка висит на крючке. */
function Close({shot,onGet}:{shot:Shot;onGet:()=>void}){
 return <section className="close"><h2>{phone?"Проверьте то, что видите":"Поставьте себе Крючок"}</h2>
  <Hang kind="hook" fixed className="close-hook" style={{"--u":84} as React.CSSProperties}><span className="close-button">{phone?<Pick shot={shot} label={shot.busy?"Читаем надписи…":"Проверить снимок"}/>:<Get onGet={onGet}/>}</span></Hang>
  <p>{phone?"Расширение ставится на компьютер: откройте этот сайт там.":"Работает в Chrome, Яндекс Браузере, Edge, Opera и Firefox."}</p></section>;
}

type HomeProps={shot:Shot;shown:boolean;over:boolean;onGet:()=>void};
export function Home(props:HomeProps){
 return <div className="land"><Hero {...props}/><Rush/><Show/><Rack/><Ways/><Open/><Questions/><Close {...props}/></div>;
}
