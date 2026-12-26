import {extensionApi} from "./compat";
import {Extra,HistoryEntry,makeEntry,migrateEntry} from "../../shared/history-contract";
import {putPicture,tidyPictures} from "../../shared/pictures";
export type Entry=HistoryEntry;
const KEY="kruchokHistory";
export interface IHistory{list():Promise<Entry[]>;add(item:Entry):Promise<void>;remove(id:string):Promise<void>;clear():Promise<void>}
export class LocalHistory implements IHistory{
 async list(){const saved=(await extensionApi.storage.local.get(KEY))[KEY];return Array.isArray(saved)?saved.map(migrateEntry).filter((x):x is Entry=>Boolean(x)):[]}
 async add(item:Entry){await this.write([item,...await this.list()].slice(0,50))}
 async remove(id:string){await this.write((await this.list()).filter(e=>e.id!==id))}
 async clear(){await this.write([])}
 private async write(entries:Entry[]){await extensionApi.storage.local.set({[KEY]:entries});void tidyPictures(entries.map(e=>e.id)).catch(()=>{})}
}
const store=new LocalHistory();
export const list=()=>store.list();
export async function add(mode:string,title:string,result:unknown,{shot,map,...extra}:Extra&{/** Снимок в виде data-адреса. */shot?:string;map?:string}={}){
 const item=makeEntry(mode,title,result,extra);
 // База закрыта или кончилось место: без картинки, но запись сохраним.
 if(shot&&map)item.picture=await fetch(shot).then(r=>r.blob()).then(b=>putPicture(item.id,b,map)).then(()=>true,()=>false);
 await store.add(item);
}
export const remove=(id:string)=>store.remove(id);
export const clear=()=>store.clear();
