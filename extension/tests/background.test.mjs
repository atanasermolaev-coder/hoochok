import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFile} from "node:fs/promises";
const code=await readFile("dist/background.js","utf8");
const store={settings:{auto:false,highlight:true}},session={},events={},calls=[];
const ev=(k)=>({addListener:fn=>events[k]=fn});
const tab={id:1,url:"https://shop.example/item",active:true,windowId:5,title:"Shop"};
const chrome={
 runtime:{id:"extension",onInstalled:ev("installed"),onMessage:ev("message"),getURL:s=>"chrome-extension://extension/"+s},
 contextMenus:{removeAll:cb=>cb(),create:x=>calls.push(["menu",x]),onClicked:ev("clicked")},
 storage:{local:{get:async k=>({[k]:store[k]}),set:async x=>Object.assign(store,x)},session:{get:async k=>({[k]:session[k]}),set:async x=>Object.assign(session,x),remove:async k=>delete session[k]}},
 tabs:{get:async id=>({...tab,id}),create:async x=>calls.push(["tab",x]),onUpdated:ev("updated"),sendMessage:async(id,msg)=>{calls.push(["msg",msg]);return {url:tab.url,mode:msg.mode,findings:[{id:"f1"}]}}},
 scripting:{executeScript:async x=>{calls.push(["script",x]);return [{result:x.func?{author:"Author",date:"2020"}:null}]}},
 action:{setBadgeText:async x=>calls.push(["badge",x]),setBadgeBackgroundColor:async()=>{}}
};
const fetch=async (url,options)=>{calls.push(["fetch",url,options]);return new Response(JSON.stringify({verdict:"unverified"}),{status:200,headers:{"Content-Type":"application/json"}})};
vm.runInNewContext(code,{chrome,fetch,URL,AbortSignal,console,Response});
const send=(msg)=>new Promise(resolve=>events.message(msg,{id:"extension"},resolve));
test("installs selection context menu",async()=>{events.installed();assert.ok(calls.some(([type,x])=>type==="menu"&&x.contexts.includes("selection")))});
test("manual page scan sets badge",async()=>{const r=await send({type:"START_SCAN",tabId:1,mode:"signals",highlight:true});assert.equal(r.findings.length,1);assert.ok(calls.some(([type,x])=>type==="badge"&&x.text==="1"))});
test("private page blocked",async()=>{const prior=tab.url;tab.url="https://mail.example/inbox";const r=await send({type:"START_SCAN",tabId:1,mode:"signals",highlight:true});assert.ok(r.skipped);tab.url=prior});
test("context selection requires explicit check",async()=>{const initial=calls.filter(x=>x[0]==="fetch").length;await events.clicked({menuItemId:"kruchok-check",selectionText:"A public claim",pageUrl:tab.url},tab);assert.equal(session.pending.text,"A public claim");assert.equal(session.pending.origin.url,tab.url);const entry=await send({type:"GET_SELECTION"});assert.equal(entry.text,"A public claim");assert.equal(session.pending,undefined);assert.equal(calls.filter(x=>x[0]==="fetch").length,initial)});
test("check requests only local API",async()=>{const r=await send({type:"CHECK",data:{claim:"A claim",allow_search:false}});assert.equal(r.verdict,"unverified");assert.ok(calls.some(([kind,url])=>kind==="fetch"&&url==="http://127.0.0.1:8000/api/v1/check"))});
test("auto off no scan on page load",async()=>{const prev=calls.filter(x=>x[0]==="script").length;await events.updated(1,{status:"complete"},tab);assert.equal(calls.filter(x=>x[0]==="script").length,prev)});
test("auto on scans local page",async()=>{store.settings.auto=true;const prev=calls.filter(x=>x[0]==="script").length;await events.updated(1,{status:"complete"},tab);assert.ok(calls.filter(x=>x[0]==="script").length>prev);store.settings.auto=false});
