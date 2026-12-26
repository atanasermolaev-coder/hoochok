import {Extra,HistoryEntry,makeEntry,migrateEntry} from "../../shared/history-contract";
import {putPicture,tidyPictures} from "../../shared/pictures";
export type Entry=HistoryEntry;
const KEY="kruchok.history.v1";
export class LocalHistory{
 list():Entry[]{try{const data=JSON.parse(localStorage.getItem(KEY)||"[]");return Array.isArray(data)?data.map(migrateEntry).filter((x):x is Entry=>Boolean(x)):[]}catch{return []}}
 add(item:Entry):Entry[]{return this.write([item,...this.list()].slice(0,50))}
 remove(id:string):Entry[]{return this.write(this.list().filter(x=>x.id!==id))}
 clear():Entry[]{return this.write([])}
 private write(entries:Entry[]){localStorage.setItem(KEY,JSON.stringify(entries));void tidyPictures(entries.map(e=>e.id)).catch(()=>{});return entries}
}
const store=new LocalHistory();
export const history=()=>store.list();
export async function saveEntry(mode:string,title:string,result:unknown,{shot,map,...extra}:Extra&{shot?:Blob|null;map?:string}={}){
 const item=makeEntry(mode,title,result,extra);
 // База закрыта или кончилось место: без картинки, но запись сохраним.
 if(shot&&map)item.picture=await putPicture(item.id,shot,map).then(()=>true,()=>false);
 return store.add(item);
}
export const removeEntry=(id:string)=>store.remove(id);
export const clearHistory=()=>store.clear();
