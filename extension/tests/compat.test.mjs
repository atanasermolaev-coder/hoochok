import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
const result=await build({entryPoints:['src/compat.ts'],bundle:true,format:'iife',globalName:'Compat',write:false,platform:'node'});
const code=result.outputFiles[0].text;
function make(scheme,{session=false}={}){
 const store={},browser={runtime:{id:'test-id',getURL:x=>`${scheme}://b3cf495e-2c2d-44dd-8615-4380bd301def${x}`},storage:session?{session:{get:async k=>k===null?({...store}):({[k]:store[k]}),set:async d=>Object.assign(store,d),remove:async k=>{for(const key of Array.isArray(k)?k:[k])delete store[key]}}}:{}};
 const context=vm.createContext({browser,chrome:{runtime:{id:'not-used',getURL:()=>''}},URL,Date,Map,crypto:webcrypto});vm.runInContext(code,context);return {a:context.Compat,store};
}
for(const [scheme,expected] of [['safari-web-extension','safari'],['moz-extension','firefox'],['chrome-extension','chromium']])test(scheme+' uses promise namespace and expected host pattern',()=>{const {a}=make(scheme);assert.equal(a.browserFamily(),expected);assert.equal(a.extensionApi.runtime.id,'test-id');assert.equal(a.permissionPattern('http://127.0.0.1:8000'),expected==='chromium'?'http://127.0.0.1:8000/*':'http://127.0.0.1/*');assert.equal(a.trustedExtensionSender({id:'bad',url:'https://example.com/'}),false);assert.equal(a.trustedExtensionSender({id:'test-id'}),true);});
test('ephemeral fallback ticket is one-time, no persistent API',async()=>{const {a}=make('safari-web-extension');const ticket=webcrypto.randomUUID();await a.saveTicket(ticket,{text:'synthetic selection',origin:{},tabId:1,expires:Date.now()+1000});assert.equal((await a.consumeTicket(ticket)).text,'synthetic selection');assert.equal(await a.consumeTicket(ticket),null)});
test('session ticket survives API context and is consumed',async()=>{const {a,store}=make('moz-extension',{session:true});const ticket=webcrypto.randomUUID();await a.saveTicket(ticket,{text:'synthetic selection',origin:{},tabId:1,expires:Date.now()+1000});assert.ok(store['pending:'+ticket]);await a.consumeTicket(ticket);assert.equal(store['pending:'+ticket],undefined)});
