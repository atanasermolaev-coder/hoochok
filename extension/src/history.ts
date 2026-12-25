export type Entry={id:string;date:string;mode:string;title:string;result:any};
const KEY="kruchokHistory";
export async function list():Promise<Entry[]>{const r=await chrome.storage.local.get(KEY);return Array.isArray(r[KEY])?r[KEY]:[]}
export async function add(mode:string,title:string,result:any){const rows=await list();const item={id:crypto.randomUUID(),date:new Date().toISOString(),mode,title:title.slice(0,250),result};await chrome.storage.local.set({[KEY]:[item,...rows].slice(0,50)});return item}
export async function remove(id:string){await chrome.storage.local.set({[KEY]:(await list()).filter(e=>e.id!==id)})}
export async function clear(){await chrome.storage.local.remove(KEY)}
