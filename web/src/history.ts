import {HistoryEntry,makeEntry,migrateEntry} from "../../shared/history-contract";
export type Entry=HistoryEntry;
const key="kruchok.history.v1";
export class LocalHistory {
    list():Entry[]{try{const data=JSON.parse(localStorage.getItem(key)||"[]");return Array.isArray(data)?data.map(migrateEntry).filter((x):x is Entry=>Boolean(x)):[];}catch{return []}}
    add(mode:string,title:string,result:unknown):Entry[]{const item=makeEntry(mode,title,result);const entries=[item,...this.list()].slice(0,50);localStorage.setItem(key,JSON.stringify(entries));return entries;}
    remove(id:string):Entry[]{const entries=this.list().filter(x=>x.id!==id);localStorage.setItem(key,JSON.stringify(entries));return entries;}
    clear():Entry[]{localStorage.removeItem(key);return [];}
}
const store=new LocalHistory();
export const history=()=>store.list();
export const saveEntry=(mode:string,title:string,result:unknown)=>store.add(mode,title,result);
export const removeEntry=(id:string)=>store.remove(id);
export const clearHistory=()=>store.clear();
