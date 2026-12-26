import {extensionApi} from "./compat";
/*
 * Память на обещания. Страница пишет «только сегодня» или запускает таймер, а Крючок запоминает, когда это увидел.
 * Если на другой день там то же самое или таймер пошёл заново, об этом стоит сказать.
 * Адрес страницы не храним: вместо него лежит число, по которому её можно узнать, но нельзя прочитать.
 */
export const MEMORY="seen:";
export type Seen={first:number;last:number;/** Когда должен был кончиться таймер. */end?:number};
export type Page={at:number;items:Record<string,Seen>};
export type Vow={key:string;kind:"day"|"stock"|"clock";end?:number};
const DAY=864e5,KEEP=90*DAY,MOST=400;

/** Число вместо адреса. */
export function hash(text:string){
 let a=0xdeadbeef,b=0x41c6ce57;for(let i=0;i<text.length;i++){const c=text.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}
 a=Math.imul(a^a>>>16,2246822507)^Math.imul(b^b>>>13,3266489909);b=Math.imul(b^b>>>16,2246822507)^Math.imul(a^a>>>13,3266489909);
 return (4294967296*(2097151&b)+(a>>>0)).toString(36);
}
/** Сколько секунд осталось на таймере: 14:59:30 или с днями, 2:14:59:30. */
export function secondsLeft(text:string):number|null{
 const m=text.match(/(?<![\d:])(?:(\d{1,3}):)?(\d{1,2}):([0-5]\d):([0-5]\d)(?![\d:])/);
 return m?(Number(m[1]||0)*24+Number(m[2]))*3600+Number(m[3])*60+Number(m[4]):null;
}
/** Что из найденного можно проверить временем. «Успейте купить» нельзя: срока там нет. */
export function promiseOf(code:string,phrase:string,text:string):Vow|null{
 const plain=phrase.replace(/\s+/g," ").trim().toLowerCase();
 if(code==="K6"&&secondsLeft(text)!==null)return {key:"clock|"+text.replace(/[\d\s:]+/g,"").slice(0,60).toLowerCase(),kind:"clock"};
 if(code==="K6"&&/сегодня|последний день|последние часы|\d+\s*час|полуноч|конца дня|today|tonight|last day/i.test(plain))return {key:"day|"+plain,kind:"day"};
 if(code==="K7"&&/остал(?:ось|ась|ся)\D{0,20}\d|\d+\s*(?:left|in stock)/i.test(plain))return {key:"stock|"+plain,kind:"stock"};
 return null;
}
const midnight=(at:number)=>new Date(at).setHours(0,0,0,0);
const day=(at:number,now:number)=>new Date(at).toLocaleDateString("ru-RU",{day:"numeric",month:"long",...(new Date(at).getFullYear()===new Date(now).getFullYear()?{}:{year:"numeric"})}).replace(" г.","");
/** Сравнить с прошлым разом. Возвращает, что запомнить и что сказать человеку. */
export function compare(page:Page|undefined,list:Vow[],now:number):{page:Page;notes:Record<string,string>}{
 const items:Record<string,Seen>={...page?.items},notes:Record<string,string>={};
 for(const {key,kind,end} of list){
  // Два таймера с одной подписью не различить: про них лучше промолчать.
  if(kind==="clock"&&list.filter(x=>x.key===key).length>1)continue;
  const was=page?.items[key];
  if(was&&kind==="clock"&&end!==undefined&&was.end!==undefined&&end-was.end>120000){
   const time=new Date(was.end).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"});
   notes[key]=`Таймер начался заново. В прошлый раз он кончался ${midnight(was.end)===midnight(now)?"":day(was.end,now)+" "}в ${time}.`;
  }else if(was&&kind!=="clock"&&midnight(was.first)<midnight(now))notes[key]=kind==="day"?`То же самое здесь писали ${day(was.first,now)}.`:`Столько же оставалось ${day(was.first,now)}.`;
  items[key]={first:was?.first??now,last:now,...(end===undefined?{}:{end})};
 }
 return {page:{at:now,items},notes};
}
const secret=()=>Boolean((extensionApi as typeof chrome&{extension?:{inIncognitoContext?:boolean}}).extension?.inIncognitoContext);
/** Вспомнить эту страницу и запомнить, что на ней сейчас. В режиме инкогнито ничего не запоминаем. */
export async function recall(address:string,list:Vow[],now=Date.now()):Promise<Record<string,string>>{
 if(!list.length||secret())return {};
 const key=MEMORY+hash(address),old=(await extensionApi.storage.local.get(key))[key] as Page|undefined,{page,notes}=compare(old,list,now);
 await extensionApi.storage.local.set({[key]:page});return notes;
}
const pages=async()=>Object.entries(await extensionApi.storage.local.get(null)).filter(([k])=>k.startsWith(MEMORY)) as [string,Page][];
export async function forget(){await extensionApi.storage.local.remove((await pages()).map(([k])=>k))}
/** Старое и лишнее забываем сами. */
export async function tidy(now=Date.now()){
 const all=(await pages()).sort((a,b)=>b[1].at-a[1].at),old=all.filter(([,p],i)=>i>=MOST||now-p.at>KEEP).map(([k])=>k);if(old.length)await extensionApi.storage.local.remove(old);
}
