import {extensionApi} from "./compat";
import {HistoryEntry,makeEntry,migrateEntry} from "../../shared/history-contract";
export type Entry=HistoryEntry;
const KEY="kruchokHistory";
export interface IHistory {
    list():Promise<Entry[]>;add(mode:string,title:string,result:unknown):Promise<Entry>;remove(id:string):Promise<void>;clear():Promise<void>;
}
export class LocalHistory implements IHistory {
    async list():Promise<Entry[]>{const result=await extensionApi.storage.local.get(KEY);return Array.isArray(result[KEY])?result[KEY].map(migrateEntry).filter((x):x is Entry=>Boolean(x)):[];}
    async add(mode:string,title:string,result:unknown):Promise<Entry>{const item=makeEntry(mode,title,result);await extensionApi.storage.local.set({[KEY]:[item,...await this.list()].slice(0,50)});return item;}
    async remove(id:string):Promise<void>{await extensionApi.storage.local.set({[KEY]:(await this.list()).filter(e=>e.id!==id)});}
    async clear():Promise<void>{await extensionApi.storage.local.remove(KEY);}
}
const store=new LocalHistory();
export const list=()=>store.list();
export const add=(mode:string,title:string,result:unknown)=>store.add(mode,title,result);
export const remove=(id:string)=>store.remove(id);
export const clear=()=>store.clear();
