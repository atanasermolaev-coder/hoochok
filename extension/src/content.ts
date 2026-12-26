import {extensionApi} from "./compat";
import {defaults,detect,Finding,Mode,PLAIN,ScanPage,purchase,Settings,restricted,sentence,siteOf} from "./shared";
import {PRIVATE_FORM,PAYMENT_FIELD,TextBlock,fieldOpen,visible,safeText,policyLinks,paidOptionText,selectionKind,textBlocks} from "./dom";
import {Vow,hash,promiseOf,recall,secondsLeft} from "./memory";
import {Marks,MarkItem} from "../../shared/marks";
import {LAYOUT_TRICKS} from "../../shared/tricks";
import {HeatLayer} from "./heat";
import {sureOfCondition,sureOfLayout,sureOfWords,sureText,PROVEN} from "./sureness";

declare global{interface Window{__kruchokReady?:boolean}}
if(!window.__kruchokReady){
 window.__kruchokReady=true;
 const MARK="kruchok-highlight-v12",LIMIT=5000,MODES:Mode[]=["signals","purchase","privacy"],site=siteOf(location.href);
 const marks=new Marks(document.documentElement),marked=new Set<HTMLElement>(),heat=new HeatLayer(marks.host);
 let last:ScanPage={url:"",findings:[],mode:"signals",status:"unavailable"};
 let observer:MutationObserver|undefined,timer:number|undefined,shown=true,pause=700,skipped=false,shownItems:MarkItem[]=[];

 function stopAuto(){observer?.disconnect();observer=undefined;clearTimeout(timer);timer=undefined}
 const own=(n:Node)=>n===marks.host||n===heat.host;
 const words=(nodes:Iterable<Node>)=>Array.from(nodes,n=>n.textContent||"").join("").replace(/\d+/g,"");
 /** Стоит ли проверять страницу заново: свои отметки и тиканье таймера не в счёт. */
 function matters(c:MutationRecord){
  if(own(c.target))return false;
  if(c.type==="characterData")return (c.oldValue||"").replace(/\d+/g,"")!==(c.target.textContent||"").replace(/\d+/g,"");
  if(c.type==="childList"){
   const added=Array.from(c.addedNodes).filter(n=>!own(n)),removed=Array.from(c.removedNodes).filter(n=>!own(n));
   if(!added.length&&!removed.length)return false;
   return !(added.length&&removed.length&&added.every(n=>n instanceof Text)&&words(added)===words(removed));
  }
  if(c.attributeName!=="class")return true;
  const plain=(v:string|null)=>(v||"").split(/\s+/).filter(x=>x&&x!==MARK).sort().join(" ");
  return plain(c.oldValue)!==plain((c.target as HTMLElement).getAttribute("class"));
 }
 /** Проверка без нажатий: сейчас и каждый раз, когда страница заметно изменилась. */
 function check(){
  if(!observer)return;
  // Вкладку в фоне никто не видит: проверим, когда на неё перейдут.
  if(document.hidden){document.addEventListener("visibilitychange",check,{once:true});return}
  clearTimeout(timer);timer=undefined;const began=performance.now();
  try{scan(MODES.find(m=>m===last.mode)||"signals",shown,{all:last.mode!=="signals"})}catch{/* страница перестраивается, посмотрим на неё при следующем изменении */}
  // Тяжёлую страницу проверяем реже, чтобы она не тормозила.
  pause=Math.max(700,(performance.now()-began)*20);
  report();
 }
 function startAuto(highlight:boolean){
  stopAuto();shown=highlight;
  observer=new MutationObserver(changes=>{
   // Пока открыта форма входа, текст не читаем: ждём только, когда она уйдёт. Пустая страница тоже может наполниться позже.
   if(timer!==undefined||!changes.some(last.skipped?c=>c.type!=="characterData"&&!own(c.target):matters))return;
   timer=window.setTimeout(check,pause);
  });
  observer.observe(document.documentElement,{childList:true,characterData:true,characterDataOldValue:true,attributes:true,attributeOldValue:true,attributeFilter:["class","style","hidden","aria-hidden","aria-label","aria-checked","aria-pressed","checked"],subtree:true});
 }
 function flag(items:MarkItem[],cast:boolean){
  const now=new Set(items.map(i=>i.el));
  for(const el of marked)if(!now.has(el)){el.classList.remove(MARK);marked.delete(el)}
  for(const el of now)if(!marked.has(el)){el.classList.add(MARK);marked.add(el)}
  if(items.length)marks.show(items,{cast});else marks.clear();
 }

 /**
  * «От 24 ₽ в месяц» у товара прячет его цену, а у интернета или спортзала это и есть цена.
  * Поэтому ищем рядом полную: она должна быть хотя бы вдвое больше платежа.
  */
 function splits(el:HTMLElement,phrase:string){
  const number=(s:string)=>Number(s.replace(/\s/g,"").replace(",",".")),part=number(phrase.match(/\d[\d\s]*(?:[.,]\d+)?/)?.[0]||"0");
  for(let p:HTMLElement|null=el,i=0;p&&p!==document.body&&i<9;p=p.parentElement,i++){
   const text=p.innerText||"";if(text.length>2500)break;
   for(const m of text.matchAll(/(\d[\d\s]*(?:[.,]\d+)?)\s*(?:₽|руб|₸|֏|\$|€)(?!\s*(?:в|\/|за|[×xх])\s*(?:мес|нед|день|сут|\d))/giu))if(number(m[1])>=part*2)return true;
  }
  return false;
 }
 type Reading={findings:Finding[];items:MarkItem[];warnings:string[];optionsRead:boolean|null;/** Сколько кусков текста удалось прочитать. */readable:number};
 /** Прочитать страницу в одном из трёх режимов. Ничего на ней не меняет. */
 function read(mode:Mode,blocks:TextBlock[],url:string):Reading{
  const warnings:string[]=[],findings:Finding[]=[],items:MarkItem[]=[],known=new Map<string,Finding>();
  let readable=0,optionsRead:boolean|null=mode==="purchase"?true:null;
  const add=(el:HTMLElement|null,given:Omit<Finding,"id">)=>{
   const f={...given,sure:Number(given.sure)||sureOfLayout(given.code)};
   // «3 ед осталось» и «77 ед осталось» в соседних карточках: в списке это одна строка.
   const key=f.code+":"+(f.code==="K7"?f.quote.replace(/\d[\d\s]*/g,"#"):f.quote);let same=known.get(key);
   if(same){same.count=(same.count||1)+1;same.sure=Math.max(Number(same.sure),f.sure)}
   else{
    if(findings.length>=100)return;
    same={id:"f"+hash(key),...f,href:el?.id?url+"#"+encodeURIComponent(el.id):url};findings.push(same);known.set(key,same);
   }
   if(el&&items.length<150)items.push({id:same.id,el,phrase:f.phrase,name:f.title,color:f.color,why:f.reason,advice:f.advice});
  };
  const layout=(el:HTMLElement,code:string,quote:string)=>{const t=LAYOUT_TRICKS.find(x=>x.code===code)!;add(el,{code,title:t.name,quote,reason:t.why,advice:t.advice,color:t.color,level:"structure"})};
  for(const {el,text} of blocks){
   readable++;if(text.length>4000)continue;
   const hits=detect(text,mode).filter(h=>h.code!=="K9"||!/^от\s/i.test(h.phrase)||splits(el,h.phrase));
   // Короткую надпись отмечаем целиком: «17 человек смотрят этот товар», а не первые три слова.
   // «От 24 ₽ в мес» рядом с полной ценой: это рассрочка, а не подписка.
   if(mode==="purchase")for(const h of hits)if(h.code==="V1-recurring"&&/(?:^|\s)от\s*$/i.test(text.slice(0,h.at))&&splits(el,h.phrase)){const c=purchase.find(x=>x[0]==="V1-credit")!;[h.code,h.title,h.reason]=c}
   const whole=hits.length===1&&text.length<=60,kinds=new Set(hits.map(h=>h.code)).size;
   const sure=(h:(typeof hits)[number])=>mode==="signals"?sureOfWords({code:h.code,phrase:h.phrase,text,others:kinds-1,checked:h.code==="K9"&&splits(el,h.phrase)}):sureOfCondition(h.code);
   for(const h of hits)add(el,{code:h.code,title:h.title,quote:sentence(text,h.at,h.phrase.length),phrase:whole?text:h.phrase,reason:h.reason,advice:h.advice,color:h.color,level:"rule",sure:sure(h)});
   // Условие часто разбито на два соседних абзаца: «Первые 7 дней бесплатно» и «Затем 499 ₽ в месяц».
   if(mode==="purchase"&&!hits.some(h=>h.code==="V1-trial-convert")&&/пробн|бесплатн|free trial|days? free/i.test(text)&&el.nextElementSibling instanceof HTMLElement){
    const next=safeText(el.nextElementSibling),both=text+" "+next;
    if(next&&both.length<=380)for(const h of detect(both,mode))if(h.code==="V1-trial-convert")add(el,{code:h.code,title:h.title,quote:both,reason:h.reason,color:h.color,level:"rule",sure:sureOfCondition(h.code,true)});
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
  if(mode==="privacy")for(const {el,url:link,title,shown} of policyLinks()){
   readable++;
   // «Вы соглашаетесь с политикой»: ссылка внутри фразы, которая уже в списке. Второй раз её не показываем.
   const near=items.find(i=>i.el!==el&&i.el.contains(el)),same=near&&findings.find(f=>f.id===near.id);
   if(same){same.link??=link;continue}
   add(shown?el:null,{code:"V2-policy",title:"Где об этом написано",quote:title,reason:"Загляните сюда, прежде чем оставить телефон или почту.",color:PLAIN,level:"structure",link});
  }
  if(mode==="signals"){
   for(const el of Array.from(document.querySelectorAll<HTMLElement>("button,[role=button]")).slice(0,LIMIT)){
    const text=safeText(el);if(!/^(?:нет[, ]*спасибо|отказаться|отклонить|reject all|decline|no thanks)$/i.test(text))continue;
    const group=el.parentElement;if(!group||group.children.length>8)continue;
    const accept=Array.from(group.querySelectorAll<HTMLElement>("button,[role=button]")).find(x=>/принять|согласен|разрешить|accept|agree/i.test(safeText(x)));
    if(accept){const a=accept.getBoundingClientRect(),b=el.getBoundingClientRect();if(a.width*a.height>b.width*b.height*1.6)layout(el,"D2-asymmetry",text)}
   }
  }
  if(findings.length>=100)warnings.push("Нашлось слишком много, показаны первые сто.");
  // Одинаковые находки в списке одной строкой, поэтому и на странице уровень у них один.
  for(const i of items){const f=findings.find(x=>x.id===i.id);if(f)i.sure=sureText(Number(f.sure))}
  return {findings,items,warnings,optionsRead,readable};
 }
 /** all: заодно посчитать, сколько нашлось в остальных режимах. Для окна расширения это нужно, для проверки без нажатий нет. */
 function scan(mode:Mode,highlight:boolean,{cast=false,all=false}:{cast?:boolean;all?:boolean}={}):ScanPage{
  const checkedAt=new Date().toISOString(),url=location.origin+location.pathname;
  const stop=(reason:string,paused=false):ScanPage=>{flag([],false);return last={url,findings:[],mode,skipped:reason,...(paused?{paused}:{}),status:"unavailable",checkedAt,completedAt:new Date().toISOString()}};
  if(skipped)return stop("Вы просили не проверять этот сайт.",true);
  if(!document.body)return stop("На странице нет текста, который можно проверить.");
  if(restricted(location.href)||fieldOpen(PRIVATE_FORM))return stop("Здесь вводят пароль или пишут личное, поэтому Крючок эту страницу не читает.");
  if(mode!=="purchase"&&fieldOpen(PAYMENT_FIELD))return stop("Здесь вводят номер карты, поэтому уловки Крючок не ищет. Условия оплаты проверить можно.");
  const blocks=textBlocks(LIMIT),{findings,items,warnings,optionsRead,readable}=read(mode,blocks,url);
  if(blocks.length>=LIMIT)warnings.push("Страница очень длинная, Крючок прочитал только её начало.");
  if(!readable)return stop("На странице нет текста, который можно проверить.");
  const counts:ScanPage["counts"]={[mode]:findings.length};if(all)for(const m of MODES)if(m!==mode)counts[m]=read(m,blocks,url).findings.length;
  if(mode==="signals")remember(url,findings,items);
  shownItems=highlight?items:[];flag(shownItems,cast);
  return last={url,findings,mode,counts,optionsRead,warnings,status:warnings.length?"partial":"complete",checkedAt,completedAt:new Date().toISOString()};
 }

 /** Что уже выяснилось о таймерах и сроках на этой странице. */
 let place="",notes:Record<string,string>={},asked=new Set<string>();
 function remember(url:string,findings:Finding[],items:MarkItem[]){
  if(url!==place){place=url;notes={};asked=new Set()}
  const vows=findings.map(f=>{const item=items.find(i=>i.id===f.id),vow=item&&promiseOf(f.code,f.phrase||f.quote,item.el.textContent||"");return vow&&{f,item,vow}}).filter(x=>x!==null&&x!==undefined&&Boolean(x)) as {f:Finding;item:MarkItem;vow:Vow}[];
  const tell=()=>{let news=false;for(const {f,vow} of vows)if(notes[vow.key]&&f.note!==notes[vow.key]){f.note=notes[vow.key];f.sure=PROVEN;for(const i of items)if(i.id===f.id){i.note=f.note;i.sure=sureText(PROVEN)}news=true}return news};
  tell();
  const fresh=vows.filter(v=>!asked.has(v.vow.key));if(!fresh.length)return;for(const v of fresh)asked.add(v.vow.key);
  const ask=async(list:Vow[])=>{
   if(!list.length)return;const found=await recall(url,list);if(url!==place)return;Object.assign(notes,found);
   if(tell()&&shownItems===items){flag(items,false);report()}
  };
  void ask(fresh.filter(v=>v.vow.kind!=="clock").map(v=>v.vow)).catch(()=>{});
  // Настоящий таймер за три секунды теряет три секунды. Надпись «23:59:59», которая стоит на месте, таймером не считаем.
  const clocks=fresh.filter(v=>v.vow.kind==="clock").map(v=>({...v,at:Date.now(),was:secondsLeft(v.item.el.textContent||"")}));
  if(clocks.length)window.setTimeout(()=>{
   const now=Date.now();
   void ask(clocks.flatMap(({item,vow,at,was})=>{const left=secondsLeft(item.el.textContent||"");return left!==null&&was!==null&&Math.abs(was-left-(now-at)/1000)<1.6?[{...vow,end:now+left*1000}]:[]})).catch(()=>{});
  },3200);
 }
 /** Сказать расширению, сколько нашлось. Его могли обновить или удалить, а страница осталась: тогда говорить не с кем. */
 function report(){
  try{void extensionApi.runtime.sendMessage({type:"PAGE_UPDATE",count:last.counts?.signals||0,status:last.status}).catch(()=>{})}catch{stopAuto();flag([],false)}
 }

 /** Настройки поменяли в окне расширения: страница узнаёт об этом сама, даже если окно уже закрылось. */
 function follow(settings:Settings){
  const before=skipped;skipped=settings.skip.includes(site);
  if(settings.auto&&!skipped){if(!observer||shown!==settings.highlight||before){startAuto(settings.highlight);check()}}
  else if(observer||skipped&&!before){stopAuto();flag([],false);last={...last,findings:[],status:"unavailable"};if(skipped)report()}
 }
 const settingsOf=(value:unknown)=>({...defaults,...value as Partial<Settings>|undefined});
 void extensionApi.storage?.local.get("settings").then(r=>follow(settingsOf(r.settings))).catch(()=>{});
 extensionApi.storage?.onChanged?.addListener((changes,area)=>{if(area==="local"&&changes.settings)follow(settingsOf(changes.settings.newValue))});
 // «Назад» возвращает страницу из памяти браузера, а число на значке он уже стёр.
 addEventListener("pageshow",e=>{if(e.persisted)check()});

 extensionApi.runtime.onMessage.addListener((message,_sender,send)=>{
  if(message?.type==="SCAN_PAGE"){
   try{
    const mode:Mode=MODES.includes(message.mode)?message.mode:"signals",again=marked.size>0&&last.mode===mode;stopAuto();heat.hide();
    // Пропускать ли сайт, решает расширение: раз оно просит проверить, значит, можно.
    skipped=false;
    const result=scan(mode,Boolean(message.highlight),{cast:!again&&!message.auto,all:true});
    if(message.auto&&!skipped)startAuto(Boolean(message.highlight));send(result);
   }catch{send({error:"Не получилось прочитать страницу. Обновите её и попробуйте ещё раз."})}
   return;
  }
  if(message?.type==="SHOW_MAP"){heat.show(message.view).then(()=>send({ok:true}),()=>send({error:"Показать карту на странице не вышло. Снимите её ещё раз."}));return true}
  if(message?.type==="JUMP"){void marks.jump(message.id).then(box=>send(box==="lost"?{ok:false,lost:true}:{ok:Boolean(box),box,width:innerWidth}),()=>send({ok:false}));return true}
  if(message?.type==="GET_LAST"){send(last);return}
 });
}
