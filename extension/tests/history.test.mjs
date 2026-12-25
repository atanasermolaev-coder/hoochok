import test from "node:test";
import assert from "node:assert/strict";
import {build} from "esbuild";
const result=await build({entryPoints:["../shared/history-contract.ts"],bundle:true,format:"esm",write:false,platform:"node"});
const {makeEntry,migrateEntry}=await import("data:text/javascript;base64,"+Buffer.from(result.outputFiles[0].text).toString("base64"));
const time="2026-12-25T10:00:00.000Z";
test("history keeps completedAt and actual mode",()=>{const r=makeEntry("Источники","claim",{claim:"claim",mode:"verify",verdict:"supported",completedAt:time,sources:[{url:"https://example.org/source"}]});assert.equal(r.checkedAt,time);assert.equal(r.mode,"verify");assert.equal(r.outcome,"supported");assert.deepEqual(r.links,["https://example.org/source"]);assert.ok(r.savedAt!==time)});
test("image and heatmap are not stored",()=>{const r=makeEntry("scan","test",{awmi:0.1,image:"secret",heatmap:"secret",screenshot:"secret"});for(const k of ["image","heatmap","screenshot"])assert.ok(!(k in r.result))});
test("migrate old history without losing ID or date",()=>{const r=migrateEntry({id:"historic",title:"test",mode:"Источники",date:time,result:{claim:"test",verdict:"unverified"}});assert.equal(r.id,"historic");assert.equal(r.checkedAt,time);assert.equal(r.result.claim,"test")});
