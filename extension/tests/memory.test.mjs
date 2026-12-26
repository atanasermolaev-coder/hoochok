import test from "node:test";
import assert from "node:assert/strict";
import {build} from "esbuild";
const store={settings:{auto:true}};
globalThis.chrome={runtime:{id:"extension"},storage:{local:{get:async k=>k===null?{...store}:{[k]:store[k]},set:async x=>void Object.assign(store,structuredClone(x)),remove:async k=>{for(const x of [k].flat())delete store[x]}}}};
const {outputFiles:[file]}=await build({entryPoints:["src/memory.ts"],bundle:true,format:"esm",write:false,platform:"node"});
const {MEMORY,compare,forget,hash,promiseOf,recall,secondsLeft,tidy}=await import("data:text/javascript;base64,"+Buffer.from(file.text).toString("base64"));
const at=(day,time="12:00:00")=>new Date(`2026-12-${day}T${time}`).getTime(),HOUR=36e5,shop="https://shop.example/lamp";

test("time on a timer is read in seconds",()=>{
 assert.equal(secondsLeft("До конца акции 00:14:59"),899);assert.equal(secondsLeft("2:14:59:30"),226770);
 for(const text of ["Работаем с 10:00 до 18:00","26.12.2026","1:2:3:4:5:6"])assert.equal(secondsLeft(text),null,text);
});
test("only promises that time can check are remembered",()=>{
 assert.equal(promiseOf("K6","До конца акции 00:14:59","До конца акции 00:14:59").kind,"clock");
 assert.equal(promiseOf("K6","Только сегодня","Только сегодня скидка").kind,"day");
 assert.equal(promiseOf("K7","Осталось 3 штуки","Осталось 3 штуки").kind,"stock");
 for(const [code,phrase] of [["K6","Успейте купить"],["K7","Все уже купили"],["K2","Невероятно"]])assert.equal(promiseOf(code,phrase,phrase),null,phrase);
 // Пока таймер идёт, это одно и то же обещание.
 assert.equal(promiseOf("K6","00:14:59","До конца 00:14:59").key,promiseOf("K6","00:02:10","До конца 00:02:10").key);
});
test("the same words on another day",()=>{
 const vow={key:"day|только сегодня",kind:"day"},{page,notes}=compare(undefined,[vow],at(23));assert.deepEqual(notes,{});
 assert.deepEqual(compare(page,[vow],at(23,"23:00:00")).notes,{});
 assert.match(compare(page,[vow],at(26)).notes[vow.key],/писали 23 декабря/);
 const left={key:"stock|осталось 3 штуки",kind:"stock"};assert.match(compare(compare(undefined,[left],at(24)).page,[left],at(26)).notes[left.key],/Столько же оставалось 24 декабря/);
});
test("a timer that started again",()=>{
 const key="clock|до конца",first=compare(undefined,[{key,kind:"clock",end:at(26)+HOUR}],at(26)).page;
 // Обновили страницу: тот же срок, погрешность в пару секунд.
 assert.deepEqual(compare(first,[{key,kind:"clock",end:at(26)+HOUR+3000}],at(26)+6e4).notes,{});
 assert.match(compare(first,[{key,kind:"clock",end:at(26)+3*HOUR}],at(26)+2*HOUR).notes[key],/начался заново. В прошлый раз он кончался в 13:00/);
 assert.match(compare(first,[{key,kind:"clock",end:at(27)+HOUR}],at(27)).notes[key],/кончался 26 декабря в 13:00/);
});
test("two timers with one label are left alone",()=>{
 const key="clock|до конца",{page,notes}=compare(undefined,[{key,kind:"clock",end:at(26)+HOUR},{key,kind:"clock",end:at(26)+5*HOUR}],at(26));assert.deepEqual(notes,{});assert.deepEqual(page.items,{});
});
test("the address is not stored, only its number",async()=>{
 await recall(shop,[{key:"day|только сегодня",kind:"day"}],at(23));
 const [key]=Object.keys(store).filter(k=>k.startsWith(MEMORY));assert.equal(key,MEMORY+hash(shop));assert.ok(!JSON.stringify(store).includes("shop.example"));assert.notEqual(hash(shop),hash(shop+"s"));
 assert.match((await recall(shop,[{key:"day|только сегодня",kind:"day"}],at(26)))["day|только сегодня"],/23 декабря/);
});
test("a private window remembers nothing",async()=>{
 const before=JSON.stringify(store);chrome.extension={inIncognitoContext:true};
 assert.deepEqual(await recall("https://secret.example/",[{key:"day|только сегодня",kind:"day"}],at(26)),{});assert.equal(JSON.stringify(store),before);delete chrome.extension;
});
test("old pages are dropped, «forget» clears only the memory",async()=>{
 store[MEMORY+"old"]={at:at(26)-91*24*HOUR,items:{}};await tidy(at(26));assert.equal(MEMORY+"old" in store,false);assert.equal(MEMORY+hash(shop) in store,true);
 await forget();assert.deepEqual(Object.keys(store),["settings"]);
});
