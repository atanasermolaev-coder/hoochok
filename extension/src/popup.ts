import {extensionApi} from "./compat";
import {$,ask,status} from "./ui";
import {setupPage} from "./views/page";
import {setupShot} from "./views/shot";
import {setClaim,setupFact} from "./views/fact";
import {renderHistory,setupHistory} from "./views/history";
import {allowServer,current,setupSettings} from "./views/settings";
/* Окно расширения. Открывается со значка, а с ключом panel — отдельной вкладкой из меню правой кнопки. */
function open(name:string){
 for(const b of document.querySelectorAll<HTMLButtonElement>("[data-tab]"))if(b.dataset.tab===name)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");
 for(const s of document.querySelectorAll<HTMLElement>("main>section"))s.hidden=s.id!==name;
 status("");if(name==="history")void renderHistory();
}
async function start(){
 const query=new URLSearchParams(location.search),fromMenu=query.get("mode")==="fact";document.body.classList.toggle("panel",query.has("panel"));
 for(const b of document.querySelectorAll<HTMLButtonElement>("[data-tab]"))b.onclick=()=>open(b.dataset.tab!);
 open(fromMenu?"fact":"page");
 const [tab]=await extensionApi.tabs.query({active:true,currentWindow:true});await setupSettings();
 let source=tab?.id;
 if(fromMenu){
  const picked=await ask({type:"GET_SELECTION",ticket:query.get("ticket")});
  if(picked){setClaim(picked.text,picked.origin||{});source=picked.tabId??source}else status("Выделенный текст уже забыт: он хранится две минуты. Вставьте его ещё раз.",true);
 }
 setupPage(tab,current().highlight,!fromMenu);setupShot(source,allowServer);setupFact(source,allowServer);setupHistory();
}
void start().catch(e=>status(e instanceof Error?e.message:"Окно не открылось. Закройте его и нажмите на крючок ещё раз.",true));
