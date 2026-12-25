import {extensionApi,browserFamily,trustedExtensionSender,saveTicket,consumeTicket} from "./compat";
import {defaults,restricted,ScanPage} from "./shared";
import {ApiClient} from "./api-client";
const apiClient=new ApiClient();
const MENU="kruchok-check";
extensionApi.runtime.onInstalled.addListener(()=>{void (async()=>{if(extensionApi.contextMenus){await extensionApi.contextMenus.removeAll();extensionApi.contextMenus.create({id:MENU,title:"Проверить в «Крючке»",contexts:["selection"]});}const x=await extensionApi.storage.local.get("settings");if(!x.settings)await extensionApi.storage.local.set({settings:defaults});})().catch(()=>{});});
extensionApi.contextMenus?.onClicked?.addListener(async(info,tab)=>{
 if(info.menuItemId!==MENU||!info.selectionText)return;
 const pageUrl=info.frameUrl||info.pageUrl||tab?.url||"";let origin:any={};
 if(!pageUrl||restricted(pageUrl)||tab?.id===undefined||!tab.url||restricted(tab.url)|| (info.pageUrl&&restricted(info.pageUrl)))return;
 // A restricted/ambiguous document is never captured, even by the context menu.
 try{
   const ids=info.frameId&&info.frameId!==0?[0,info.frameId]:[0];
   const guard=await extensionApi.scripting.executeScript({target:{tabId:tab.id,frameIds:ids},func:()=>!!document.querySelector('input[type="password"], [contenteditable="true"], input[autocomplete*="cc-"]')});
   if(guard.length!==ids.length||guard.some(r=>r.result!==false))return;
 }catch{return;}
 if(pageUrl&&!restricted(pageUrl)){
   const u=new URL(pageUrl);origin={url:u.origin+u.pathname,title:(tab?.title||"").slice(0,300)};
   if(tab?.id!==undefined){
    try{
     const res=await extensionApi.scripting.executeScript({target:{tabId:tab.id,frameIds:[info.frameId??0]},func:()=>{
      const selection=window.getSelection(),anchor=selection?.anchorNode;
      const parent=anchor instanceof Element?anchor:anchor?.parentElement;
      const paragraph=parent?.closest("p,blockquote,article,main");
      const context=paragraph&&paragraph.matches("p,blockquote")?paragraph.textContent?.replace(/\s+/g," ").trim().slice(0,180)||"":"";
      const safeContext=/(?:[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\d[ -]?){13,19}|(?:пароль|password|cvv)\s*[:=])/i.test(context)?"":context;
      const origins=paragraph&&paragraph.matches("p,blockquote")?Array.from(paragraph.querySelectorAll<HTMLAnchorElement>("a[href]")).slice(0,5).map(a=>{try{const u=new URL(a.href);return ["https:","http:"].includes(u.protocol)&&!u.username&&!u.password?u.origin+u.pathname:""}catch{return ""}}).filter(Boolean):[];
      return {author:document.querySelector<HTMLMetaElement>('meta[name="author"],meta[property="article:author"]')?.content||"",date:document.querySelector<HTMLMetaElement>('meta[property="article:published_time"],meta[name="date"]')?.content||"",fragments:safeContext?[safeContext]:[],origins};
     }});
     origin={...origin,author:res[0]?.result?.author.slice(0,160)||"",date:res[0]?.result?.date.slice(0,50)||"",fragments:res[0]?.result?.fragments||[],origins:res[0]?.result?.origins||[]};
    }catch{}
   }
 }
 const ticket=crypto.randomUUID();
 await saveTicket(ticket,{text:info.selectionText.slice(0,2000),origin,tabId:tab.id,expires:Date.now()+120000});
 await extensionApi.tabs.create({url:extensionApi.runtime.getURL("popup.html?panel=1&mode=fact&ticket="+encodeURIComponent(ticket))});
});
async function scanTab(id:number,mode:string,highlight:boolean,auto=false):Promise<ScanPage>{
 const tab=await extensionApi.tabs.get(id);
 if(!tab.url||restricted(tab.url))return {url:"",findings:[],mode,skipped:"На этой странице анализ выключен."};
 try{if(typeof extensionApi.scripting.insertCSS==="function")await extensionApi.scripting.insertCSS({target:{tabId:id},css:".kruchok-highlight-v12 {outline:2px solid #e97836 !important;outline-offset:2px !important;}"}).catch(()=>{});await extensionApi.scripting.executeScript({target:{tabId:id},files:["content.js"]});const result=await extensionApi.tabs.sendMessage(id,{type:"SCAN_PAGE",mode,highlight,auto});
 if(result.error)throw new Error(result.error);
 await extensionApi.action.setBadgeText({tabId:id,text:result.skipped?"—":String(result.findings.length)});
 await extensionApi.action.setBadgeBackgroundColor({tabId:id,color:"#b9572b"});return result;
 }catch{return {url:"",findings:[],mode,skipped:"Нет доступа к странице. Откройте обычный сайт и нажмите на значок расширения."}}
}
extensionApi.tabs.onUpdated.addListener(async(id,change,tab)=>{
 if(change.status!=="complete")return;
 extensionApi.action.setBadgeText({tabId:id,text:""}).catch(()=>{});
 const r=await extensionApi.storage.local.get("settings");const s={...defaults,...(r.settings as Partial<typeof defaults>|undefined)};
 if(s.auto&&tab.url&&!restricted(tab.url))await scanTab(id,"signals",s.highlight,true);
});
extensionApi.runtime.onMessage.addListener((msg,sender,send)=>{
 if(!trustedExtensionSender(sender))return;
 const allowed=["START_SCAN","JUMP","CLEAR","CHECK","CAPTURE","GET_SELECTION","GET_LAST","PAGE_UPDATE","STOP_AUTO","READ_SOURCE","READ_SELECTED_TEXT"];
 if(!allowed.includes(msg?.type))return;
 (async()=>{
  if(msg.type==="PAGE_UPDATE"){
   const id=sender.tab?.id;if(id===undefined||!Number.isInteger(msg.count)||msg.count<0||msg.count>100)return {ok:false};
   const {settings}=await extensionApi.storage.local.get("settings");if(!(settings as {auto?:boolean}|undefined)?.auto)return {ok:false};
   await extensionApi.action.setBadgeText({tabId:id,text:msg.status==="unavailable"?"—":String(msg.count)});return {ok:true};
  }
  if(msg.type==="STOP_AUTO"){for(const tab of await extensionApi.tabs.query({})){if(tab.id!==undefined){await extensionApi.tabs.sendMessage(tab.id,{type:"STOP_AUTO"}).catch(()=>{});await extensionApi.action.setBadgeText({tabId:tab.id,text:""}).catch(()=>{});}}return {ok:true};}
  if(msg.type==="START_SCAN"){const {settings}=await extensionApi.storage.local.get("settings");return scanTab(msg.tabId,msg.mode||"signals",Boolean(msg.highlight),Boolean((settings as {auto?:boolean}|undefined)?.auto));}
  if(msg.type==="JUMP"||msg.type==="CLEAR"||msg.type==="GET_LAST")return extensionApi.tabs.sendMessage(msg.tabId,{type:msg.type,id:msg.id});
  if(msg.type==="CHECK")return apiClient.request("check",msg.data);
  if(msg.type==="READ_SOURCE")return apiClient.request("source",msg.data);
  if(msg.type==="READ_SELECTED_TEXT"){
   const tab=await extensionApi.tabs.get(msg.tabId);
   if(!tab.active||!tab.url||restricted(tab.url))throw Error("Выделение на этой странице недоступно. Вставьте публичный тезис вручную.");
   const rows=await extensionApi.scripting.executeScript({target:{tabId:tab.id!},func:()=>{
    if(document.querySelector('input[type="password"], [contenteditable="true"], input[autocomplete*="cc-"]'))return null;
    const text=window.getSelection()?.toString().trim()||"";
    if(!text||/(?:[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\d[ -]?){13,19}|(?:пароль|password|cvv)\s*[:=])/i.test(text))return null;
    return {text:text.slice(0,2000),origin:{url:location.origin+location.pathname,title:document.title.slice(0,300),author:document.querySelector<HTMLMetaElement>('meta[name="author"]')?.content?.slice(0,160)||"",date:document.querySelector<HTMLMetaElement>('meta[property="article:published_time"]')?.content?.slice(0,50)||""}};
   }});
   if(!rows[0]?.result)throw Error("Нет безопасного выделенного текста. Выделите текст на странице или вставьте его вручную.");
   return rows[0].result;
  }
  if(msg.type==="CAPTURE"){
   const tab=await extensionApi.tabs.get(msg.tabId);
   if(!tab.active||!tab.url||restricted(tab.url)||typeof extensionApi.tabs.captureVisibleTab!=="function")throw new Error("Снимок этой страницы в браузере недоступен. Загрузите файл в веб-интерфейсе.");
   const probe=await extensionApi.scripting.executeScript({target:{tabId:tab.id!},func:()=>!!document.querySelector('input[type="password"],[contenteditable="true"],input[autocomplete*="cc-number"]')});
   if(probe.length!==1||probe[0].result!==false)throw new Error("Страница может содержать частные данные.");
   const before=await extensionApi.tabs.query({active:true,windowId:tab.windowId});
   if(before[0]?.id!==tab.id||before[0]?.url!==tab.url)throw new Error("Активная вкладка изменилась.");
   const d=await extensionApi.tabs.captureVisibleTab(tab.windowId,{format:"png"});
   const after=await extensionApi.tabs.query({active:true,windowId:tab.windowId});
   if(after[0]?.id!==tab.id||after[0]?.url!==tab.url)throw new Error("Активная вкладка изменилась.");
   const blob=await (await fetch(d)).blob();
   if(blob.size>8*1024*1024)throw new Error("Снимок больше 8 МБ.");
   return {scan:await apiClient.request("analyze",blob,true),image:d};
  }
  if(msg.type==="GET_SELECTION")return consumeTicket(msg.ticket);

 })().then(send,e=>send({error:e instanceof Error?e.message:"Не удалось выполнить операцию."}));return true;
});
