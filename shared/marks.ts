/*
 * Отметки на странице: подчёркнутая фраза, ярлык с названием уловки и карточка с объяснением.
 * Один и тот же код работает в расширении на чужих сайтах и в примере на нашей главной.
 *
 * Чужую вёрстку не меняем: всё лежит в отдельном слое с теневым деревом. Стили задаём свойствами
 * элементов, а не таблицей: политика безопасности чужого сайта может запретить вставленный <style>.
 */
export type MarkItem={id:string;el:HTMLElement;/** Точные слова. Без них отмечаем весь элемент. */phrase?:string;name:string;color:string;why:string;advice?:string;/** Что заметили именно здесь: таймер начался заново, то же самое было вчера. */note?:string;/** Насколько Крючок уверен: готовая фраза. */sure?:string};
type Box={left:number;top:number;right:number;bottom:number};
type View={item:MarkItem;key:string;range:Range|null;clips:HTMLElement[];wrap:HTMLElement;lines:HTMLElement[];tag:HTMLButtonElement;boxes:Box[];at:string;/** Выбранное место ярлычка, -1 пока не выбрано. */spot:number};
const INK="#141416",FONT='600 12px/16px system-ui,"Segoe UI",Roboto,"Noto Sans",Arial,sans-serif';
const HOOK="M17 8v13a6.5 6.5 0 0 1-13 0v-4l4.5 4";
const calm=()=>matchMedia("(prefers-reduced-motion:reduce)").matches;
const tick=()=>new Promise<void>(done=>{const t=setTimeout(done,60);requestAnimationFrame(()=>{clearTimeout(t);done()})});
const css=(el:HTMLElement|SVGElement,style:Record<string,string|number>)=>{for(const [k,v] of Object.entries(style))el.style.setProperty(k,String(v))};
function make<K extends keyof HTMLElementTagNameMap>(tag:K,style:Record<string,string|number>,text?:string){
 const el=document.createElement(tag);css(el,style);if(text!==undefined)el.textContent=text;return el;
}
function hookIcon(color:string,size:number){
 const NS="http://www.w3.org/2000/svg",svg=document.createElementNS(NS,"svg");svg.setAttribute("viewBox","0 0 26 32");svg.setAttribute("fill","none");svg.setAttribute("aria-hidden","true");
 css(svg,{width:size*.81+"px",height:size+"px",display:"block",flex:"none",overflow:"visible"});
 const path=document.createElementNS(NS,"path"),ring=document.createElementNS(NS,"circle");
 path.setAttribute("d",HOOK);path.setAttribute("stroke-linecap","round");path.setAttribute("stroke-linejoin","round");path.setAttribute("stroke-width","4");
 ring.setAttribute("cx","17");ring.setAttribute("cy","5");ring.setAttribute("r","3");ring.setAttribute("stroke-width","3");
 for(const x of [path,ring]){x.setAttribute("stroke",color);svg.append(x)}
 return svg;
}

