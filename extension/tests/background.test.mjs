import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { webcrypto } from "node:crypto";
import {readFile} from "node:fs/promises";
const code=await readFile("dist/background.js","utf8");
const store={settings:{auto:false,highlight:true}},session={},events={},calls=[],scripts=new Set();let everywhere=false;
const ev=(k)=>({addListener:fn=>events[k]=fn});
const tab={id:1,url:"https://shop.example/item",active:true,windowId:5,title:"Shop"};
const chrome={
 runtime:{id:"extension",onInstalled:ev("installed"),onStartup:ev("startup"),onMessage:ev("message"),getURL:s=>"chrome-extension://extension/"+s},
 contextMenus:{removeAll:async()=>{},create:x=>calls.push(["menu",x]),onClicked:ev("clicked")},
 storage:{local:{get:async k=>k===null?{...store}:({[k]:store[k]}),set:async x=>Object.assign(store,x),remove:async k=>{for(const x of [k].flat())delete store[x]}},session:{get:async k=>k===null?({...session}):({[k]:session[k]}),set:async x=>Object.assign(session,x),remove:async k=>{for(const key of Array.isArray(k)?k:[k])delete session[key]}}},
 permissions:{contains:async p=>!p.origins.includes("https://*/*")||everywhere,remove:async p=>{calls.push(["forget",p]);everywhere=false;return true},onAdded:ev("granted"),onRemoved:ev("revoked")},
 tabs:{get:async id=>({...tab,id}),query:async()=>[{...tab,id:7,active:false},tab,{id:8,url:"https://mail.example/inbox"},{...tab,id:9,active:false,discarded:true}],captureVisibleTab:async()=>{calls.push(["capture"]);return "data:image/png;base64,AAAA"},create:async x=>calls.push(["tab",x]),onUpdated:ev("updated"),sendMessage:async(id,msg)=>{calls.push(["msg",msg]);return {url:tab.url,mode:msg.mode,findings:[{id:"f1"}]}}},
 scripting:{executeScript:async x=>{calls.push(["script",x]);return [{result:x.func?x.func.name==="fieldOpen"?false:{author:"Author",date:"2020"}:null}]},getRegisteredContentScripts:async({ids})=>ids.filter(i=>scripts.has(i)).map(id=>({id})),registerContentScripts:async list=>{for(const s of list){calls.push(["register",s]);scripts.add(s.id)}},unregisterContentScripts:async({ids})=>ids.forEach(i=>scripts.delete(i))},
 action:{setBadgeText:async x=>calls.push(["badge",x]),setBadgeBackgroundColor:async()=>{}}
};
const fetch=async (url,options)=>{calls.push(["fetch",url,options]);return new Response(JSON.stringify({verdict:"unverified"}),{status:200,headers:{"Content-Type":"application/json"}})};
vm.runInNewContext(code,{chrome,fetch,URL,AbortSignal,console,Response,crypto:webcrypto});
const send=(msg)=>new Promise(resolve=>events.message(msg,{id:"extension"},resolve));
test("installs selection context menu",async()=>{events.installed();await new Promise(r=>setImmediate(r));assert.ok(calls.some(([type,x])=>type==="menu"&&x.contexts.includes("selection")))});
test("manual page scan sets badge",async()=>{const r=await send({type:"START_SCAN",tabId:1,mode:"signals",highlight:true});assert.equal(r.findings.length,1);assert.ok(calls.some(([type,x])=>type==="badge"&&x.text==="1"))});
test("private page blocked",async()=>{const prior=tab.url;tab.url="https://mail.example/inbox";const r=await send({type:"START_SCAN",tabId:1,mode:"signals",highlight:true});assert.ok(r.skipped);tab.url=prior});
test("context selection requires explicit check",async()=>{const initial=calls.filter(x=>x[0]==="fetch").length;await events.clicked({menuItemId:"kruchok-check",selectionText:"A public claim",pageUrl:tab.url},tab);const key=Object.keys(session).find(k=>k.startsWith("pending:"));assert.ok(key);assert.equal(session[key].text,"A public claim");assert.equal(session[key].origin.url,tab.url);const entry=await send({type:"GET_SELECTION",ticket:key.slice(8)});assert.equal(entry.text,"A public claim");assert.equal(session[key],undefined);assert.equal(calls.filter(x=>x[0]==="fetch").length,initial)});
test("check requests only local API",async()=>{const r=await send({type:"CHECK",data:{claim:"A claim",allow_search:false}});assert.equal(r.verdict,"unverified");assert.ok(calls.some(([kind,url])=>kind==="fetch"&&url==="http://127.0.0.1:8000/api/v1/check"))});
test("auto off no scan on page load",async()=>{const prev=calls.filter(x=>x[0]==="script").length;await events.updated(1,{status:"complete"},tab);assert.equal(calls.filter(x=>x[0]==="script").length,prev)});
test("auto on scans local page",async()=>{store.settings.auto=true;const prev=calls.filter(x=>x[0]==="script").length;await events.updated(1,{status:"complete"},tab);assert.ok(calls.filter(x=>x[0]==="script").length>prev);store.settings.auto=false});

