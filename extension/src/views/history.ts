import {plural,trickOf} from "../../../shared/tricks";
import {VERDICTS} from "../../../shared/facts";
import {$,button,busy,dec,el,outside,press} from "../ui";
import * as history from "../history";
type Saved={findings?:{title:string}[];awmi?:number;blocks?:{techniques:{code:string;name:string}[]}[];verdict?:string;mode?:string;sources?:unknown[]};
/** Итог одной строкой: то, что человек хотел запомнить. */
function outcome(result:unknown){
 const r=(result||{}) as Saved,names=(list:string[])=>[...new Set(list)].join(", ").toLowerCase();
 if(r.findings)return `Нашлось: ${names(r.findings.map(f=>f.title))}.`;
 if(typeof r.awmi==="number"){const list=(r.blocks||[]).flatMap(b=>b.techniques.map(t=>trickOf(t.code)?.name||t.name));return (list.length?`Нашлось: ${names(list)}. `:"Уловок не нашлось. ")+`Индекс давления ${dec(r.awmi)} из 1.`}
 if(r.mode==="verify"&&r.verdict)return (VERDICTS[r.verdict]||r.verdict)+".";
 return r.sources?`${r.sources.length} ${plural(r.sources.length,"статья","статьи","статей")}.`:"";
}
export async function renderHistory(){
 const rows=await history.list(),box=$("history-list");button("clear-history").hidden=!rows.length;
 if(!rows.length){box.replaceChildren(el("p","","Пока пусто. Проверьте что-нибудь и нажмите «Сохранить»."));return}
 box.replaceChildren(...rows.map(r=>el("section","item",el("p","title",r.title),el("p","small muted",`${r.mode}, ${new Date(r.date).toLocaleString("ru-RU",{dateStyle:"long",timeStyle:"short"})}`),el("p","",outcome(r.result)),
  ...r.links.map(u=>el("p","small",outside(u,u.replace(/^https?:\/\//,"").slice(0,60)))),press("Удалить","link",()=>void history.remove(r.id).then(renderHistory)))));
}
export function setupHistory(){button("clear-history").onclick=()=>void busy("clear-history",async()=>{if(confirm("Удалить всю историю?")){await history.clear();await renderHistory()}})}
