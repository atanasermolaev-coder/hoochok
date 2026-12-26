import type {Block,Scan,Technique} from "../../../shared/contracts";
import {plural,trickOf} from "../../../shared/tricks";
import {attentionMap} from "../../../shared/attention";
import {$,ask,busy,button,dec,el,label,press,status} from "../ui";
import * as history from "../history";
/* Снимок вкладки: пронумерованные рамки на картинке и такой же список под ней. */
const colorOf=(b:Block)=>trickOf(b.techniques[0]?.code)?.color||"#e4e4e8";
function marked(text:string,list:Technique[]){
 const out=el("span"),cues=list.flatMap(t=>t.evidence.map(e=>({...e,color:trickOf(t.code)?.color||""}))).sort((a,b)=>a.start-b.start);let at=0;
 for(const c of cues){if(c.start<at||c.end>text.length||c.end<=c.start)continue;const m=el("mark","",text.slice(c.start,c.end));m.style.setProperty("--c",c.color);out.append(text.slice(at,c.start),m);at=c.end}
 out.append(text.slice(at));return out;
}
export class ScanView{
 constructor(private readonly root:HTMLElement,private readonly scan:Scan,private readonly image:string,private readonly save:(result:unknown)=>Promise<void>){}
 render(){
  const {root,scan}=this,found=scan.blocks.filter(b=>b.techniques.length).sort((a,b)=>b.contribution-a.contribution),rest=scan.blocks.filter(b=>!b.techniques.length),n=found.length;
  const picture=el("img");picture.src=this.image;picture.alt="Снимок страницы";
  const frame=el("div","shot-wrap",picture),rows=new Map<string,HTMLElement>(),frames=new Map<string,HTMLButtonElement>();
  const choose=(id:string)=>{for(const [key,b] of frames)b.setAttribute("aria-pressed",String(key===id));for(const [key,row] of rows)row.classList.toggle("open",key===id&&!row.classList.contains("open"))};
  found.forEach((b,i)=>{
   const [x,y,r,d]=b.bbox,mark=press("","frame scan-marker",()=>{choose(b.id);rows.get(b.id)?.scrollIntoView({block:"nearest"})});
   mark.setAttribute("aria-label",`${i+1}. ${b.text.slice(0,100)}`);mark.setAttribute("aria-pressed","false");mark.style.cssText=`--c:${colorOf(b)};left:${x/scan.width*100}%;top:${y/scan.height*100}%;width:${(r-x)/scan.width*100}%;height:${(d-y)/scan.height*100}%`;
   mark.append(el("b","",String(i+1)));frame.append(mark);frames.set(b.id,mark);
   const names=b.techniques.map(t=>trickOf(t.code)?.name||t.name).join(", "),number=el("b","number",String(i+1));number.style.setProperty("--c",colorOf(b));
   const line=press("","row-button",()=>choose(b.id));line.append(number,el("span","",marked(b.text.slice(0,220),b.techniques),el("small","",names)));
   rows.set(b.id,el("section","found",line,el("div","more",...b.techniques.map(t=>{const known=trickOf(t.code);return el("p","",(known?.why||t.explanation)+" "+(known?.advice||t.advice))}))));
  });
  const eyes=el("input");eyes.type="checkbox";let map:HTMLCanvasElement|undefined;
  eyes.onchange=()=>{
   if(!eyes.checked){map?.remove();return}
   if(map){frame.append(map);return}
   const source=new Image();source.onload=()=>{map=attentionMap(source,scan.width,scan.height);map.className="eyes";if(eyes.checked)frame.append(map)};source.src=scan.heatmap;
  };
  const saved=press("Сохранить","secondary",()=>{const {heatmap,...result}=scan;void this.save(result).then(()=>{saved.textContent="Сохранено"}).catch(e=>status(String(e),true))});
  root.replaceChildren(
   el("h1","",n?`${n} ${plural(n,"уловка","уловки","уловок")} на снимке`:"Уловок на снимке не нашлось"),
   n?el("p","small muted",`Индекс давления ${dec(scan.awmi)} из 1. Чем он выше, тем сильнее уловки бросаются в глаза.`):el("p","","Но сайту это не гарантия: Крючок мог что-то пропустить."),
   frame,el("label","switch",eyes,el("span","","Показать, куда упадёт взгляд")),
   ...rows.values(),
   ...(rest.length?[el("details","",el("summary","",`Остальной текст на снимке (${rest.length})`),...rest.map(b=>el("p","small",b.text)))]:[]),
   el("div","bar",saved,press("Снять ещё раз","secondary",()=>button("capture").click())));
 }
}
export function setupShot(tabId:number|undefined,allowServer:()=>Promise<void>){
 button("capture").onclick=()=>void busy("capture",async()=>{
  await allowServer();if(tabId===undefined)throw Error("Откройте сайт и нажмите на крючок ещё раз.");
  const go=button("capture"),was=go.textContent;go.textContent="Читаю снимок…";$("shot-result").replaceChildren();$("shot-intro").hidden=false;
  try{
   const r=await ask<{scan:Scan;image:string}>({type:"CAPTURE",tabId});
   new ScanView($("shot-result"),r.scan,r.image,async result=>{await history.add("Снимок экрана","Снимок страницы",result)}).render();$("shot-intro").hidden=true;
  }finally{go.textContent=was}
 });
}
