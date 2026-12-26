import test from "node:test";
import assert from "node:assert/strict";
import {build} from "esbuild";
const result=await build({entryPoints:["src/sureness.ts"],bundle:true,format:"esm",write:false,platform:"node"});
globalThis.chrome??={runtime:{id:"test"}};
const {sureOfWords,sureOfCondition,sureOfLayout,sureText,levelOf}=await import("data:text/javascript;base64,"+Buffer.from(result.outputFiles[0].text).toString("base64"));
const words=(code,phrase,text=phrase,rest={})=>levelOf(sureOfWords({code,phrase,text,...rest}));
const story=" Дальше идёт длинный рассказ о том, как устроен магазин.".repeat(8);
test("a shaming refusal and a short label are clear",()=>{assert.equal(words("K8","Нет, я не хочу экономить"),"high");assert.equal(words("K6","Торопитесь"),"high")});
test("the same words in a long text are weaker",()=>assert.equal(words("K6","Торопитесь","Торопитесь."+story),"low"));
test("a lone epithet in a paragraph is weak",()=>assert.equal(words("K2","невероятный","x".repeat(150)),"low"));
test("another trick nearby adds confidence",()=>assert.equal(words("K1","будет поздно","x".repeat(150),{others:1}),"high"));
test("a claim that may be true stays medium until time disproves it",()=>{for(const [c,p] of [["K6","Только сегодня"],["K7","Осталось 2 штуки"],["K7","17 человек смотрят"],["K6","00:14:59"]])assert.equal(words(c,p,p,{others:1}),"medium",p)});
test("a full price nearby proves a split price",()=>assert.equal(words("K9","от 24 ₽ в мес","x".repeat(400),{checked:true}),"high"));
test("conditions and layout",()=>{
 assert.equal(levelOf(sureOfCondition("V1-renewal")),"high");assert.equal(levelOf(sureOfCondition("V2-purpose")),"medium");assert.equal(levelOf(sureOfCondition("V1-trial-convert",true)),"medium");
 assert.equal(levelOf(sureOfLayout("V1-preselected")),"high");assert.equal(levelOf(sureOfLayout("D2-asymmetry")),"medium");assert.equal(levelOf(sureOfLayout("V1-option-unknown")),"low");
});
test("percent stays within bounds and never promises certainty",()=>{
 for(const code of ["K1","K2","K6","K8"])for(const size of [10,150,400])for(const others of [0,2]){const n=sureOfWords({code,phrase:"x",text:"x".repeat(size),others});assert.ok(Number.isInteger(n)&&n>0&&n<=95,`${code} ${size}: ${n}`)}
});
test("text for a card",()=>assert.equal(sureText(30),"Уверенность низкая, 30%. Признак слабый, решайте сами."));
