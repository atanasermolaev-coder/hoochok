import {Finding,ScanPage,privacy,purchase} from "../shared";
import {plural,trickOf} from "../../../shared/tricks";
import {$,ask,button,busy,el,input,label,outside,press,status} from "../ui";
import * as history from "../history";
/* Проверка открытой страницы. Начинается сама, как только открылось окно. */
type Mode="signals"|"purchase"|"privacy";
const NAMES:Record<Mode,string>={signals:"Уловки",purchase:"Подписка и оплата",privacy:"Личные данные"};
/** Размер готовых картинок в папке lures. */
const LURES:Record<string,[number,number]>={devil:[160,212],popper:[120,250],wobbler:[150,242],balance:[250,150],spoon:[136,324],spinner:[140,272],jig:[106,156],soft:[136,230],hook:[172,204]};
let tab:chrome.tabs.Tab|undefined,mode:Mode="signals",page:ScanPage|undefined;

function hang(found:Finding[]){
 const box=$("catch"),kinds=new Map<string,number>();
 for(const f of found){const kind=trickOf(f.code)?.kind;if(kind)kinds.set(kind,(kinds.get(kind)||0)+(f.count||1))}
 const list=kinds.size?[...kinds]:[["hook",1] as [string,number]],k=Math.min(.4,(list.length>1?212:120)/list.reduce((n,[kind])=>n+LURES[kind][0]+4,0)),most=Math.max(...list.map(([,n])=>n));
 box.replaceChildren(...list.map(([kind,n],i)=>{
  const [w,h]=LURES[kind],img=el("img");img.src=`lures/${kind}.webp`;img.alt="";img.width=Math.round(w*k);img.height=Math.round(h*k);
  const line=el("i"),rig=el("span","rig",line,img);line.style.height=Math.round((146-h*k)*(.22+.6*n/most))+"px";rig.style.setProperty("--i",String(i));return rig;
 }));
}
const titles=(list:[string,string,string][],found:Finding[])=>list.map(r=>r[1]).filter(t=>!found.some(f=>f.title===t)).map(t=>t.toLowerCase()).join(", ");

function show(r:ScanPage){
 page=r;const n=r.findings.length,list=$("findings"),summary=$("summary"),site=tab?.url?.match(/^https?:\/\/([^/]+)/)?.[1]?.replace(/^www\./,"")||"";
 list.replaceChildren();$("page-bar").hidden=!n;button("save-page").textContent="Сохранить";hang(mode==="signals"?r.findings:[]);
 const head=(title:string,...rest:(Node|string)[])=>summary.replaceChildren(el("h1","",title),...(site&&!r.skipped?[el("p","site",site)]:[]),...rest.map(x=>typeof x==="string"?el("p","",x):x));
 if(r.skipped)head("Эту страницу не проверить",r.skipped);
 else if(mode==="signals")n?head(`${plural(n,"Нашлась","Нашлись","Нашлось")} ${n} ${plural(n,"уловка","уловки","уловок")}`):head("Уловок не нашлось","Но сайту это не гарантия: Крючок мог что-то пропустить.");
 else if(mode==="purchase")n?head(`${plural(n,"Нашлось","Нашлись","Нашлось")} ${n} ${plural(n,"условие","условия","условий")}`):head("Условий не нашлось","Откройте тарифы, корзину или текст договора и нажмите на крючок ещё раз.");
 else n?head(`${plural(n,"Нашёлся","Нашлись","Нашлось")} ${n} ${plural(n,"пункт","пункта","пунктов")} о ваших данных`):head("О данных здесь ничего нет",r.policyLinks?.length?"Но нашлась ссылка на политику конфиденциальности. Откройте её и нажмите на крючок ещё раз.":"Поищите внизу сайта политику конфиденциальности и откройте её.");
 for(const l of r.policyLinks||[])list.append(el("p","",outside(l.url,l.title)));
 // Одинаковые уловки собираем вместе: одно объяснение, под ним все фразы.
 const groups=new Map<string,Finding[]>();for(const f of r.findings)groups.set(f.title,[...(groups.get(f.title)||[]),f]);
 for(const [title,rows] of groups)list.append(el("section","group",label(title,rows[0].color),el("p","why",rows[0].reason),
  ...rows.map(f=>{const b=press(f.quote,"quote",()=>void jump(f.id));b.title="Показать на странице";if((f.count||1)>1)b.append(el("b","","×"+f.count));return b})));
 if(!r.skipped&&n&&mode!=="signals"){const absent=titles(mode==="purchase"?purchase:privacy,r.findings);if(absent)list.append(el("p","small muted","Не нашлось: "+absent+". Возможно, это на другой странице."))}
 for(const w of r.warnings||[])list.append(el("p","small muted",w));
 $("modes").replaceChildren(...(Object.keys(NAMES) as Mode[]).filter(m=>m!==mode).map(m=>press(NAMES[m],"secondary",()=>void scan(m))));
}
async function scan(next:Mode=mode,highlight=input("marks").checked){
 mode=next;status("");if(tab?.id===undefined){show({url:"",findings:[],mode,skipped:"Откройте сайт и нажмите на крючок ещё раз."});return}
 try{show(await ask<ScanPage>({type:"START_SCAN",tabId:tab.id,mode,highlight}))}catch(e){show({url:"",findings:[],mode,skipped:e instanceof Error?e.message:"Обновите страницу и попробуйте ещё раз."})}
}
async function jump(id:string){
 if(tab?.id===undefined)return;
 try{
  if(!input("marks").checked){input("marks").checked=true;await scan(mode,true)}
  const r=await ask({type:"JUMP",tabId:tab.id,id});if(!r?.ok){await scan(mode,true);status("Страница изменилась, проверили её ещё раз.")}
 }catch{status("Страница закрыта или обновилась. Откройте окно Крючка ещё раз.",true)}
}
export function setupPage(current:chrome.tabs.Tab|undefined,highlight:boolean,start:boolean){
 tab=current;input("marks").checked=highlight;
 input("marks").onchange=()=>{if(input("marks").checked)void scan(mode,true);else if(tab?.id!==undefined)void ask({type:"CLEAR",tabId:tab.id}).catch(()=>{})};
 button("save-page").onclick=()=>void busy("save-page",async()=>{if(page?.findings.length){await history.add(NAMES[mode],tab?.title?.slice(0,120)||page.url,page);button("save-page").textContent="Сохранено"}});
 if(start)void scan("signals",highlight);
}
