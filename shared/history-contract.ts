/** Запись истории. Дата в ней — время самой проверки, а не нажатия «Сохранить». */
export type HistoryEntry={
 id:string;date:string;checkedAt:string;savedAt:string;mode:string;title:string;subject:string;outcome:string;links:string[];result:unknown;
 /** Весь проверенный текст: по нему проверку можно открыть снова. */
 input?:string;
 /** У записи есть снимок. Он лежит отдельно, см. pictures.ts. */
 picture?:boolean;
 /** Адрес страницы, которую проверяли. */
 page?:string;
};
export type Extra={input?:string;page?:string};
/** Что именно проверяли: от этого зависит, где запись открывать. */
export type Kind="shot"|"text"|"page"|"verify"|"advertising"|"compare"|"conditions"|"privacy";
const record=(value:unknown):Record<string,unknown>=>value&&typeof value==="object"&&!Array.isArray(value)?value as Record<string,unknown>:{};
const words=(value:unknown)=>typeof value==="string"?value:"";
const list=(value:unknown):unknown[]=>Array.isArray(value)?value:[];
function safeUrl(value:unknown):string|undefined{
 try{if(typeof value!=="string")return;const u=new URL(value);if(!["https:","http:"].includes(u.protocol)||u.username||u.password)return;return u.href}catch{return}
}
/** Адрес без рекламных меток: они длинные и к самой странице отношения не имеют. */
function pageUrl(value:unknown):string|undefined{
 const url=safeUrl(value);if(!url)return;
 const u=new URL(url);u.hash="";for(const key of [...u.searchParams.keys()])if(/^(?:utm_\w+|yclid|ysclid|gclid|fbclid|_openstat)$/i.test(key))u.searchParams.delete(key);
 return u.href;
}
const time=(value:unknown)=>typeof value==="string"&&!Number.isNaN(Date.parse(value))?value:undefined;
export function kindOf(e:{mode:string;result:unknown}):Kind{
 const r=record(e.result),mode=words(r.mode)||e.mode;
 if(Array.isArray(r.blocks))return "shot";
 if(Array.isArray(r.findings))return "page";
 if(Array.isArray(r.categories))return /privacy|Конфиденциальность|Личные данные/.test(mode)?"privacy":"conditions";
 if(/^(?:advertising|compare)$/.test(mode))return mode as Kind;
 return Array.isArray(r.sources)?"verify":"text";
}
export function makeEntry(mode:string,title:string,result:unknown,{input,page}:Extra={}):HistoryEntry{
 const r=record(result),now=new Date().toISOString(),checkedAt=time(r.completedAt)||time(r.checkedAt)||now,findings=list(r.findings);
 const urls=[r.url,record(r.origin).url,...list(r.sources).map(s=>record(s).url),...findings.map(s=>record(s).href),...list(r.evidence).map(e=>record(e).url)];
 // Картинки в саму запись не попадают: им в памяти браузера отведено другое место.
 const {heatmap,image,screenshot,...rest}=r,at=pageUrl(page);
 return {
  id:crypto.randomUUID(),date:checkedAt,checkedAt,savedAt:now,mode:words(r.mode)||mode,title:title.slice(0,250),subject:words(r.claim)||title.slice(0,2000),
  outcome:words(r.verdict)||words(r.summary)||(typeof r.awmi==="number"?`AWMI ${r.awmi.toFixed(3)}`:`Найдено: ${findings.length}`),
  links:[...new Set(urls.map(safeUrl).filter((url):url is string=>Boolean(url)))].slice(0,100),result:rest,
  ...(input?{input:input.slice(0,20000)}:{}),...(at?{page:at}:{}),
 };
}
/** Записи прежних версий читаются без потерь. */
export function migrateEntry(value:unknown):HistoryEntry|undefined{
 const item=record(value);if(typeof item.id!=="string"||typeof item.title!=="string")return;
 // Раньше хранили только время сохранения. Время самой проверки не выдумываем.
 const at=time(item.checkedAt)||time(record(item.result).completedAt)||time(item.date)||new Date().toISOString();
 const derived=makeEntry(words(item.mode)||"История",item.title,item.result,{input:words(item.input),page:words(item.page)});
 return {...derived,id:item.id,date:at,checkedAt:at,savedAt:time(item.savedAt)||time(item.date)||at,subject:words(item.subject)||derived.subject,outcome:words(item.outcome)||derived.outcome,
  links:Array.isArray(item.links)?item.links.map(safeUrl).filter((u):u is string=>Boolean(u)):derived.links,...(item.picture===true?{picture:true}:{})};
}
/** «Сегодня», «Вчера» или «24 декабря»: заголовок над записями одного дня. */
export function dayOf(date:string,now=new Date()):string{
 const d=new Date(date),start=(x:Date)=>new Date(x.getFullYear(),x.getMonth(),x.getDate()).getTime(),ago=Math.round((start(now)-start(d))/864e5);
 return ago===0?"Сегодня":ago===1?"Вчера":d.toLocaleDateString("ru-RU",{day:"numeric",month:"long",...(d.getFullYear()===now.getFullYear()?{}:{year:"numeric"})}).replace(" г.","");
}
export const clock=(date:string)=>new Date(date).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"});