/** Найти слова в элементе. Пробелы и регистр меняют переносы и text-transform, цифры меняет таймер: их не сравниваем. */
export function findRange(el:HTMLElement,phrase:string):Range|null{
 const nodes:Text[]=[],offsets:number[]=[];let line="";
 const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
 for(let n=walk.nextNode() as Text|null;n;n=walk.nextNode() as Text|null)for(let i=0;i<n.data.length;i++){
  const c=n.data[i];if(/\s/.test(c))continue;line+=/\d/.test(c)?"0":c.toLowerCase()[0];nodes.push(n);offsets.push(i);
 }
 const want=phrase.replace(/\s+/g,"").replace(/\d/g,"0").toLowerCase(),at=want?line.indexOf(want):-1;if(at<0)return null;
 const end=at+want.length-1,range=document.createRange();range.setStart(nodes[at],offsets[at]);range.setEnd(nodes[end],offsets[end]+1);return range;
}
/** Прокручиваемые и обрезающие родители: за их краем фразы не видно, значит, и отметке там не место. */
function clippers(el:HTMLElement){
 const list:HTMLElement[]=[];
 for(let p=el.parentElement;p&&p!==document.body&&p!==document.documentElement;p=p.parentElement){
  const s=getComputedStyle(p);if(s.overflowX!=="visible"||s.overflowY!=="visible")list.push(p);
 }
 return list;
}
const cut=(a:Box,b:Box):Box=>({left:Math.max(a.left,b.left),top:Math.max(a.top,b.top),right:Math.min(a.right,b.right),bottom:Math.min(a.bottom,b.bottom)});
/** Фразу закрыла плашка cookie или прилипшая шапка: отметка поверх них только запутает. */
function covered(el:HTMLElement,b:Box,host:HTMLElement){
 const x=(b.left+b.right)/2,y=(b.top+b.bottom)/2;if(x<0||y<0||x>innerWidth||y>innerHeight)return false;
 const top=document.elementsFromPoint(x,y).find(e=>e!==host);if(!top||top===host||top.contains(el)||el.contains(top))return false;
 for(let p:Element|null=top;p&&!p.contains(el);p=p.parentElement)if(/fixed|sticky/.test(getComputedStyle(p).position))return true;
 return false;
}
/** Буква под точкой экрана. */
function caret(x:number,y:number){
 const d=document as Document&{caretPositionFromPoint?:(x:number,y:number)=>{offsetNode:Node;offset:number}|null;caretRangeFromPoint?:(x:number,y:number)=>Range|null};
 if(d.caretPositionFromPoint){const p=d.caretPositionFromPoint(x,y);return p&&{node:p.offsetNode,at:p.offset}}
 const r=d.caretRangeFromPoint?.(x,y);return r?{node:r.startContainer,at:r.startOffset}:null;
}
/** Занята ли точка чужими буквами, картинкой или кнопкой: ярлычок лучше поставить на пустое место. */
function busy(x:number,y:number,own:HTMLElement,host:HTMLElement){
 const top=document.elementsFromPoint(x,y).find(e=>e!==host);if(!top||top===host)return false;
 if(!top.contains(own)&&top.closest('img,svg,video,canvas,button,input,select,textarea,[role="button"]'))return true;
 const c=caret(x,y);if(!(c?.node instanceof Text))return false;
 const r=document.createRange();r.setStart(c.node,Math.max(0,c.at-1));r.setEnd(c.node,Math.min(c.node.length,c.at+1));
 return Array.from(r.getClientRects()).some(b=>x>b.left-4&&x<b.right+4&&y>b.top-3&&y<b.bottom+3);
}
const empty=(b:Box)=>b.right-b.left<4||b.bottom-b.top<4;
const meet=(a:Box,b:Box)=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom;
/** Куски одной строки сливаем в один прямоугольник. */
function rows(rects:Iterable<Box>){
 const out:Box[]=[];
 for(const r of rects){
  if(empty(r))continue;const same=out.find(o=>Math.abs((o.top+o.bottom)-(r.top+r.bottom))<(r.bottom-r.top));
  if(same){same.left=Math.min(same.left,r.left);same.right=Math.max(same.right,r.right);same.top=Math.min(same.top,r.top);same.bottom=Math.max(same.bottom,r.bottom)}
  else out.push({left:r.left,top:r.top,right:r.right,bottom:r.bottom});
 }
 return out;
}

