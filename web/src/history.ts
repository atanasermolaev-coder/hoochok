export type Entry={id:string;date:string;mode:string;title:string;result:unknown};
const key="kruchok.history.v1";
export function history():Entry[]{try{const x=JSON.parse(localStorage.getItem(key)||"[]");return Array.isArray(x)?x:[]}catch{return []}}
export function saveEntry(mode:string,title:string,result:unknown):Entry[]{const e={id:crypto.randomUUID(),date:new Date().toISOString(),mode,title:title.slice(0,200),result};const entries=[e,...history()].slice(0,50);localStorage.setItem(key,JSON.stringify(entries));return entries}
export function removeEntry(id:string){const entries=history().filter(x=>x.id!==id);localStorage.setItem(key,JSON.stringify(entries));return entries}
export function clearHistory(){localStorage.removeItem(key);return []}
