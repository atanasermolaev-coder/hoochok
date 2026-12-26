import {extensionApi} from "./compat";
import {$,ask,button,status} from "./ui";
import {refresh,setupPage,watch} from "./views/page";
import {setupShot} from "./views/shot";
import {setClaim,setupFact} from "./views/fact";
import {renderHistory,setupHistory} from "./views/history";
import {allowServer,setupSettings} from "./views/settings";
/*
 * Окно расширения. Одна и та же страница открывается со значка, сбоку от сайта (panel=side)
 * и отдельной вкладкой из меню правой кнопки (panel=1).
 */
type Bar={open():Promise<void>};
const query=new URLSearchParams(location.search),place=query.get("panel")||"";
const now=async()=>(await extensionApi.tabs.query({active:true,currentWindow:true}))[0] as chrome.tabs.Tab|undefined;
function open(name:string){
 const line=$("here");let on:HTMLElement|null=null;
 for(const b of document.querySelectorAll<HTMLButtonElement>("[data-tab]"))if(b.dataset.tab===name){b.setAttribute("aria-current","page");if(b.closest("nav"))on=b}else b.removeAttribute("aria-current");
 for(const s of document.querySelectorAll<HTMLElement>("main>section"))s.hidden=s.id!==name;
 line.style.left=(on?.offsetLeft||0)+"px";line.style.width=(on?.offsetWidth||0)+"px";
 document.body.dataset.tab=name;scrollTo(0,0);status("");if(name==="history")void renderHistory();
}
/** Панель сбоку не заслоняет страницу. В Safari такой нет, тогда и кнопки нет. */
function sideButton(tab:chrome.tabs.Tab|undefined){
 const api=extensionApi as typeof chrome&{sidebarAction?:Bar},b=button("aside"),side=typeof api.sidePanel?.open==="function"?()=>api.sidePanel.open({windowId:tab!.windowId}):api.sidebarAction?()=>api.sidebarAction!.open():null;
 b.hidden=Boolean(place)||!side||tab?.windowId===undefined;if(side)b.onclick=()=>{void side().then(()=>close(),()=>status("Браузер не открыл панель. Попробуйте ещё раз.",true))};
}
/** Панель сбоку остаётся открытой, когда человек переходит на другую страницу. */
function follow(){
 let last="";const look=async()=>{const tab=await now(),key=tab?.id+" "+tab?.url;if(tab?.status==="complete"&&key!==last){last=key;watch(tab)}};
 extensionApi.tabs.onActivated.addListener(()=>void look());extensionApi.tabs.onUpdated.addListener((_id,change)=>{if(change.status==="complete"||change.url)void look()});
 // Страница дополнилась и проверила себя сама: берём её свежий список.
 extensionApi.runtime.onMessage.addListener((m,sender)=>{if(m?.type==="PAGE_UPDATE")void now().then(tab=>{if(tab?.id!==undefined&&tab.id===sender.tab?.id)void refresh()})});
 return (tab?:chrome.tabs.Tab)=>{last=tab?.id+" "+tab?.url};
}
async function start(){
 const fromMenu=query.get("mode")==="fact";document.body.classList.toggle("panel",place==="1");document.body.classList.toggle("side",place==="side");
 for(const b of document.querySelectorAll<HTMLButtonElement>("[data-tab]"))b.onclick=()=>open(b.dataset.tab!);
 open(fromMenu?"fact":"page");
 const tab=await now();await setupSettings();
 let source=tab?.id;
 if(fromMenu){
  const picked=await ask({type:"GET_SELECTION",ticket:query.get("ticket")});
  if(picked){setClaim(picked.text,picked.origin||{});source=picked.tabId??source}else status("Выделенный текст уже забыт: он хранится две минуты. Вставьте его ещё раз.",true);
 }
 sideButton(tab);if(place==="side")follow()(tab);
 setupPage(tab,!fromMenu);setupShot(source,allowServer,async()=>place==="1"?undefined:now());setupFact(source,allowServer);setupHistory();
}
void document.fonts?.ready.then(()=>{const on=document.querySelector<HTMLElement>("nav [aria-current]");if(on){$("here").style.left=on.offsetLeft+"px";$("here").style.width=on.offsetWidth+"px"}});
void start().catch(e=>status(e instanceof Error?e.message:"Окно не открылось. Закройте его и нажмите на крючок ещё раз.",true));