export class Marks{
 readonly host:HTMLElement;
 private readonly root:ShadowRoot;private readonly card:HTMLElement;
 private views:View[]=[];private ids=new WeakMap<HTMLElement,number>();private count=0;
 private frame=0;private opened:View|null=null;private pinned=false;private closing=0;
 private readonly watch=()=>{if(!this.frame)this.frame=requestAnimationFrame(()=>{this.frame=0;this.place()})};
 private readonly resize=()=>{for(const v of this.views)v.spot=-1;this.watch()};
 private readonly whole:boolean;private readonly sizes=new ResizeObserver(this.resize);
 private readonly away=(e:Event)=>{if(this.pinned&&!e.composedPath().includes(this.host))this.close()};
 private readonly key=(e:KeyboardEvent)=>{if(e.key==="Escape"&&this.opened)this.close()};
 /** parent: весь документ или окно с примером; onOpen сообщает, какая карточка открыта. */
 constructor(private readonly parent:HTMLElement,private readonly onOpen?:(id:string|null)=>void){
  this.whole=parent===document.documentElement;
  this.host=document.createElement("kruchok-marks");
  this.host.style.cssText="all:initial!important;position:absolute!important;left:0!important;top:0!important;width:100px!important;height:0!important;z-index:2147483646!important;pointer-events:none!important";
  this.root=this.host.attachShadow({mode:"open"});
  this.card=make("div",{position:"absolute",display:"none",width:"264px","box-sizing":"border-box",padding:"14px 16px 15px","border-radius":"14px",background:"#1d1d20",color:"#f3f2ef",font:FONT.replace("600 12px/16px","400 14px/20px"),"box-shadow":"0 10px 34px rgb(0 0 0/.42)","pointer-events":"auto","z-index":3});
  this.card.id="card";this.card.setAttribute("role","tooltip");this.root.append(this.card);
  this.card.onpointerenter=()=>clearTimeout(this.closing);this.card.onpointerleave=()=>this.later();
 }
 /** Масштаб и начало координат слоя: пример на сайте бывает уменьшен целиком. */
 private frameOf(){const r=this.host.getBoundingClientRect();return {x:r.left,y:r.top,k:r.width/100||1}}
 show(items:MarkItem[],{cast=false}:{cast?:boolean}={}){
  if(!this.host.isConnected){
   this.parent.append(this.host);
   // В примере на сайте отметки едут вместе с окном: следить нужно только за его размером.
   if(this.whole){
    addEventListener("scroll",this.watch,{capture:true,passive:true});addEventListener("resize",this.resize);
    // Картинки и шрифты догружаются и сдвигают текст: отметки едут следом.
    addEventListener("load",this.watch,true);if(document.body)this.sizes.observe(document.body);
   }else this.sizes.observe(this.parent);
   addEventListener("pointerdown",this.away,true);addEventListener("keydown",this.key,true);
  }
  const old=new Map(this.views.map(v=>[v.key,v])),next:View[]=[],fresh:View[]=[];
  for(const item of items){
   let id=this.ids.get(item.el);if(!id)this.ids.set(item.el,id=++this.count);
   // Идущий таймер меняет только цифры: это та же самая отметка.
   const key=[id,item.name,(item.phrase||"").replace(/\d/g,"")].join("|");if(next.some(v=>v.key===key))continue;
   const view=old.get(key);old.delete(key);
   if(view){view.item=item;view.range=null;next.push(view)}else{const made=this.build(item,key);next.push(made);fresh.push(made)}
  }
  for(const gone of old.values()){if(this.opened===gone)this.close();gone.wrap.remove()}
  this.views=next;this.place();if(cast&&!calm())this.cast(fresh);
 }
 clear(){
  cancelAnimationFrame(this.frame);this.frame=0;this.close();for(const v of this.views)v.wrap.remove();this.views=[];this.host.remove();
  this.sizes.disconnect();removeEventListener("load",this.watch,true);removeEventListener("scroll",this.watch,true);removeEventListener("resize",this.resize);removeEventListener("pointerdown",this.away,true);removeEventListener("keydown",this.key,true);
 }
 /** Показать отметку и её карточку. */
 open(id:string,{scroll=true}:{scroll?:boolean}={}){
  const view=this.views.find(v=>v.item.id===id);if(!view)return false;
  if(scroll)this.near(view).scrollIntoView({block:"center",behavior:calm()?"auto":"smooth"});
  this.pinned=scroll;this.reveal(view);return true;
 }
 /** Ближайший к словам элемент: сам блок бывает выше экрана, и его середина уедет далеко от них. */
 private near(view:View):HTMLElement{const n=view.range?.startContainer;return (n instanceof Element?n:n?.parentElement) as HTMLElement||view.item.el}
 /**
  * Перейти к фразе и дождаться, пока страница остановится. Магазины догружают блоки прямо во время прокрутки,
  * и нужное место уезжает: тогда доводим ещё раз. Возвращает, где фраза оказалась на экране.
  */
 async jump(id:string):Promise<Box|"lost"|null>{
  const from=scrollY;if(!this.open(id))return null;
  let there=false;
  const view=()=>this.views.find(v=>v.item.id===id),where=()=>{const v=view();return v?.item.el.isConnected?(v.range&&v.range.getClientRects().length?v.range:v.item.el).getBoundingClientRect():null};
  for(let turn=0;turn<4;turn++){
   for(let i=0,same=0,was=NaN;i<90&&same<7;i++){await tick();const top=where()?.top??NaN;same=top===was?same+1:0;was=top}
   const r=where();if(!r||r.width+r.height===0)return null;
   const seen=(b:DOMRect|null)=>Boolean(b&&(b.top>=60&&b.bottom<=innerHeight-24||b.height>innerHeight-90));
   if(seen(r)){
    // У низа бесконечной ленты место видно лишь миг: ждём, не догрузится ли она.
    if(!this.whole||document.documentElement.scrollHeight-scrollY-innerHeight>1600){there=true;break}
    await new Promise(done=>setTimeout(done,1200));if(seen(where())){there=true;break}
   }
   const v=view()!;v.wrap.isConnected&&this.near(v).scrollIntoView({block:"center",behavior:"instant"});
  }
  if(!there){this.close();scrollTo({top:from,behavior:"instant"});return "lost"}
  this.place();const v=view(),r=where();if(!v||!r)return null;if(this.opened!==v){this.pinned=true;this.reveal(v)}this.flash(v);
  return {left:r.left,top:r.top,right:r.right,bottom:r.bottom};
 }
 /** Два мягких вспыхивания: глаз сразу находит место. */
 private flash(v:View){if(!calm())for(const line of v.lines)line.animate([{boxShadow:`0 0 0 0 ${v.item.color}`},{boxShadow:`0 0 0 9px ${v.item.color}00`}],{duration:620,iterations:2,easing:"ease-out"})}
 private build(item:MarkItem,key:string):View{
  const wrap=make("div",{position:"absolute",left:0,top:0});
  const tag=make("button",{position:"absolute",display:"flex","align-items":"center",gap:"4px",height:"20px",margin:0,padding:"0 9px 1px 7px",border:0,"border-radius":"99px",background:item.color,color:INK,font:FONT,"white-space":"nowrap",cursor:"pointer","pointer-events":"auto","box-shadow":"0 0 0 1px rgb(20 20 22/.55)","z-index":2});
  tag.type="button";tag.append(hookIcon(INK,12),document.createTextNode(item.name));tag.setAttribute("aria-expanded","false");tag.setAttribute("aria-label",`Крючок: ${item.name}. ${item.why}`);
  wrap.append(tag);this.root.append(wrap);
  const view:View={item,key,range:null,clips:clippers(item.el),wrap,lines:[],tag,boxes:[],at:"",spot:-1};
  tag.onpointerenter=e=>{if(e.pointerType==="mouse"&&!this.pinned)this.reveal(view)};tag.onpointerleave=()=>this.later();
  tag.onfocus=()=>{if(tag.matches(":focus-visible"))this.reveal(view)};tag.onblur=()=>this.later();
  tag.onclick=()=>{if(this.opened===view&&this.pinned)this.close();else{this.pinned=true;this.reveal(view)}};
  return view;
 }
 /** Где сейчас фраза, в координатах слоя. */
 private measure(view:View,o:{x:number;y:number;k:number}):Box[]{
  const {el,phrase}=view.item;if(!el.isConnected)return [];
  // Таймер переписывает цифры, и отрезок текста съёживается: ищем его заново.
  if(phrase&&(!view.range||view.range.toString().replace(/\s+/g,"").length!==phrase.replace(/\s+/g,"").length))view.range=findRange(el,phrase);
  let found=rows(view.range?Array.from(view.range.getClientRects()):[el.getBoundingClientRect()]);
  for(const c of view.clips){const r=c.getBoundingClientRect();found=found.map(b=>cut(b,r)).filter(b=>!empty(b))}
  if(this.whole&&found[0]&&covered(el,found[0],this.host))return [];
  return found.map(b=>({left:(b.left-o.x)/o.k,top:(b.top-o.y)/o.k,right:(b.right-o.x)/o.k,bottom:(b.bottom-o.y)/o.k}));
 }
 private place(){
  if(!this.views.length)return;
  const o=this.frameOf(),wide=(this.whole?this.parent.clientWidth:this.parent.offsetWidth)-6,sizes=this.views.map(v=>v.tag.offsetWidth);
  this.views.forEach(v=>{v.boxes=this.measure(v,o)});
  const taken:Box[]=this.views.flatMap(v=>v.boxes);
  this.views.forEach((v,i)=>{
   const first=v.boxes[0],last=v.boxes[v.boxes.length-1];v.wrap.style.display=first?"":"none";if(!first)return;
   const w=sizes[i],h=20,fit=(x:number)=>Math.max(4,Math.min(x,wide-w)),x=last.right+8;
   const spots=[[x,(last.top+last.bottom)/2-h/2],[fit(first.left),first.top-h-1],[fit(last.left),last.bottom+5],[fit(first.right-w),first.top-h-1]];
   const boxOf=([x,y]:number[]):Box=>({left:x-2,top:y-1,right:x+w+2,bottom:y+h+1}),clash=(b:Box)=>taken.reduce((n,t)=>n+(meet(b,t)?1:0),0);
   let pick=v.spot;
   if(pick<0||clash(boxOf(spots[pick]))){
    // Сначала справа от фразы, потом сверху, снизу. Берём то место, где ярлычок закроет меньше всего.
    const seen=first.top*o.k+o.y>=0&&last.bottom*o.k+o.y<=innerHeight,text=v.item.el.textContent?.replace(/\s+/g,"").toLowerCase()||"",ends=!v.item.phrase||text.endsWith(v.item.phrase.replace(/\s+/g,"").toLowerCase());
    const covers=([x,y]:number[],i:number)=>seen?[.05,.5,.95].filter(t=>busy(o.x+(x+w*t)*o.k,o.y+(y+h/2)*o.k,v.item.el,this.host)).length:i?1:ends?0:3;
    const cost=spots.map((s,i)=>{const over=covers(s,i);return clash(boxOf(s))*3+over+(s[1]<0||s[0]+w>wide?20:0)+[over?.5:0,.2,.3,.4][i]});
    // Вне экрана пустоту не проверить: выберем окончательно, когда фраза покажется.
    pick=cost.indexOf(Math.min(...cost));v.spot=seen?pick:-1;
   }
   const best=spots[pick];taken.push(boxOf(best));
   const at=JSON.stringify([v.boxes,best]);if(at===v.at)return;v.at=at;
   while(v.lines.length>v.boxes.length)v.lines.pop()!.remove();
   while(v.lines.length<v.boxes.length){const line=make("div",{position:"absolute","border-radius":"3px","box-sizing":"border-box","pointer-events":"none"});v.wrap.prepend(line);v.lines.push(line)}
   v.boxes.forEach((b,j)=>css(v.lines[j],v.item.phrase
    ?{left:b.left-2+"px",top:b.top-1+"px",width:b.right-b.left+4+"px",height:b.bottom-b.top+4+"px",background:v.item.color+"3d","border-bottom":`3px solid ${v.item.color}`,"box-shadow":"0 1px 0 rgb(20 20 22/.6)"}
    :{left:b.left-4+"px",top:b.top-3+"px",width:b.right-b.left+8+"px",height:b.bottom-b.top+6+"px",border:`3px solid ${v.item.color}`,"border-radius":"7px","box-shadow":"0 0 0 1px rgb(20 20 22/.55),inset 0 0 0 1px rgb(20 20 22/.35)"}));
   css(v.tag,{left:best[0]+"px",top:best[1]+"px"});
  });
  if(this.opened)this.put(this.opened,o,wide);
 }
 private put(view:View,o=this.frameOf(),wide=(this.whole?this.parent.clientWidth:this.parent.offsetWidth)-6){
  const tag=view.tag,x=tag.offsetLeft,y=tag.offsetTop,w=this.card.offsetWidth,h=this.card.offsetHeight;
  const inside=this.whole,floor=inside?(innerHeight-o.y)/o.k:this.parent.offsetHeight,ceil=inside?-o.y/o.k:0,left=Math.max(6,Math.min(x,wide-w));
  // Карточка не должна закрывать саму фразу. Длинный абзац обойти нельзя, тогда смотрим только на название.
  const near=view.boxes.filter(b=>b.right>left&&b.left<left+w),high=Math.min(y,...near.map(b=>b.top)),low=Math.max(y+21,...near.map(b=>b.bottom)),[from,to]=low-high>130?[y,y+21]:[high,low];
  css(this.card,{left:left+"px",top:(to+6+h<=floor||from-8-h<ceil?to+6:from-8-h)+"px"});
 }
 private reveal(view:View){
  clearTimeout(this.closing);if(this.opened===view)return;
  this.opened?.tag.setAttribute("aria-expanded","false");this.opened=view;view.tag.setAttribute("aria-expanded","true");
  const {name,why,advice,color,sure}=view.item,title=make("strong",{display:"flex","align-items":"center",gap:"7px",font:FONT.replace("600 12px/16px","600 16px/22px"),margin:"0 0 5px"});
  title.append(hookIcon(color,17),document.createTextNode(name));
  const note=view.item.note;
  this.card.replaceChildren(title,...(note?[make("span",{display:"block",margin:"0 0 8px","font-weight":600},note)]:[]),make("span",{display:"block"},why),...(advice?[make("span",{display:"block",margin:"8px 0 0",color:"#a5a5ac"},advice)]:[]),...(sure?[make("span",{display:"block",margin:"8px 0 0",font:FONT.replace("600 12px/16px","400 13px/18px"),color:"#a5a5ac"},sure)]:[]));
  this.card.style.display="block";this.put(view);this.onOpen?.(view.item.id);
  if(!calm())this.card.animate([{opacity:0,transform:"translateY(-4px)"},{opacity:1,transform:"none"}],{duration:140,easing:"cubic-bezier(.16,1,.3,1)"});
 }
 private later(){clearTimeout(this.closing);if(!this.pinned)this.closing=window.setTimeout(()=>this.close(),160)}
 private close(){clearTimeout(this.closing);this.pinned=false;this.card.style.display="none";if(this.opened){this.opened.tag.setAttribute("aria-expanded","false");this.opened=null;this.onOpen?.(null)}}
 /** Заброс: леска падает от верхнего края окна, крючок цепляет фразу и уходит вверх. */
 private cast(fresh:View[]){
  const o=this.frameOf(),inside=this.whole,top=inside?-o.y/o.k:0,bottom=inside?(innerHeight-o.y)/o.k:this.parent.offsetHeight;
  fresh.filter(v=>v.boxes[0]&&v.boxes[0].top<bottom&&v.boxes[0].bottom>top).slice(0,24).forEach((v,i)=>{
   const b=v.boxes[0],delay=Math.min(i*90,900),x=b.left+Math.min(26,(b.right-b.left)/2),tall=Math.max(30,b.bottom-top-2),fall=300+Math.min(260,tall*.4);
   const well=make("div",{position:"absolute",left:x-14+"px",top:top+"px",width:"28px",height:tall+"px",overflow:"hidden","pointer-events":"none"}),rig=make("div",{position:"absolute",inset:0});
   const line=make("div",{position:"absolute",left:"15.5px",top:0,bottom:"24px",width:"2px",background:v.item.color,"box-shadow":"0 0 0 .5px rgb(20 20 22/.6)"}),hook=hookIcon(v.item.color,26);
   css(hook,{position:"absolute",left:"2.5px",bottom:0,filter:"drop-shadow(0 0 .7px #141416) drop-shadow(0 0 .7px #141416)"});rig.append(line,hook);well.append(rig);this.root.append(well);
   const up="translateY(-100%)";
   rig.animate([{transform:up,easing:"cubic-bezier(.4,0,.7,1)"},{transform:"none",offset:.42,easing:"ease-out"},{transform:"translateY(-7px)",offset:.52,easing:"ease-in-out"},{transform:"none",offset:.6,easing:"cubic-bezier(.6,0,.8,.4)"},{transform:up}],{duration:fall/.42,delay,fill:"both"}).onfinish=()=>well.remove();
   for(const l of v.lines)l.animate([{transform:"scaleX(0)",transformOrigin:"0 50%"},{transform:"none",transformOrigin:"0 50%"}],{duration:260,delay:delay+fall,easing:"cubic-bezier(.16,1,.3,1)",fill:"backwards"});
   v.tag.animate([{opacity:0,transform:"scale(.6)"},{opacity:1,transform:"scale(1.06)",offset:.7},{opacity:1,transform:"none"}],{duration:260,delay:delay+fall+90,easing:"ease-out",fill:"backwards"});
  });
 }
}