// Галочка «Проверять каждую страницу». Вопрос браузера о доступе закрывает окно расширения, поэтому включать проверку должен фоновый скрипт.
const settle=async()=>{for(let i=0;i<30;i++)await new Promise(r=>setImmediate(r))};
const injected=from=>calls.slice(from).filter(([kind,x])=>kind==="script"&&x.files).map(([,x])=>x.target.tabId);
test("access without the wish turns nothing on",async()=>{everywhere=true;events.granted({origins:["http://127.0.0.1:8000/*"]});await settle();assert.equal(store.settings.auto,false);assert.equal(scripts.size,0);everywhere=false});
test("the wish survives the closed window",async()=>{store.wantAuto=true;store.settings.highlight=false;const from=calls.length;everywhere=true;events.granted({origins:["https://*/*"]});await settle();
 assert.equal(store.settings.auto,true);assert.equal(store.settings.highlight,true);assert.equal("wantAuto" in store,false);
 const [,script]=calls.slice(from).find(([kind])=>kind==="register");assert.deepEqual([...script.matches],["http://*/*","https://*/*"]);assert.deepEqual([...script.js],["content.js"]);assert.equal(script.runAt,"document_idle");
 // Сначала вкладка, на которую смотрят. Почта и выгруженная вкладка не тронуты.
 assert.deepEqual(injected(from),[1,7])});
test("page report sets the badge only while checking is on",async()=>{const from=calls.length;const say=msg=>new Promise(r=>events.message(msg,{id:"extension",tab:{id:7}},r));
 await say({type:"PAGE_UPDATE",count:0,status:"complete"});await say({type:"PAGE_UPDATE",count:0,status:"unavailable"});assert.deepEqual(calls.slice(from).filter(([k])=>k==="badge").map(([,x])=>x.text),["0",""])});
test("browser restart keeps checking on",async()=>{scripts.clear();events.startup();await settle();assert.deepEqual([...scripts],["kruchok-auto"])});
test("turning off removes the script and the access",async()=>{const from=calls.length;assert.deepEqual({...await send({type:"SET_AUTO",on:false})},{ok:true});assert.equal(store.settings.auto,false);assert.equal(store.settings.highlight,true);assert.equal(scripts.size,0);assert.equal(everywhere,false);assert.ok(calls.slice(from).some(([k,x])=>k==="badge"&&x.text===""))});
test("no access, no checking",async()=>{assert.deepEqual({...await send({type:"SET_AUTO",on:true})},{ok:false});assert.equal(store.settings.auto,false)});
test("access taken away in browser settings",async()=>{everywhere=true;await send({type:"SET_AUTO",on:true});assert.equal(store.settings.auto,true);everywhere=false;events.revoked({origins:["https://*/*"]});await settle();assert.equal(store.settings.auto,false);assert.equal(scripts.size,0)});
test("own labels are hidden while the page is captured",async()=>{const from=calls.length;const q=chrome.tabs.query;chrome.tabs.query=async()=>[tab];await send({type:"CAPTURE",tabId:1});chrome.tabs.query=q;
 assert.deepEqual(calls.slice(from).filter(([k,x])=>k==="capture"||x?.func?.name==="hideOwn").map(([k,x])=>k==="capture"?"снимок":x.args[0]?"спрятали":"вернули"),["спрятали","снимок","вернули"])});

test("private context selection is never stored",async()=>{const before=Object.keys(session).length;const old=tab.url;tab.url="https://mail.example/inbox";await events.clicked({menuItemId:"kruchok-check",selectionText:"synthetic private text",pageUrl:tab.url},tab);assert.equal(Object.keys(session).length,before);tab.url=old});
test("selection tickets cannot be replayed or stolen",async()=>{assert.equal(await send({type:"GET_SELECTION",ticket:"invalid"}),null)})
test("a site the person asked to skip is not even opened",async()=>{store.settings.skip=["shop.example"];const from=calls.length,r=await send({type:"START_SCAN",tabId:1,mode:"signals",highlight:true});assert.equal(r.paused,true);assert.ok(r.skipped);assert.equal(calls.slice(from).filter(([k])=>k==="script").length,0);store.settings.skip=[]});
test("forgetting promises keeps settings",async()=>{store["seen:1"]={at:1,items:{}};store["seen:2"]={at:2,items:{}};assert.deepEqual({...await send({type:"FORGET"})},{ok:true});assert.ok(!Object.keys(store).some(k=>k.startsWith("seen:")));assert.ok(store.settings)});
