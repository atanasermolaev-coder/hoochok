import {extensionApi} from "./compat";
import {detect,Finding,ScanPage,restricted} from "./shared";
import {PRIVATE_FORM,PAYMENT_FIELD,visible,safeText,safeHref,policyLinks,paidOptionText,selectionKind} from "./dom";

declare global{interface Window{__kruchokReady?:boolean}}
if(!window.__kruchokReady){
 window.__kruchokReady=true;
 const targets=new Map<string,HTMLElement>();
 // Use a dedicated overlay instead of overwriting author's inline style/title. A CSS class
 // is removed when scan is cleared; only this extension's own marker is changed.
 const marked=new Set<HTMLElement>();const originalTitles=new Map<HTMLElement,string|null>();
 const style=document.createElement("style");style.textContent=".kruchok-highlight-v12 {outline:2px solid #e97836 !important;outline-offset:2px !important;}";document.head?.append(style);
 let last:ScanPage={url:"",findings:[],mode:"signals",status:"unavailable"};
 let observer:MutationObserver|undefined;let timer:number|undefined;
 function stopAuto(){observer?.disconnect();observer=undefined;if(timer!==undefined)clearTimeout(timer);timer=undefined;}
 function startAuto(highlight:boolean){
  stopAuto();
  observer=new MutationObserver((changes)=>{
   const meaningful=changes.some(change=>{
    if(change.type!=="attributes"||change.attributeName!=="class")return true;
    const target=change.target as HTMLElement;
    const normalize=(v:string|null)=>(v||"").split(/\s+/).filter(x=>x&&x!=="kruchok-highlight-v12").sort().join(" ");
    return normalize(change.oldValue)!==normalize(target.getAttribute("class"));
   });
   if(!meaningful||timer!==undefined)return;
   timer=window.setTimeout(()=>{timer=undefined;const result=scan("signals",highlight);
    if(result.skipped)stopAuto();
    void extensionApi.runtime.sendMessage({type:"PAGE_UPDATE",count:result.findings.length,status:result.status}).catch(()=>{});
   },700);
  });
  observer.observe(document.documentElement,{childList:true,characterData:true,attributes:true,attributeOldValue:true,attributeFilter:["class","style","hidden","aria-hidden","aria-label","aria-checked","aria-pressed","checked"],subtree:true});
 }
 function clear(){for(const el of marked){el.classList.remove("kruchok-highlight-v12");const title=originalTitles.get(el);if(el.getAttribute("title")?.startsWith("Крючок: ")){if(title===null||title===undefined)el.removeAttribute("title");else el.setAttribute("title",title);}}marked.clear();originalTitles.clear();targets.clear()}
 function mark(el:HTMLElement,f:Finding){if(!marked.has(el)){originalTitles.set(el,el.getAttribute("title"));marked.add(el)}el.classList.add("kruchok-highlight-v12");el.title="Крючок: "+f.title+". "+f.reason;}
 function scan(mode:string,highlight:boolean):ScanPage{
  const checkedAt=new Date().toISOString();clear();const url=location.origin+location.pathname;
  const fail=(reason:string):ScanPage=>({url,findings:[],mode,skipped:reason,status:"unavailable",checkedAt,completedAt:new Date().toISOString()});
  if(restricted(location.href)||document.querySelector(PRIVATE_FORM)||(mode!=="purchase"&&document.querySelector(PAYMENT_FIELD))){
   last=fail("Страница может содержать частные или платёжные данные; анализ отключён.");return last;
  }
  const warnings:string[]=[];const findings:Finding[]=[];const seen=new Set<string>();
  let eligible=0;let optionsRead:boolean|null=mode==="purchase"?true:null;
  const add=(el:HTMLElement,code:string,title:string,quote:string,reason:string,level:"rule"|"structure"="rule",selected?:boolean|null)=>{
   const key=code+":"+quote;if(seen.has(key)||findings.length>=100)return;seen.add(key);
   const anchor=el.id?url+"#"+encodeURIComponent(el.id):url;
   const id="f"+(findings.length+1);const f:Finding={id,code,title,quote:quote.slice(0,320),reason,level,href:anchor,selected,confidence:level==="rule"?"Сигнал по правилу, не вероятность":"Структурный сигнал, требует проверки"};
   findings.push(f);targets.set(id,el);if(highlight)mark(el,f);
  };
  const all=Array.from(document.querySelectorAll<HTMLElement>("h1,h2,h3,h4,h5,h6,p,button,a,label,li,span,summary,strong,small,div,[aria-label]"));
  const nodes=all.slice(0,5000);
  if(all.length>nodes.length)warnings.push("Просмотрены не все элементы страницы (лимит 5000).");
  if(mode==="purchase"&&document.querySelector(PAYMENT_FIELD))warnings.push("Обрабатывается только публичный текст условий; поля оплаты и содержащие их элементы пропущены.");
  for(const el of nodes){
   if(el.tagName==="DIV"&&el.children.length&&!el.hasAttribute("role")&&!el.hasAttribute("aria-label"))continue;
   if(el.children.length>0&&Array.from(el.children).some(c=>c.textContent?.trim()===el.textContent?.trim()))continue;
   const text=safeText(el);if(text.length<3||text.length>500)continue;
   eligible++;
   for(const f of detect(text,mode))add(el,f.code,f.title,text,f.reason);
   if(mode==="purchase"&&/пробн|бесплатн|free trial|days? free/i.test(text)){
    const next=el.nextElementSibling;
    if(next instanceof HTMLElement){
     const neighbor=safeText(next);
     if(neighbor&&text.length+neighbor.length<=380)for(const f of detect(text+" "+neighbor,mode)){
       if(f.code==="V1-trial-convert")add(el,f.code,f.title,text+" "+neighbor,f.reason);
     }
    }
   }
  }
  if(mode==="purchase"){
   const candidates=Array.from(document.querySelectorAll<HTMLElement>("input[type=checkbox],input[type=radio],[role=checkbox],[role=radio],[role=switch],[aria-pressed],[role=option][aria-selected]"));
   if(candidates.length>100)optionsRead=false;
   for(const el of candidates.slice(0,100)){
    const label=el instanceof HTMLInputElement?el.labels?.[0]||el.closest<HTMLLabelElement>("label"):el;
    if(!visible(label||el))continue;
    const text=paidOptionText(el);
    if(!text)continue;
    eligible++;
    const state=selectionKind(el);
    if(state==="unknown"){optionsRead=false;add(label||el,"V1-option-unknown","Состояние платной опции неизвестно",text,"Интерфейс не позволяет надёжно определить состояние переключателя.","structure",null);}
    else if(state==="default")add(label||el,"V1-preselected","Платная опция отмечена по умолчанию в разметке",text,"Исходное значение элемента отмечено; проверьте, нужна ли услуга.","structure",true);
    else if(state==="current")add(label||el,"V1-selected","Платная опция сейчас выбрана",text,"Нельзя определить, выбрали ли её вы или сайт; проверьте итоговую стоимость.","structure",true);
   }
   if(!optionsRead)warnings.push("Проверка заранее выбранных опций может быть неполной; остальные условия показаны.");
  }
  if(mode==="signals"){
   for(const el of nodes.filter(x=>x instanceof HTMLButtonElement||x.getAttribute("role")==="button")){
    const txt=safeText(el);if(!/^(?:нет[, ]*спасибо|отказаться|отклонить|reject all|decline|no thanks)$/i.test(txt))continue;
    const group=el.parentElement;if(!group||group.children.length>8)continue;
    const accept=Array.from(group.querySelectorAll<HTMLElement>("button,[role=button]")).find(x=>/принять|согласен|разрешить|accept|agree/i.test(safeText(x)));
    if(accept){const a=accept.getBoundingClientRect(),b=el.getBoundingClientRect();if(a.width*a.height>b.width*b.height*1.6)add(el,"D2-asymmetry","Менее заметный отказ",txt,"Кнопка отказа существенно меньше кнопки согласия; это сигнал, не доказательство.","structure");}
   }
  }
  const links=mode==="privacy"?policyLinks():[];
  if(!eligible&&!links.length){last=fail("На странице нет доступного текста для выбранной проверки. Результат не сформирован.");return last;}
  if(mode==="privacy"&&links.length)warnings.push("Найдены ссылки на политику. Откройте нужный документ и запустите проверку на нём; ссылка не означает, что весь документ уже изучен.");
  if(findings.length>=100)warnings.push("Достигнут лимит предупреждений; результат может быть неполным.");
  last={url,findings,mode,optionsRead,policyLinks:links,warnings,status:warnings.length?"partial":"complete",checkedAt,completedAt:new Date().toISOString()};return last;
 }
 extensionApi.runtime.onMessage.addListener((message,_sender,send)=>{
  if(message?.type==="SCAN_PAGE"){try{stopAuto();const r=scan(message.mode||"signals",Boolean(message.highlight));if(message.auto&&r.mode==="signals"&&!r.skipped)startAuto(Boolean(message.highlight));send(r)}catch{send({error:"Не удалось проанализировать страницу."})}return}
  if(message?.type==="STOP_AUTO"||message?.type==="CLEAR"){stopAuto();clear();last={...last,findings:[],status:"unavailable"};send({ok:true});return}
  if(message?.type==="JUMP"){const el=targets.get(message.id);if(el){el.scrollIntoView({block:"center",behavior:"smooth"});el.focus({preventScroll:true});}send({ok:!!el});return}
  if(message?.type==="GET_LAST"){send(last);return}
 });
}
