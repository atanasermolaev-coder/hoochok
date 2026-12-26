import {extensionApi,trustedExtensionSender,saveTicket,consumeTicket} from "./compat";
import {BASE,EVERYWHERE,defaults,normalizeApiBase,restricted,ScanPage,Settings,siteOf} from "./shared";
import {PAYMENT_FIELD,PRIVATE_FORM,fieldOpen} from "./dom";
import {ApiClient} from "./api-client";
import {forget,tidy} from "./memory";
const apiClient=new ApiClient();
const MENU="kruchok-check",AUTO="kruchok-auto",PERSONAL=PRIVATE_FORM+", "+PAYMENT_FIELD;
const stored=async():Promise<Settings>=>({...defaults,...(await extensionApi.storage.local.get("settings")).settings as Partial<Settings>|undefined});
const inject=(id:number)=>extensionApi.scripting.executeScript({target:{tabId:id},files:["content.js"]});
/** Новые страницы проверяет сам браузер: он ставит на них скрипт, как только страница построена. */
async function register(on:boolean){
 const known=(await extensionApi.scripting.getRegisteredContentScripts?.({ids:[AUTO]}).catch(()=>[]))?.length;
 if(on&&!known)await extensionApi.scripting.registerContentScripts?.([{id:AUTO,matches:EVERYWHERE.origins,js:["content.js"],runAt:"document_idle"}]).catch(()=>{});
 if(!on&&known)await extensionApi.scripting.unregisterContentScripts({ids:[AUTO]}).catch(()=>{});
}
/** Галочка «Проверять все сайты сразу». Страницы узнают о ней из настроек и сами ставят или убирают отметки. */
async function setAuto(on:boolean){
 if(on&&!await extensionApi.permissions.contains(EVERYWHERE))return {ok:false};
 const settings=await stored();await extensionApi.storage.local.set({settings:{...settings,auto:on,highlight:on||settings.highlight}});
 await extensionApi.storage.local.remove("wantAuto");await register(on);
 // Уже открытые вкладки: сначала та, на которую смотрят.
 for(const tab of (await extensionApi.tabs.query({})).sort((a,b)=>Number(b.active)-Number(a.active))){
  if(tab.id===undefined)continue;
  if(!on)await badge(tab.id,null).catch(()=>{});
  else if(!tab.discarded&&tab.url&&!restricted(tab.url))await inject(tab.id).catch(()=>{});
 }
 if(!on)await extensionApi.permissions.remove(EVERYWHERE).catch(()=>{});
 return {ok:true};
}
// Вопрос о доступе ко всем сайтам закрывает окно расширения, поэтому включаем проверку здесь, как только человек согласился.
extensionApi.permissions?.onAdded?.addListener(()=>{void (async()=>{if((await extensionApi.storage.local.get("wantAuto")).wantAuto)await setAuto(true)})()});
extensionApi.permissions?.onRemoved?.addListener(()=>{void (async()=>{if((await stored()).auto&&!await extensionApi.permissions.contains(EVERYWHERE))await setAuto(false)})()});
/** После обновления расширения или браузера: галочка стоит, значит, и проверка должна работать. */
async function resume(){if((await stored()).auto){if(await extensionApi.permissions.contains(EVERYWHERE))await register(true);else await setAuto(false)}}
extensionApi.runtime.onStartup?.addListener(()=>{void resume();void tidy().catch(()=>{})});
/** Адрес сервера, с которого скачали расширение. Сайт сам кладёт его в архив. */
async function homeServer():Promise<string>{
 try{return normalizeApiBase((await (await fetch(extensionApi.runtime.getURL("server.json"))).json()).server)}catch{return BASE}
}
extensionApi.runtime.onInstalled.addListener(()=>{void (async()=>{
 if(extensionApi.contextMenus){await extensionApi.contextMenus.removeAll();extensionApi.contextMenus.create({id:MENU,title:"Проверить, правда ли это",contexts:["selection"]})}
 const stored=(await extensionApi.storage.local.get("settings")).settings as Partial<typeof defaults>|undefined,before=(await extensionApi.storage.local.get("home")).home;
 const home=await homeServer(),settings={...defaults,...stored};
 // Адрес, который человек вписал сам, не трогаем.
 if(!stored||settings.apiBase===(before||BASE))settings.apiBase=home;
 await extensionApi.storage.local.set({settings,home});await resume();
})().catch(()=>{})});
extensionApi.contextMenus?.onClicked?.addListener(async(info,tab)=>{
 if(info.menuItemId!==MENU||!info.selectionText)return;
 const pageUrl=info.frameUrl||info.pageUrl||tab?.url||"";let origin:any={};
 if(!pageUrl||restricted(pageUrl)||tab?.id===undefined||!tab.url||restricted(tab.url)|| (info.pageUrl&&restricted(info.pageUrl)))return;
 // A restricted/ambiguous document is never captured, even by the context menu.
 try{
   const ids=info.frameId&&info.frameId!==0?[0,info.frameId]:[0];
   const guard=await extensionApi.scripting.executeScript({target:{tabId:tab.id,frameIds:ids},func:fieldOpen,args:[PERSONAL]});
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
/** Число на значке: белое, если уловки есть, тёмное, если страница чистая, и никакого, если её не читали. */
async function badge(tabId:number,count:number|null){
 await extensionApi.action.setBadgeText({tabId,text:count===null?"":String(count)});
 await extensionApi.action.setBadgeBackgroundColor({tabId,color:count?"#ffffff":"#55555d"});
 if(typeof extensionApi.action.setBadgeTextColor==="function")await extensionApi.action.setBadgeTextColor({tabId,color:count?"#141416":"#ffffff"});
}
/** Свои отметки на время снимка прячем: иначе Крючок прочитает и собственные ярлычки. Заодно узнаём, какой кусок страницы снят. */
function hideOwn(hide:boolean){
 for(const el of Array.from(document.querySelectorAll<HTMLElement>("kruchok-marks,kruchok-map")))el.style.setProperty("visibility",hide?"hidden":"visible","important");
 const view={x:scrollX,y:scrollY,width:innerWidth,height:innerHeight};
 return new Promise<typeof view>(done=>{setTimeout(()=>done(view),400);requestAnimationFrame(()=>requestAnimationFrame(()=>done(view)))});
}
async function scanTab(id:number,mode:string,highlight:boolean,{auto,skip}:Settings):Promise<ScanPage>{
 const tab=await extensionApi.tabs.get(id),stop=(skipped:string):ScanPage=>({url:"",findings:[],mode,skipped});
 if(!tab.url||!/^https?:/.test(tab.url))return stop("Это служебная страница браузера, её прочитать нельзя. Откройте любой сайт и нажмите на крючок ещё раз.");
 if(skip.includes(siteOf(tab.url)))return {...stop("Вы просили не проверять этот сайт."),paused:true};
 if(restricted(tab.url))return stop("Похоже на почту, переписку или вход в аккаунт. Такие страницы Крючок не читает.");
 try{
  await inject(id);
  const result=await extensionApi.tabs.sendMessage(id,{type:"SCAN_PAGE",mode,highlight,auto});
  if(result.error)throw new Error(result.error);
  await badge(id,result.skipped||mode!=="signals"?null:result.findings.length);return result;
 }catch{return stop("Браузер не пустил расширение на эту страницу. Обновите её и нажмите на крючок ещё раз.")}
}
// Подстраховка на случай, если браузер сам скрипт не поставил. Там, где он уже работает, второй раз не запустится.
extensionApi.tabs.onUpdated.addListener(async(id,change,tab)=>{
 if(change.status==="complete"&&tab.url&&!restricted(tab.url)&&(await stored()).auto)await inject(id).catch(()=>{});
});
extensionApi.runtime.onMessage.addListener((msg,sender,send)=>{
 if(!trustedExtensionSender(sender))return;
 const allowed=["START_SCAN","JUMP","SHOW_MAP","CHECK","CAPTURE","GET_SELECTION","GET_LAST","PAGE_UPDATE","SET_AUTO","FORGET","READ_SOURCE","READ_SELECTED_TEXT"];
 if(!allowed.includes(msg?.type))return;
 (async()=>{
  if(msg.type==="PAGE_UPDATE"){
   const id=sender.tab?.id;if(id===undefined||!Number.isInteger(msg.count)||msg.count<0||msg.count>100)return {ok:false};
   if(!(await stored()).auto)return {ok:false};
   await badge(id,msg.status==="unavailable"?null:msg.count);return {ok:true};
  }
  if(msg.type==="SET_AUTO")return setAuto(Boolean(msg.on));
  if(msg.type==="FORGET"){await forget();return {ok:true}}
  if(msg.type==="START_SCAN")return scanTab(msg.tabId,msg.mode||"signals",Boolean(msg.highlight),await stored());
  if(msg.type==="JUMP"||msg.type==="GET_LAST"||msg.type==="SHOW_MAP")return extensionApi.tabs.sendMessage(msg.tabId,{type:msg.type,id:msg.id,view:msg.view});
  if(msg.type==="CHECK")return apiClient.request("check",msg.data);
  if(msg.type==="READ_SOURCE")return apiClient.request("source",msg.data);
  if(msg.type==="READ_SELECTED_TEXT"){
   const tab=await extensionApi.tabs.get(msg.tabId);
   if(!tab.active||!tab.url||restricted(tab.url))throw Error("На этой странице выделенный текст взять нельзя. Скопируйте его и вставьте сами.");
   const [guard]=await extensionApi.scripting.executeScript({target:{tabId:tab.id!},func:fieldOpen,args:[PERSONAL]});
   if(guard?.result!==false)throw Error("Здесь вводят пароль, карту или личный текст. С таких страниц Крючок ничего не берёт.");
   const rows=await extensionApi.scripting.executeScript({target:{tabId:tab.id!},func:()=>{
    const text=window.getSelection()?.toString().trim()||"";
    if(!text||/(?:[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\d[ -]?){13,19}|(?:пароль|password|cvv)\s*[:=])/i.test(text))return null;
    return {text:text.slice(0,2000),origin:{url:location.origin+location.pathname,title:document.title.slice(0,300),author:document.querySelector<HTMLMetaElement>('meta[name="author"]')?.content?.slice(0,160)||"",date:document.querySelector<HTMLMetaElement>('meta[property="article:published_time"]')?.content?.slice(0,50)||""}};
   }});
   if(!rows[0]?.result)throw Error("Сначала выделите текст на странице мышью. Письма, пароли и номера карт Крючок не берёт.");
   return rows[0].result;
  }
  if(msg.type==="CAPTURE"){
   const tab=await extensionApi.tabs.get(msg.tabId);
   if(!tab.active||!tab.url||restricted(tab.url)||typeof extensionApi.tabs.captureVisibleTab!=="function")throw new Error("Эту страницу снять нельзя. Сделайте снимок экрана сами и проверьте его на сайте.");
   const probe=await extensionApi.scripting.executeScript({target:{tabId:tab.id!},func:fieldOpen,args:[PERSONAL]});
   if(probe.length!==1||probe[0].result!==false)throw new Error("Здесь вводят пароль, карту или личный текст. Такие страницы Крючок не снимает.");
   const before=await extensionApi.tabs.query({active:true,windowId:tab.windowId});
   if(before[0]?.id!==tab.id||before[0]?.url!==tab.url)throw new Error("Вкладка сменилась. Вернитесь на неё и попробуйте ещё раз.");
   const own=(hide:boolean)=>extensionApi.scripting.executeScript({target:{tabId:tab.id!},func:hideOwn,args:[hide]}),view=(await own(true))[0]?.result;
   const d=await extensionApi.tabs.captureVisibleTab(tab.windowId,{format:"png"}).finally(()=>void own(false).catch(()=>{}));
   const after=await extensionApi.tabs.query({active:true,windowId:tab.windowId});
   if(after[0]?.id!==tab.id||after[0]?.url!==tab.url)throw new Error("Вкладка сменилась. Вернитесь на неё и попробуйте ещё раз.");
   const blob=await (await fetch(d)).blob();
   if(blob.size>8*1024*1024)throw new Error("Снимок слишком большой. Уменьшите окно браузера и попробуйте ещё раз.");
   return {image:d,view};
  }
  if(msg.type==="GET_SELECTION")return consumeTicket(msg.ticket);

 })().then(send,e=>send({error:e instanceof Error?e.message:"Не получилось. Попробуйте ещё раз."}));return true;
});
