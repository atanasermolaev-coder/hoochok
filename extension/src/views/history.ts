import type {Check,Scan} from "../../../shared/contracts";
import {FACT_MODES,factTitle} from "../../../shared/facts";
import {clock,dayOf,kindOf} from "../../../shared/history-contract";
import {getPicture} from "../../../shared/pictures";
import {plural,trickOf} from "../../../shared/tricks";
import {ScanPage,siteOf} from "../shared";
import {$,button,busy,el,openPage,press} from "../ui";
import * as history from "../history";
import {answer} from "./fact";
import {groups,headline} from "./page";
import {ScanView} from "./shot";
/* История: список, а по нажатию вся проверка в том же виде, в каком её сохранили. */
type Entry=history.Entry;
const pageOf=(e:Entry)=>e.page||(e.result as ScanPage).url||"";
/** Мелкая строка под записью: что это, откуда и чем кончилось. */
function about(e:Entry){
 const kind=kindOf(e),site=siteOf(pageOf(e)),r=e.result as Scan&ScanPage&Check;
 const end=kind==="shot"?headline("signals",r.blocks.filter(b=>b.techniques.length).length)[0]:kind==="page"?headline(r.mode,r.findings.length).filter(Boolean).join(" "):kind==="verify"?factTitle(r):"";
 return [kind==="shot"?"Снимок":kind==="page"?"":FACT_MODES[r.mode]||e.mode,site,clock(e.date),end.toLowerCase()].filter(Boolean).join(", ");
}
function thumb(id:string){
 const box=el("span","thumb");
 void getPicture(id).then(p=>{if(!p)return;const img=el("img");img.alt="";img.onload=()=>URL.revokeObjectURL(img.src);img.src=URL.createObjectURL(p.shot);box.append(img)}).catch(()=>{});
 return box;
}
function row(e:Entry){
 const open=press("","entry",()=>void one(e)),names=[...new Set(((e.result as Scan).blocks||[]).flatMap(b=>b.techniques).map(t=>trickOf(t.code)?.name||t.name))];
 open.append(...(e.picture?[thumb(e.id)]:[]),el("span","",el("strong","",e.title||names.join(", ")),el("small","",about(e))));
 const off=press("Удалить","link",()=>void history.remove(e.id).then(renderHistory));off.setAttribute("aria-label","Удалить: "+e.title);
 return el("div","entry-row",open,off);
}
export async function renderHistory(){
 const rows=await history.list(),box=$("history-list"),days=new Map<string,Entry[]>();for(const e of rows){const day=dayOf(e.date);days.set(day,[...(days.get(day)||[]),e])}
 $("history-one").replaceChildren();$("history-all").hidden=false;button("clear-history").hidden=!rows.length;
 box.replaceChildren(...(rows.length?[...days].map(([day,list])=>el("section","",el("h2","",day),...list.map(row))):[el("p","","Пока пусто. Проверьте страницу и нажмите «Сохранить в историю».")]));
}
/** Одна запись целиком. */
async function one(e:Entry){
 const box=$("history-one"),kind=kindOf(e),url=pageOf(e),back=press("Вся история","link back",()=>void renderHistory());
 const go=url?press("Открыть страницу","primary",()=>openPage(url)):null,facts=el("p","site",about(e)),put=(...x:(Node|null)[])=>{$("history-all").hidden=true;box.replaceChildren(...x.filter((n):n is Node=>Boolean(n)));scrollTo(0,0)};
 if(kind==="shot"){
  const kept=e.picture?await getPicture(e.id).catch(()=>undefined):undefined,scan=e.result as Scan,found=scan.blocks.filter(b=>b.techniques.length);
  if(!kept){put(back,el("h1","",e.title),facts,go,el("p","muted","Снимка у этой записи нет, остались только надписи."),...found.map(b=>el("section","item",el("p","",b.text),el("p","small muted",b.techniques.map(t=>trickOf(t.code)?.name||t.name).join(", ")))));return}
  const root=el("div"),link=URL.createObjectURL(kept.shot);put(back,root);
  await new ScanView(root,{scan:{...scan,heatmap:kept.map},image:link},{site:siteOf(url),actions:go?[go]:[]}).render();URL.revokeObjectURL(link);
 }else if(kind==="page")put(back,el("h1","",e.title),facts,go,...groups((e.result as ScanPage).findings,f=>openPage(url,f.phrase||f.quote),"Открыть это место на странице"));
 else put(back,el("h1","",e.input||e.subject),facts,...answer(e.result as Check));
}
export function setupHistory(){button("clear-history").onclick=()=>void busy("clear-history",async()=>{if(confirm("Удалить всю историю вместе со снимками?")){await history.clear();await renderHistory()}})}
