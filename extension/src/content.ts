import {detect,Finding,ScanPage,restricted} from "./shared";
declare global{interface Window{__kruchokReady?:boolean}}
if(!window.__kruchokReady){
 window.__kruchokReady=true;
 const targets=new Map<string,HTMLElement>();
 const old=new Map<HTMLElement,{outline:string;offset:string;title:string|null}>();
 let last:ScanPage={url:"",findings:[],mode:"signals"};
 const visible=(el:HTMLElement)=>{const s=getComputedStyle(el),b=el.getBoundingClientRect();return s.visibility!=="hidden"&&s.display!=="none"&&b.width>0&&b.height>0};
 function clear(){for(const [el,p] of old){el.style.outline=p.outline;el.style.outlineOffset=p.offset;if(p.title===null)el.removeAttribute("title");else el.setAttribute("title",p.title)}old.clear();targets.clear()}
 function mark(el:HTMLElement,f:Finding){if(!old.has(el))old.set(el,{outline:el.style.outline,offset:el.style.outlineOffset,title:el.getAttribute("title")});el.style.outline="2px solid #e97836";el.style.outlineOffset="2px";el.title="Крючок: "+f.title+". "+f.reason;}
 function scan(mode:string,highlight:boolean):ScanPage{
  clear();const url=location.origin+location.pathname;
  if(restricted(location.href)||document.querySelector('input[type="password"], [contenteditable="true"], input[autocomplete*="cc-number"]')){
   last={url,findings:[],mode,skipped:"Страница может содержать частные или платёжные данные; анализ отключён."};return last;
  }
  const findings:Finding[]=[];const seen=new Set<string>();
  const add=(el:HTMLElement,code:string,title:string,quote:string,reason:string,level:"rule"|"structure"="rule")=>{
   const key=code+":"+quote;if(seen.has(key)||findings.length>=100)return;seen.add(key);
   const id="f"+(findings.length+1);const f={id,code,title,quote:quote.slice(0,320),reason,level,href:el.id?url+"#"+encodeURIComponent(el.id):url};
   findings.push(f);targets.set(id,el);if(highlight)mark(el,f);
  };
  const nodes=Array.from(document.querySelectorAll<HTMLElement>("h1,h2,h3,h4,p,button,a,label,li,span,div[role='button'],[aria-label]")).slice(0,5000);
  for(const el of nodes){
   if(!visible(el)||el.closest("input,textarea,select,script,style,[contenteditable], [aria-hidden=true]"))continue;
   if(el.children.length>0&&Array.from(el.children).some(c=>c.textContent?.trim()===el.textContent?.trim()))continue;
   const text=(el.innerText||el.getAttribute("aria-label")||"").replace(/\s+/g," ").trim();
   if(text.length<3||text.length>500)continue;
   for(const f of detect(text,mode))add(el,f.code,f.title,text,f.reason);
  }
  if(mode==="purchase"){
   for(const el of Array.from(document.querySelectorAll<HTMLInputElement>("input[type=checkbox]:checked")).slice(0,100)){
    if(!visible(el))continue;const label=el.labels?.[0]||el.closest("label");const text=label?.textContent?.trim()||"";
    if(/дополнительн|страхов|подписк|платн|₽|руб\b|insurance|extra|paid|subscription|\$|fee/i.test(text))add(label||el,"V1-preselected","Заранее выбрана платная опция",text,"Проверьте, нужна ли дополнительная услуга.","structure");
   }
  }
  if(mode==="signals"){
   // Contrast/size asymmetry within a bounded local consent group.
   for(const el of nodes.filter(x=>x instanceof HTMLButtonElement||x.getAttribute("role")==="button")){
    const txt=(el.innerText||"").trim();if(!/^(?:нет[, ]*спасибо|отказаться|отклонить|reject all|decline|no thanks)$/i.test(txt)||!visible(el))continue;
    const group=el.parentElement;if(!group||group.children.length>8)continue;
    const accept=Array.from(group.querySelectorAll<HTMLElement>("button,[role=button]")).find(x=>/принять|согласен|разрешить|accept|agree/i.test(x.innerText)&&visible(x));
    if(accept){const a=accept.getBoundingClientRect(),b=el.getBoundingClientRect();if(a.width*a.height>b.width*b.height*1.6)add(el,"D2-asymmetry","Менее заметный отказ",txt,"Кнопка отказа существенно меньше кнопки согласия; это сигнал, не доказательство.","structure");}
   }
  }
  last={url,findings,mode};return last;
 }
 chrome.runtime.onMessage.addListener((message,_sender,send)=>{
  if(message?.type==="SCAN_PAGE"){try{send(scan(message.mode||"signals",Boolean(message.highlight)))}catch{send({error:"Не удалось проанализировать страницу."})}return}
  if(message?.type==="JUMP"){const el=targets.get(message.id);if(el){el.scrollIntoView({block:"center",behavior:"smooth"});el.focus({preventScroll:true});}send({ok:!!el});return}
  if(message?.type==="CLEAR"){clear();last={...last,findings:[]};send({ok:true});return}
  if(message?.type==="GET_LAST"){send(last);return}
 });
}
