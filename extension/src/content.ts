import {extensionApi} from "./compat";
import {detect,Finding,PLAIN,ScanPage,restricted,sentence} from "./shared";
import {PRIVATE_FORM,PAYMENT_FIELD,visible,safeText,policyLinks,paidOptionText,selectionKind,textBlocks} from "./dom";
import {Marks,MarkItem} from "../../shared/marks";
import {LAYOUT_TRICKS} from "../../shared/tricks";

declare global{interface Window{__kruchokReady?:boolean}}
if(!window.__kruchokReady){
 window.__kruchokReady=true;
 const MARK="kruchok-highlight-v12",LIMIT=5000;
 const marks=new Marks(document.documentElement),marked=new Set<HTMLElement>();
 let last:ScanPage={url:"",findings:[],mode:"signals",status:"unavailable"};
 let observer:MutationObserver|undefined,timer:number|undefined;

 function stopAuto(){observer?.disconnect();observer=undefined;if(timer!==undefined)clearTimeout(timer);timer=undefined}
 const words=(nodes:Iterable<Node>)=>Array.from(nodes,n=>n.textContent||"").join("").replace(/\d+/g,"");
 /** Стоит ли проверять страницу заново: свои отметки и тиканье таймера не в счёт. */
 function matters(c:MutationRecord){
  if(c.target===marks.host)return false;
  if(c.type==="characterData")return (c.oldValue||"").replace(/\d+/g,"")!==(c.target.textContent||"").replace(/\d+/g,"");
  if(c.type==="childList"){
   const own=(n:Node)=>n===marks.host,added=Array.from(c.addedNodes).filter(n=>!own(n)),removed=Array.from(c.removedNodes).filter(n=>!own(n));
   if(!added.length&&!removed.length)return false;
   return !(added.length&&removed.length&&added.every(n=>n instanceof Text)&&words(added)===words(removed));
  }
  if(c.attributeName!=="class")return true;
  const plain=(v:string|null)=>(v||"").split(/\s+/).filter(x=>x&&x!==MARK).sort().join(" ");
  return plain(c.oldValue)!==plain((c.target as HTMLElement).getAttribute("class"));
 }
 function startAuto(highlight:boolean){
  stopAuto();
  observer=new MutationObserver(changes=>{
   if(timer!==undefined||!changes.some(matters))return;
   timer=window.setTimeout(()=>{timer=undefined;const result=scan("signals",highlight);
    if(result.skipped)stopAuto();
    void extensionApi.runtime.sendMessage({type:"PAGE_UPDATE",count:result.findings.length,status:result.status}).catch(()=>{});
   },700);
  });
  observer.observe(document.documentElement,{childList:true,characterData:true,characterDataOldValue:true,attributes:true,attributeOldValue:true,attributeFilter:["class","style","hidden","aria-hidden","aria-label","aria-checked","aria-pressed","checked"],subtree:true});
 }
 function flag(items:MarkItem[],cast:boolean){
  const now=new Set(items.map(i=>i.el));
  for(const el of marked)if(!now.has(el)){el.classList.remove(MARK);marked.delete(el)}
  for(const el of now)if(!marked.has(el)){el.classList.add(MARK);marked.add(el)}
  if(items.length)marks.show(items,{cast});else marks.clear();
 }

 function scan(mode:string,highlight:boolean,cast=false):ScanPage{
  const checkedAt=new Date().toISOString(),url=location.origin+location.pathname;
  const stop=(reason:string):ScanPage=>{flag([],false);return last={url,findings:[],mode,skipped:reason,status:"unavailable",checkedAt,completedAt:new Date().toISOString()}};
  if(restricted(location.href)||document.querySelector(PRIVATE_FORM))return stop("Здесь вводят пароль или пишут личное, поэтому Крючок эту страницу не читает.");
  if(mode!=="purchase"&&document.querySelector(PAYMENT_FIELD))return stop("Здесь вводят номер карты, поэтому уловки Крючок не ищет. Условия оплаты проверить можно.");
  const warnings:string[]=[],findings:Finding[]=[],items:MarkItem[]=[],known=new Map<string,Finding>();
  let readable=0,optionsRead:boolean|null=mode==="purchase"?true:null;
  const add=(el:HTMLElement,f:Omit<Finding,"id">)=>{
   const key=f.code+":"+f.quote;let same=known.get(key);
   if(same)same.count=(same.count||1)+1;
   else{
    if(findings.length>=100)return;
    same={id:"f"+(findings.length+1),...f,href:el.id?url+"#"+encodeURIComponent(el.id):url};findings.push(same);known.set(key,same);
   }
   if(items.length<150)items.push({id:same.id,el,phrase:f.phrase,name:f.title,color:f.color,why:f.reason,advice:f.advice});
  };
  const layout=(el:HTMLElement,code:string,quote:string)=>{const t=LAYOUT_TRICKS.find(x=>x.code===code)!;add(el,{code,title:t.name,quote,reason:t.why,advice:t.advice,color:t.color,level:"structure"})};

  const blocks=textBlocks(LIMIT);
  if(blocks.length>=LIMIT)warnings.push("Страница очень длинная, Крючок прочитал только её начало.");
  for(const {el,text} of blocks){
   readable++;if(text.length>4000)continue;
   const hits=detect(text,mode);
   // Короткую надпись отмечаем целиком: «17 человек смотрят этот товар», а не первые три слова.
   const whole=hits.length===1&&text.length<=60;
   for(const h of hits)add(el,{code:h.code,title:h.title,quote:sentence(text,h.at,h.phrase.length),phrase:whole?text:h.phrase,reason:h.reason,advice:h.advice,color:h.color,level:"rule"});
   // Условие часто разбито на два соседних абзаца: «Первые 7 дней бесплатно» и «Затем 499 ₽ в месяц».
   if(mode==="purchase"&&!hits.some(h=>h.code==="V1-trial-convert")&&/пробн|бесплатн|free trial|days? free/i.test(text)&&el.nextElementSibling instanceof HTMLElement){
    const next=safeText(el.nextElementSibling),both=text+" "+next;
    if(next&&both.length<=380)for(const h of detect(both,mode))if(h.code==="V1-trial-convert")add(el,{code:h.code,title:h.title,quote:both,reason:h.reason,color:h.color,level:"rule"});
   }
  }
  if(mode!=="privacy"){
   const options=Array.from(document.querySelectorAll<HTMLElement>("input[type=checkbox],input[type=radio],[role=checkbox],[role=radio],[role=switch],[aria-pressed],[role=option][aria-selected]"));
   if(options.length>100&&mode==="purchase")optionsRead=false;
   for(const el of options.slice(0,100)){
    const label=(el instanceof HTMLInputElement?el.labels?.[0]||el.closest<HTMLLabelElement>("label"):el)||el;
    if(!visible(label))continue;
    const text=paidOptionText(el);if(!text)continue;
    readable++;const state=selectionKind(el);
    if(state==="default")layout(label,"V1-preselected",text);
    else if(mode==="signals")continue;
    else if(state==="unknown"){optionsRead=false;add(label,{code:"V1-option-unknown",title:"Непонятно, выбрана ли услуга",quote:text,reason:"Крючок не разобрал этот переключатель. Проверьте его сами.",color:PLAIN,level:"structure",selected:null})}
    else if(state==="current")add(label,{code:"V1-selected",title:"Платная услуга выбрана",quote:text,reason:"Кто её выбрал, вы или сайт, Крючок не знает. Проверьте итоговую сумму.",color:PLAIN,level:"structure",selected:true});
   }
   for(const f of findings)if(f.code==="V1-preselected")f.selected=true;
   if(optionsRead===false)warnings.push("Не все переключатели удалось прочитать. Проверьте их сами.");
  }
  if(mode==="signals"){
   for(const el of Array.from(document.querySelectorAll<HTMLElement>("button,[role=button]")).slice(0,LIMIT)){
    const text=safeText(el);if(!/^(?:нет[, ]*спасибо|отказаться|отклонить|reject all|decline|no thanks)$/i.test(text))continue;
    const group=el.parentElement;if(!group||group.children.length>8)continue;
    const accept=Array.from(group.querySelectorAll<HTMLElement>("button,[role=button]")).find(x=>/принять|согласен|разрешить|accept|agree/i.test(safeText(x)));
    if(accept){const a=accept.getBoundingClientRect(),b=el.getBoundingClientRect();if(a.width*a.height>b.width*b.height*1.6)layout(el,"D2-asymmetry",text)}
   }
  }
  const links=mode==="privacy"?policyLinks():[];
  if(!readable&&!links.length)return stop("На странице нет текста, который можно проверить.");
  if(findings.length>=100)warnings.push("Нашлось слишком много, показаны первые сто.");
  flag(highlight?items:[],cast);
  return last={url,findings,mode,optionsRead,policyLinks:links,warnings,status:warnings.length?"partial":"complete",checkedAt,completedAt:new Date().toISOString()};
 }

 extensionApi.runtime.onMessage.addListener((message,_sender,send)=>{
  if(message?.type==="SCAN_PAGE"){
   try{
    stopAuto();const again=marked.size>0&&last.mode===(message.mode||"signals"),result=scan(message.mode||"signals",Boolean(message.highlight),!again&&!message.auto);
    if(message.auto&&result.mode==="signals"&&!result.skipped)startAuto(Boolean(message.highlight));send(result);
   }catch{send({error:"Не получилось прочитать страницу. Обновите её и попробуйте ещё раз."})}
   return;
  }
  if(message?.type==="STOP_AUTO"||message?.type==="CLEAR"){stopAuto();flag([],false);last={...last,findings:[],status:"unavailable"};send({ok:true});return}
  if(message?.type==="JUMP"){send({ok:marks.open(message.id)});return}
  if(message?.type==="GET_LAST"){send(last);return}
 });
}
