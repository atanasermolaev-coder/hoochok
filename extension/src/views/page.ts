import {Finding,Mode,ScanPage,privacy,purchase,siteOf} from "../shared";
import {plural,trickOf} from "../../../shared/tricks";
import {$,ask,el,input,label,outside,press,saver,status} from "../ui";
import * as history from "../history";
import {SURE,levelOf} from "../sureness";
import {extensionApi} from "../compat";
import {current,save,skip} from "./settings";
/* Проверка открытой страницы. Начинается сама, как только открылось окно. */
const NAMES:Record<Mode,string>={signals:"Уловки",purchase:"Подписка и оплата",privacy:"Личные данные"};
/** Размер готовых картинок в папке lures. */
const LURES:Record<string,[number,number]>={devil:[160,212],popper:[120,250],wobbler:[150,242],balance:[250,150],spoon:[136,324],spinner:[140,272],jig:[106,156],soft:[136,230],sabiki:[120,276],hook:[172,204]};
let tab:chrome.tabs.Tab|undefined,mode:Mode="signals",page:ScanPage|undefined,hung="",later=0;

/** Улов висит на полосе под вкладками. Если он тот же, что и был, второй раз не забрасываем. */
function hang(found:Finding[]){
 const box=$("catch"),kinds=new Map<string,number>();
 for(const f of found){const kind=trickOf(f.code)?.kind;if(kind)kinds.set(kind,(kinds.get(kind)||0)+(f.count||1))}
 const list=kinds.size?[...kinds]:[["hook",1] as [string,number]],key=list.join();if(key===hung)return;hung=key;
 const room=Math.min(212,document.body.clientWidth-194),k=Math.min(.4,(list.length>1?room:120)/list.reduce((n,[kind])=>n+LURES[kind][0]+4,0)),most=Math.max(...list.map(([,n])=>n));
 box.replaceChildren(...list.map(([kind,n],i)=>{
  const [w,h]=LURES[kind],img=el("img");img.src=`lures/${kind}.webp`;img.alt="";img.width=Math.round(w*k);img.height=Math.round(h*k);
  const line=el("i"),rig=el("span","rig",line,img);line.style.height=Math.round((146-h*k)*(.22+.6*n/most))+"px";rig.style.setProperty("--i",String(i));return rig;
 }));
}
/** Найденные слова белые, остальное предложение серое: глаз сразу попадает куда нужно. */
function quote(f:Finding,pick:(f:Finding)=>void,hint:string){
 const at=f.phrase?f.quote.indexOf(f.phrase):-1,words=at<0||f.phrase!.length>f.quote.length-3?el("span","",f.quote):el("span","part",f.quote.slice(0,at),el("b","",f.phrase),f.quote.slice(at+f.phrase!.length));
 const b=press("","quote",()=>pick(f));b.title=hint;b.append(words);if((f.count||1)>1)b.append(el("i","","×"+f.count));
 const level=typeof f.sure==="number"?levelOf(f.sure):f.sure;
 if(level){const s=el("small","sure "+level,`Уверенность ${SURE[level].name}${typeof f.sure==="number"?`, ${f.sure}%`:""}`);s.title=SURE[level].why+" Процент — оценка по признакам, а не измеренная точность.";b.append(s)}
 return el("div","",b,f.note?el("p","note",f.note):null,f.link?el("p","note",outside(f.link,"Открыть документ")):null);
}
/** Одинаковые находки собираем вместе: одно объяснение, под ним все фразы. */
export function groups(found:Finding[],pick:(f:Finding)=>void,hint:string){
 const map=new Map<string,Finding[]>();for(const f of found)map.set(f.title,[...(map.get(f.title)||[]),f]);
 return [...map].map(([name,rows])=>el("section","group",label(name,rows[0].color),el("p","why",rows[0].reason),...rows.map(f=>quote(f,pick,hint))));
}
const count=(n:number,...forms:[string,string,string])=>`${n} ${plural(n,...forms)}`;
/** Заголовок и строка под ним. */
export function headline(m:string,n:number):[string,string]{
 if(m==="purchase")return n?[count(n,"условие","условия","условий"),"об оплате"]:["Об оплате ничего нет",""];
 if(m==="privacy")return n?[count(n,"пункт","пункта","пунктов"),"о ваших данных"]:["О данных ничего нет",""];
 return [n?count(n,"уловка","уловки","уловок"):"Уловок не нашлось",""];
}
const EMPTY:Record<Mode,string>={
 signals:"Крючок знает не все приёмы и мог что-то пропустить.",
 purchase:"Откройте тарифы, корзину или договор и проверьте ещё раз.",
 privacy:"Обычно политика лежит в самом низу сайта. Откройте её и проверьте ещё раз.",
};
function show(r:ScanPage){
 page=r;const n=r.findings.length,list=$("findings"),site=siteOf(tab?.url),[title,about]=headline(mode,n);
 hang(mode==="signals"?r.findings:[]);
 const head=(...inside:(Node|string|null)[])=>$("summary").replaceChildren(...inside.filter((x):x is Node|string=>Boolean(x)));
 if(r.paused)head(el("h1","","Этот сайт пропускаем"),el("p","",`Вы просили не проверять ${site}.`),press("Проверять снова","primary",()=>void skip(site,false).then(()=>scan())));
 else if(r.skipped)head(el("h1","","Эту страницу не проверить"),el("p","",r.skipped));
 else head(el("h1","",title),site?el("p","site",[about,"на "+site].filter(Boolean).join(" ")):null,n?null:el("p","",EMPTY[mode]));
 $("modes").hidden=Boolean(r.skipped);
 for(const x of document.querySelectorAll<HTMLInputElement>("#modes input")){x.checked=x.value===mode;x.nextElementSibling!.textContent=r.counts?.[x.value as Mode]?String(r.counts[x.value as Mode]):""}
 // На странице магазина одно-два условия, и список того, чего нет, только мешает. В самом документе он полезен.
 const absent=mode==="signals"||new Set(r.findings.map(f=>f.title)).size<3?"":(mode==="purchase"?purchase:privacy).map(x=>x[1]).filter(t=>!r.findings.some(f=>f.title===t)).map(t=>t.toLowerCase()).join(", ");
 list.replaceChildren(...groups(r.findings,f=>void jump(f),"Показать на странице"),
  ...(absent&&!r.skipped?[el("p","small muted","Не нашлось: "+absent+". Возможно, это на другой странице.")]:[]),...(r.warnings||[]).map(w=>el("p","small muted",w)),
  ...(n?[saver("link","Сохранить в историю",()=>history.add(NAMES[mode],tab?.title||r.url,r,{page:tab?.url||r.url}))]:[]));
 const pause=$("skip");pause.hidden=!site||Boolean(r.skipped)||!current().auto;pause.textContent="Не проверять "+site;
}
/** Что человек открыл: в политике ему нужны данные, в договоре и тарифах оплата. */
const topic=(t=tab):Mode=>{const s=`${t?.title||""} ${t?.url||""}`;return /политик\S*\s+(?:конфиденц|обработк|приватн|в\s+отнош)|персональн\S*\s+данн|privacy/i.test(s)?"privacy":/оферт|пользовательск\S*\s+соглашен|договор|тариф|подписк|oferta|terms|pricing/i.test(s)?"purchase":"signals"};
/** Первая проверка. Если уловок нет, а страница про оплату или про данные, сразу показываем это. */
async function begin(){await scan("signals");const about=topic();if(about!=="signals"&&page&&!page.findings.length&&page.counts?.[about])await scan(about)}
/** Проверить страницу и показать, что нашлось. */
export async function scan(next:Mode=mode,highlight=input("marks").checked){
 mode=next;status("");clearTimeout(later);if(tab?.id===undefined){show({url:"",findings:[],mode,skipped:"Откройте сайт и нажмите на крючок ещё раз."});return}
 const id=tab.id;let r:ScanPage;
 try{r=await ask<ScanPage>({type:"START_SCAN",tabId:id,mode,highlight})}catch(e){r={url:"",findings:[],mode,skipped:e instanceof Error?e.message:"Обновите страницу и попробуйте ещё раз."}}
 if(tab?.id!==id)return;show(r);
 // Таймеры проверяем по часам, и ответ приходит через несколько секунд: дополняем список.
 if(r.findings.some(f=>f.code==="K6"))later=window.setTimeout(()=>void refresh(),4500);
}
/** Взять последнюю проверку у самой страницы, ничего не проверяя заново. */
export async function refresh(){
 if(tab?.id===undefined)return;
 const r=await ask<ScanPage>({type:"GET_LAST",tabId:tab.id}).catch(()=>undefined);
 if(r&&!r.skipped&&r.mode===mode&&JSON.stringify(r.findings)!==JSON.stringify(page?.findings))show({...r,counts:{...page?.counts,...r.counts}});
}
type Place={ok:boolean;/** Лента догружается быстрее, чем до места можно долистать. */lost?:boolean;/** Где фраза оказалась на экране. */box?:{left:number;top:number;right:number;bottom:number};width?:number};
async function jump(f:Finding){
 if(tab?.id===undefined)return;
 const go=(id:string)=>ask<Place>({type:"JUMP",tabId:tab!.id,id});
 try{
  if(!input("marks").checked){input("marks").checked=true;await save({highlight:true});await scan(mode,true)}
  const now=()=>page?.findings.find(x=>x.code===f.code&&x.quote===f.quote);
  let r=await go(now()?.id||f.id);
  // Страница успела перестроиться: ищем ту же фразу заново.
  if(!r?.ok&&!r?.lost){await scan(mode,true);const again=now();if(again)r=await go(again.id)}
  if(r?.lost){status("Сюда не долистать: страница всё время догружается."+(f.link?" Откройте документ из списка.":""));$("status").scrollIntoView({block:"nearest"});return}
  if(!r?.ok){if(f.link)void extensionApi.tabs.create({url:f.link,openerTabId:tab.id});else status("Этого места на странице уже нет.");return}
  // Окно расширения заслоняет правый верхний угол. Если фраза под ним, уступаем место.
  if(r.box&&r.width&&!document.body.classList.contains("side")&&r.box.right>r.width-430&&r.box.top<620)close();
 }catch{status("Страница закрылась или обновилась. Откройте окно Крючка ещё раз.",true)}
}
/** Боковая панель живёт дольше одной страницы: перешли на другую вкладку, и она показывает её. */
export function watch(next:chrome.tabs.Tab|undefined){tab=next;void begin()}
export function setupPage(now:chrome.tabs.Tab|undefined,start:boolean){
 tab=now;input("marks").onchange=()=>{const on=input("marks").checked;void save({highlight:on}).then(()=>scan(mode,on))};
 for(const x of document.querySelectorAll<HTMLInputElement>("#modes input"))x.onchange=()=>void scan(x.value as Mode);
 $("skip").onclick=()=>void skip(siteOf(tab?.url),true).then(()=>scan());
 if(start)void begin();
}
