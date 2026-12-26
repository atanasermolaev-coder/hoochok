/*
 * Снимки к записям истории. Сами записи лежат в обычной памяти браузера, но картинкам там тесно, поэтому у них своя база.
 * У сайта и у расширения она отдельная, и наружу из неё ничего не уходит.
 */
export type Picture={shot:Blob;/** Карта внимания в том виде, в каком её прислал сервер. */map:string};
const STORE="pictures";
const base=()=>new Promise<IDBDatabase>((ok,no)=>{
 const r=indexedDB.open("kruchok",1);r.onupgradeneeded=()=>{r.result.createObjectStore(STORE)};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);
});
async function run<T>(mode:IDBTransactionMode,work:(s:IDBObjectStore)=>IDBRequest<T>):Promise<T>{
 const db=await base();
 try{return await new Promise<T>((ok,no)=>{const t=db.transaction(STORE,mode),r=work(t.objectStore(STORE));t.oncomplete=()=>ok(r.result);t.onabort=t.onerror=()=>no(t.error)})}finally{db.close()}
}
/** Снимок большого экрана весит мегабайты. Для истории хватает картинки поменьше: надписи на ней всё ещё читаются. */
async function light(shot:Blob){
 const image=await createImageBitmap(shot),k=Math.min(1,Math.sqrt(2.6e6/(image.width*image.height))),canvas=document.createElement("canvas");
 canvas.width=Math.round(image.width*k);canvas.height=Math.round(image.height*k);canvas.getContext("2d")!.drawImage(image,0,0,canvas.width,canvas.height);image.close();
 const out=await new Promise<Blob|null>(ok=>canvas.toBlob(ok,"image/webp",.88));return out&&out.size<shot.size?out:shot;
}
export async function putPicture(id:string,shot:Blob,map:string){const data:Picture={shot:await light(shot),map};await run("readwrite",s=>s.put(data,id))}
export const getPicture=(id:string)=>run<Picture|undefined>("readonly",s=>s.get(id));
/** Записи удалили или вытеснили новые: их снимки больше не нужны. */
export const tidyPictures=(ids:string[])=>run("readwrite",s=>{const all=s.getAllKeys();all.onsuccess=()=>{for(const key of all.result)if(!ids.includes(String(key)))s.delete(key)};return all});
