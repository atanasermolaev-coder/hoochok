import {BASE,defaults,restricted,ScanPage} from "./shared";
const MENU="kruchok-check";
chrome.runtime.onInstalled.addListener(()=>{chrome.contextMenus.removeAll(()=>{chrome.contextMenus.create({id:MENU,title:"Проверить в «Крючке»",contexts:["selection"]})});chrome.storage.local.get("settings").then(x=>{if(!x.settings)chrome.storage.local.set({settings:defaults})})});
chrome.contextMenus.onClicked.addListener(async(info,tab)=>{
 if(info.menuItemId!==MENU||!info.selectionText)return;
 const pageUrl=info.pageUrl||tab?.url||"";let origin:any={};
 if(pageUrl&&!restricted(pageUrl)){
   const u=new URL(pageUrl);origin={url:u.origin+u.pathname,title:(tab?.title||"").slice(0,300)};
   if(tab?.id!==undefined){
    try{
     const res=await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>({author:document.querySelector<HTMLMetaElement>('meta[name="author"],meta[property="article:author"]')?.content||"",date:document.querySelector<HTMLMetaElement>('meta[property="article:published_time"],meta[name="date"]')?.content||""})});
     origin={...origin,author:res[0]?.result?.author.slice(0,160)||"",date:res[0]?.result?.date.slice(0,50)||""};
    }catch{}
   }
 }
 await chrome.storage.session.set({pending:{text:info.selectionText.slice(0,2000),origin,tabId:tab?.id}});
 await chrome.tabs.create({url:chrome.runtime.getURL("popup.html?panel=1&mode=fact")});
});
async function scanTab(id:number,mode:string,highlight:boolean):Promise<ScanPage>{
 const tab=await chrome.tabs.get(id);
 if(!tab.url||restricted(tab.url))return {url:"",findings:[],mode,skipped:"На этой странице анализ выключен."};
 try{await chrome.scripting.executeScript({target:{tabId:id},files:["content.js"]});const result=await chrome.tabs.sendMessage(id,{type:"SCAN_PAGE",mode,highlight});
 if(result.error)throw new Error(result.error);
 await chrome.action.setBadgeText({tabId:id,text:result.findings.length?String(result.findings.length):""});
 await chrome.action.setBadgeBackgroundColor({tabId:id,color:"#b9572b"});return result;
 }catch{return {url:"",findings:[],mode,skipped:"Нет доступа к странице. Откройте обычный сайт и нажмите на значок расширения."}}
}
chrome.tabs.onUpdated.addListener(async(id,change,tab)=>{
 if(change.status!=="complete")return;
 chrome.action.setBadgeText({tabId:id,text:""}).catch(()=>{});
 const r=await chrome.storage.local.get("settings");const s={...defaults,...(r.settings as Partial<typeof defaults>|undefined)};
 if(s.auto&&tab.url&&!restricted(tab.url))await scanTab(id,"signals",s.highlight);
});
async function request(path:string,body:any,raw=false){
 const r=await fetch(BASE+"/api/v1/"+path,{method:"POST",headers:{"Content-Type":raw?"image/png":"application/json"},body:raw?body:JSON.stringify(body),signal:AbortSignal.timeout(60000)});
 const data=await r.json();if(!r.ok)throw new Error(typeof data.detail==="string"?data.detail:"Ошибка сервера "+r.status);return data;
}
chrome.runtime.onMessage.addListener((msg,sender,send)=>{
 if(sender.id!==chrome.runtime.id)return;
 const allowed=["START_SCAN","JUMP","CLEAR","CHECK","CAPTURE","GET_SELECTION","GET_LAST"];
 if(!allowed.includes(msg?.type))return;
 (async()=>{
  if(msg.type==="START_SCAN")return scanTab(msg.tabId,msg.mode||"signals",Boolean(msg.highlight));
  if(msg.type==="JUMP"||msg.type==="CLEAR"||msg.type==="GET_LAST")return chrome.tabs.sendMessage(msg.tabId,{type:msg.type,id:msg.id});
  if(msg.type==="CHECK")return request("check",msg.data);
  if(msg.type==="CAPTURE"){
   const tab=await chrome.tabs.get(msg.tabId);
   if(!tab.active||!tab.url||restricted(tab.url))throw new Error("Снимок этой страницы недоступен.");
   const probe=await chrome.scripting.executeScript({target:{tabId:tab.id!},func:()=>!!document.querySelector('input[type="password"],[contenteditable="true"],input[autocomplete*="cc-number"]')});
   if(probe[0].result)throw new Error("Страница может содержать частные данные.");
   const d=await chrome.tabs.captureVisibleTab(tab.windowId,{format:"png"});const blob=await (await fetch(d)).blob();
   if(blob.size>8*1024*1024)throw new Error("Снимок больше 8 МБ.");
   return {scan:await request("analyze",blob,true),image:d};
  }
  if(msg.type==="GET_SELECTION"){const data=await chrome.storage.session.get("pending");await chrome.storage.session.remove("pending");return data.pending||null}
 })().then(send,e=>send({error:e instanceof Error?e.message:"Не удалось выполнить операцию."}));return true;
});
