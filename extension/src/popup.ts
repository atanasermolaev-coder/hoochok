import {defaults,Finding,ScanPage,purchase,privacy} from "./shared";
import * as hist from "./history";
const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const input=(id:string)=>$<HTMLInputElement>(id);
const text=(id:string)=>$<HTMLTextAreaElement>(id);
const select=(id:string)=>$<HTMLSelectElement>(id);
const button=(id:string)=>$<HTMLButtonElement>(id);
const node=(tag:string,s?:string,cls?:string)=>{const n=document.createElement(tag);if(s!==undefined)n.textContent=s;if(cls)n.className=cls;return n};
function add(parent:HTMLElement,tag:string,s?:string,cls?:string){const el=node(tag,s,cls);parent.append(el);return el}
function status(s:string,error=false){const el=$("status");el.hidden=!s;el.textContent=s;el.classList.toggle("error",error)}
function safeLink(url:string,label:string){const a=node("a",label) as HTMLAnchorElement;try{const u=new URL(url);if(["https:","http:"].includes(u.protocol)&&!u.username&&!u.password){a.href=u.href;a.target="_blank";a.rel="noreferrer"}}catch{}return a}
function act(label:string,fn:()=>void){const b=node("button",label,"secondary") as HTMLButtonElement;b.onclick=fn;return b}
let tabId:number|undefined, page:ScanPage|undefined,fact:any,manual:any[]=[],origin:any={};
let settings={...defaults};
const modeNames:Record<string,string>={signals:"Сигналы страницы",purchase:"Условия покупки",privacy:"Конфиденциальность"};
function switchTab(name:string){for(const b of document.querySelectorAll<HTMLButtonElement>("[data-tab]"))b.classList.toggle("active",b.dataset.tab===name);for(const sec of document.querySelectorAll<HTMLElement>("main>section"))sec.hidden=sec.id!==name;if(name==="history")void renderHistory();}
async function rpc(msg:any){const r=await chrome.runtime.sendMessage(msg);if(r?.error)throw new Error(r.error);return r}
async function busy(id:string,fn:()=>Promise<void>){const b=button(id);b.disabled=true;status("");try{await fn()}catch(e){status(e instanceof Error?e.message:"Не удалось выполнить операцию",true)}finally{b.disabled=false}}
function renderPage(r:ScanPage){
 page=r;const div=$("findings");div.replaceChildren();button("save-page").hidden=!!r.skipped;
 if(r.skipped){add(div,"p",r.skipped,"note");return}
 add(div,"h2","Найдено: "+r.findings.length);if(!r.findings.length)add(div,"p","Явные признаки не найдены. Это не гарантия безопасности.","note");
 const cats:Record<string,number>={};for(const f of r.findings)cats[f.title]=(cats[f.title]||0)+1;
 const chips=add(div,"div");for(const [k,v] of Object.entries(cats))add(chips,"span",k+" · "+v,"tag");
 if(r.mode==="privacy"||r.mode==="purchase"){for(const [,title,,] of (r.mode==="privacy"?privacy:purchase))if(!cats[title])add(div,"p",title+": выдержка не найдена","muted small")}
 for(const f of r.findings){const card=add(div,"div",undefined,"item");add(card,"span",f.code+" · "+f.level,"tag");add(card,"h3",f.title);add(card,"p",f.quote,"quote");add(card,"p",f.reason,"small");card.append(act("Найти на странице",()=>{if(tabId!==undefined)rpc({type:"JUMP",tabId,id:f.id}).then(r=>{if(!r?.ok)status("Повторите анализ страницы.",true)}).catch(e=>status(e.message,true))}));}
}
function renderManual(){const d=$("manual-list");d.replaceChildren();manual.forEach((s,i)=>{const x=add(d,"div",undefined,"item");add(x,"p",s.title);x.append(act("Удалить",()=>{manual.splice(i,1);renderManual()}))})}
function renderFact(r:any){
 fact=r;const d=$("fact-result");d.replaceChildren();button("save-fact").hidden=false;
 const names:Record<string,string>={supported:"Подтверждается в источнике",contradicted:"Расходится с источником",partially_supported:"Частично подтверждается",unverified:"Недостаточно данных"};
 add(d,"h2",names[r.verdict]||r.verdict);add(d,"p",r.explanation,"note");
 if(r.origin?.url){const box=add(d,"div",undefined,"item");box.append(safeLink(r.origin.url,r.origin.title||r.origin.url));add(box,"p",(r.origin.author||"Автор не указан")+" · "+(r.origin.date||"Дата не указана"),"muted small");add(box,"p",r.origin.note,"small")}
 r.advertising_review?.forEach((a:any)=>{const box=add(d,"div",undefined,"item");add(box,"h3",a.kind);add(box,"p",a.quote,"quote");add(box,"p",a.question+" "+a.requirements);add(box,"p",a.provided_hint?"Есть упоминание методики/условия; проверьте содержание.":"Методика или условие не найдены.","small")});
 if(r.provider_errors?.length)add(d,"p","Недоступны: "+r.provider_errors.join(", "),"warning");
 r.sources?.forEach((s:any,i:number)=>{const card=add(d,"div",undefined,"item");add(card,"span","#"+(i+1)+" "+(s.provider||""),"tag");card.append(safeLink(s.url,s.title||s.url));add(card,"p",[s.author,s.date,s.source_type].filter(Boolean).join(" · "),"muted small");add(card,"p",s.snippet,"quote")});
 if(r.sources?.length>1&&r.mode!=="compare")d.append(act("Сравнить найденные",()=>{select("fact-mode").value="compare";manual=r.sources.slice(0,8).map((s:any)=>({title:s.title,url:s.url,snippet:s.snippet,author:s.author,date:s.date}));renderManual();button("check").click()}));
 r.comparison?.forEach((c:any)=>{const x=add(d,"div",undefined,"item");add(x,"h3","#"+(c.a+1)+" и #"+(c.b+1));add(x,"p",c.relation);add(x,"p",c.quote_a,"quote");add(x,"p",c.quote_b,"quote");add(x,"p","Числа: "+(c.numbers_a.join(", ")||"—")+" / "+(c.numbers_b.join(", ")||"—"),"small")});
}
async function renderHistory(){
 const d=$("history-list");d.replaceChildren();const rows=await hist.list();if(!rows.length)add(d,"p","История пуста.","note");
 rows.forEach(r=>{const x=add(d,"div",undefined,"item");add(x,"span",r.mode+" · "+new Date(r.date).toLocaleString("ru-RU"),"tag");add(x,"h3",r.title);const det=add(x,"details");add(det,"summary","Подробнее");add(det,"pre",JSON.stringify(r.result,null,2),"long");if(r.result?.url)det.append(safeLink(r.result.url,"Исходная страница"));x.append(act("Удалить",()=>{void hist.remove(r.id).then(renderHistory)}))})
}
async function init(){
 if(new URLSearchParams(location.search).has("panel"))document.body.classList.add("panel");
 const tabs=await chrome.tabs.query({active:true,currentWindow:true});tabId=tabs[0]?.id;
 const x=await chrome.storage.local.get("settings");settings={...defaults,...(x.settings as Partial<typeof defaults>|undefined)};input("auto").checked=settings.auto;input("highlight").checked=settings.highlight;
 for(const b of document.querySelectorAll<HTMLButtonElement>("[data-tab]"))b.onclick=()=>switchTab(b.dataset.tab!);
 if(new URLSearchParams(location.search).get("mode")==="fact"){const pending=await rpc({type:"GET_SELECTION"});if(pending){text("claim").value=pending.text;tabId=pending.tabId??tabId;origin=pending.origin||{};if(origin.title||origin.url)add($("fact"),"p","Исходная страница: "+(origin.title||origin.url),"muted small");}switchTab("fact")}
 else if(tabId!==undefined){try{const prev=await rpc({type:"GET_LAST",tabId});if(prev?.findings?.length){select("page-mode").value=prev.mode;renderPage(prev)}}catch{}}
 button("scan").onclick=()=>void busy("scan",async()=>{if(tabId===undefined)throw Error("Нет активной вкладки");renderPage(await rpc({type:"START_SCAN",tabId,mode:select("page-mode").value,highlight:settings.highlight}))});
 button("clear").onclick=()=>void busy("clear",async()=>{if(tabId!==undefined)await rpc({type:"CLEAR",tabId});$("findings").replaceChildren();button("save-page").hidden=true;page=undefined;status("Рамки сняты")});
 button("save-page").onclick=()=>void busy("save-page",async()=>{if(page){await hist.add(modeNames[page.mode]||page.mode,page.url,page);status("Сохранено локально")}});
 button("add-source").onclick=()=>{try{const url=new URL(input("manual-url").value);if(!["http:","https:"].includes(url.protocol)||url.username||url.password||!text("manual-snippet").value.trim()||manual.length>=8)throw Error();manual.push({title:input("manual-title").value||url.hostname,url:url.href,snippet:text("manual-snippet").value});input("manual-title").value="";input("manual-url").value="";text("manual-snippet").value="";renderManual();status("")}catch{status("Укажите ссылку, выдержку и не более 8 материалов.",true)}};
 button("check").onclick=()=>void busy("check",async()=>{const claim=text("claim").value.trim();if(!claim)throw Error("Введите утверждение");const consent=input("consent").checked;input("consent").checked=false;renderFact(await rpc({type:"CHECK",data:{claim,mode:select("fact-mode").value,allow_search:consent,sources:manual,origin}}))});
 button("save-fact").onclick=()=>void busy("save-fact",async()=>{if(fact){await hist.add("Источники",fact.claim||text("claim").value,fact);status("Сохранено локально")}});
 button("capture").onclick=()=>void busy("capture",async()=>{if(tabId===undefined)throw Error("Нет активной вкладки");const r=await rpc({type:"CAPTURE",tabId});const d=$("shot-result");d.replaceChildren();add(d,"div",r.scan.awmi.toFixed(3)+" / 1","score");add(d,"p","AWMI — эвристический индекс, не вероятность лжи.","note");const wrap=add(d,"div",undefined,"shot-wrap");const image=add(wrap,"img") as HTMLImageElement;image.src=r.image;image.alt="Снимок вкладки";const heat=add(wrap,"img",undefined,"heat") as HTMLImageElement;heat.src=r.scan.heatmap;heat.alt="Карта внимания";for(const b of r.scan.blocks){if(!b.techniques.length)continue;const box=add(wrap,"span",undefined,"box");const [x,y,x2,y2]=b.bbox;Object.assign(box.style,{left:100*x/r.scan.width+"%",top:100*y/r.scan.height+"%",width:100*(x2-x)/r.scan.width+"%",height:100*(y2-y)/r.scan.height+"%"});const card=add(d,"div",undefined,"item");add(card,"h3",b.text);add(card,"span","Внимание: "+Math.round(b.attention*100)+"%","tag");for(const t of b.techniques){add(card,"p",t.code+" "+t.name);add(card,"p",t.explanation+" "+t.advice,"small")}}d.append(act("Сохранить текст и итог",()=>{const {heatmap,...result}=r.scan;void hist.add("Снимок","Снимок вкладки",result).then(()=>status("Сохранено локально"))}))});
 button("save-settings").onclick=()=>void busy("save-settings",async()=>{let auto=input("auto").checked;if(auto&&!settings.auto){auto=await chrome.permissions.request({origins:["http://*/*","https://*/*"]});input("auto").checked=auto;if(!auto)status("Разрешение не предоставлено; автоматический анализ выключен.",true)}if(!auto&&settings.auto){await chrome.permissions.remove({origins:["http://*/*","https://*/*"]})}settings={auto,highlight:input("highlight").checked};await chrome.storage.local.set({settings});status("Настройки сохранены")});
 button("clear-history").onclick=()=>void busy("clear-history",async()=>{if(confirm("Удалить всю локальную историю?")){await hist.clear();await renderHistory()}});
}
void init().catch(e=>status(e.message||"Не удалось открыть панель.",true));
