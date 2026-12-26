import type {Block,Scan,Technique} from "../../../shared/contracts";
import type {HeatView} from "../heat";
import {certainty,pct,plural,trickOf} from "../../../shared/tricks";
import {HEAT_SCALE,heatPicture} from "../../../shared/attention";
import {fileDate,reportPicture,saveFile} from "../../../shared/report";
import {$,ask,busy,button,dec,el,press,saver} from "../ui";
import {siteOf} from "../shared";
import * as history from "../history";
import {ApiClient} from "../api-client";
/* Снимок вкладки: карта внимания, пронумерованные рамки на ней и такой же список ниже. */
const colorOf=(b:Block)=>trickOf(b.techniques[0]?.code)?.color||"#e4e4e8",namesOf=(b:Block)=>b.techniques.map(t=>trickOf(t.code)?.name||t.name).join(", ");
type Shot={scan:Scan;image:string;/** Какой кусок страницы снят. */view?:{x:number;y:number;width:number;height:number}};
const load=(src:string)=>new Promise<HTMLImageElement>((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(Error("Картинка не открылась. Снимите страницу ещё раз."));i.src=src});
function marked(text:string,list:Technique[]){
 const out=el("span"),cues=list.flatMap(t=>t.evidence.map(e=>({...e,color:trickOf(t.code)?.color||""}))).sort((a,b)=>a.start-b.start);let at=0;
 for(const c of cues){if(c.start<at||c.end>text.length||c.end<=c.start)continue;const m=el("mark","",text.slice(c.start,c.end));m.style.setProperty("--c",c.color);out.append(text.slice(at,c.start),m);at=c.end}
 out.append(text.slice(at));return out;
}
/** Подпись к карте и ползунок: насколько она видна. */
function tools(map:HTMLCanvasElement,full:HTMLButtonElement|null){
 const bar=el("i","heat-scale"),slide=el("input");bar.style.background=HEAT_SCALE;slide.type="range";slide.min="0";slide.max="100";slide.value="100";slide.setAttribute("aria-label","Насколько видна карта");
 const fill=()=>{map.style.opacity=String(Number(slide.value)/100);slide.style.setProperty("--v",slide.value+"%")};slide.oninput=fill;fill();
 return el("div","shot-tools",el("span","scale",el("span","","Посмотрят позже"),bar,el("span","","сразу")),el("label","range",el("span","","Карта"),slide),full);
}
export class ScanView{
 constructor(private readonly root:HTMLElement,private readonly shot:Shot,private readonly more:{/** Кнопки рядом с заголовком. */actions?:Node[];site?:string;/** Вкладка, на которой можно показать карту целиком. */tabId?:number}={}){}
 async render(){
  const {root}=this,{scan,image,view}=this.shot,{actions=[],site="",tabId}=this.more,found=scan.blocks.filter(b=>b.techniques.length).sort((a,b)=>b.contribution-a.contribution),rest=scan.blocks.filter(b=>!b.techniques.length).sort((a,b)=>b.attention-a.attention),n=found.length;
  const [picture,heat]=await Promise.all([load(image),load(scan.heatmap)]),map=heatPicture(picture,heat);picture.alt="Снимок страницы";map.className="eyes";
  map.setAttribute("role","img");map.setAttribute("aria-label","Карта внимания: чем краснее место, тем раньше туда посмотрят");
  const frame=el("div","shot-wrap",picture,map),rows=new Map<string,HTMLElement>(),frames=new Map<string,HTMLButtonElement>();frame.style.setProperty("--ratio",String(scan.width/scan.height));
  const choose=(id:string)=>{for(const [key,b] of frames)b.setAttribute("aria-pressed",String(key===id));for(const [key,row] of rows)row.classList.toggle("open",key===id&&!row.classList.contains("open"))};
  found.forEach((b,i)=>{
   const [x,y,r,d]=b.bbox,mark=press("","frame scan-marker",()=>{choose(b.id);rows.get(b.id)?.scrollIntoView({block:"nearest"})});
   mark.setAttribute("aria-label",`${i+1}. ${b.text.slice(0,100)}`);mark.setAttribute("aria-pressed","false");mark.style.cssText=`--c:${colorOf(b)};left:${x/scan.width*100}%;top:${y/scan.height*100}%;width:${(r-x)/scan.width*100}%;height:${(d-y)/scan.height*100}%`;
   mark.append(el("b","",String(i+1)));frame.append(mark);frames.set(b.id,mark);
   const number=el("b","number",String(i+1));number.style.setProperty("--c",colorOf(b));
   const line=press("","row-button",()=>choose(b.id));line.append(number,el("span","",marked(b.text.slice(0,220),b.techniques),el("small","",`${namesOf(b)}, ${pct(b.attention)} внимания`)));
   rows.set(b.id,el("section","found",line,el("div","more",...b.techniques.map(t=>{const known=trickOf(t.code);return el("p","",`${known?.why||t.explanation} ${known?.advice||t.advice} ${certainty(t)}`)}))));
  });
  /** Та же карта, но поверх самой страницы и в её размере. Окно закрываем: оно заслоняет страницу. */
  const full=view&&tabId!==undefined?press("Показать на странице","primary",b=>void busy(b,async()=>{
   const shown:HeatView={...view,image:map.toDataURL("image/jpeg",.88),hooks:found.map(b=>({name:`${namesOf(b)}, ${pct(b.attention)} внимания`,color:colorOf(b),box:[b.bbox[0]/scan.width,b.bbox[1]/scan.height,b.bbox[2]/scan.width,b.bbox[3]/scan.height]}))};
   await ask({type:"SHOW_MAP",tabId,view:shown});if(!document.body.classList.contains("side"))close();
  })):null;
  const download=press("Скачать","secondary",b=>void busy(b,async()=>saveFile(await reportPicture(picture,scan,site&&"на "+site),`kruchok-${fileDate(scan.completedAt)}.png`)));
  root.replaceChildren(
   el("div","shot-head",el("h1","",n?`${n} ${plural(n,"уловка","уловки","уловок")} на снимке`:"На снимке уловок нет"),...actions,download),
   frame,tools(map,full),
   n?el("p","",`Уловки забирают ${pct(found.reduce((sum,b)=>sum+b.attention,0))} внимания. Индекс давления ${dec(scan.awmi)} из 1.`+(n>3?" Первые три действуют сильнее всего.":"")):el("p","","Крючок знает не все приёмы и мог что-то пропустить."),
   ...(n?[el("div","finds",...rows.values())]:[]),
   ...(rest.length?[el("details","",el("summary","",`Остальной текст на снимке (${rest.length})`),el("p","small muted","Справа доля внимания."),...rest.map(b=>el("p","small line",el("span","",b.text),el("span","",pct(b.attention)))))]:[]),
   el("p","small muted","Это оценка по одному снимку. Правда ли то, что на нём написано, Крючок не проверял."));
 }
}
export function setupShot(tabId:number|undefined,allowServer:()=>Promise<void>,tabNow:()=>Promise<chrome.tabs.Tab|undefined>){
 const take=()=>busy("capture",async()=>{
  await allowServer();const tab=await tabNow(),id=tab?.id??tabId;if(id===undefined)throw Error("Откройте сайт и нажмите на крючок ещё раз.");
  const wait=$("shot-wait"),intro=$("shot-intro");
  try{
   const {image,view}=await ask<Omit<Shot,"scan">>({type:"CAPTURE",tabId:id});
   const hook=el("img"),picture=el("img");hook.src="lures/hook.webp";hook.width=62;hook.height=74;hook.alt="";picture.src=image;picture.alt="";
   $("shot-result").replaceChildren();intro.hidden=true;wait.hidden=false;wait.replaceChildren(el("span","rig",el("i"),hook,picture),el("p","","Читаю надписи…"));
   const scan=await new ApiClient().request<Scan>("analyze",await (await fetch(image)).blob(),true),r:Shot={scan,image,view},{heatmap,...plain}=scan;
   await new ScanView($("shot-result"),r,{tabId:id,site:siteOf(tab?.url),actions:[
    press("Снять ещё раз","secondary",()=>void take()),
    saver("secondary","Сохранить",()=>history.add("Снимок экрана",tab?.title||"Снимок страницы",plain,{page:tab?.url,shot:r.image,map:heatmap}))]}).render();
  }catch(e){intro.hidden=false;throw e}finally{wait.hidden=true;wait.replaceChildren()}
 });
 button("capture").onclick=()=>void take();
}
