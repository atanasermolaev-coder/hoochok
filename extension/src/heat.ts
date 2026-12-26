import {HEAT_SCALE} from "../../shared/attention";
/*
 * Карта внимания поверх самой страницы, в настоящем размере: снимок с картой лежит ровно там, где его сделали.
 * Стили задаём свойствами элементов: политика безопасности чужого сайта может запретить вставленный <style>.
 */
export type HeatView={/** Снимок с картой, JPEG в base64. */image:string;/** Где на странице он сделан. */x:number;y:number;width:number;height:number;/** Уловки: рамка в долях снимка. */hooks:{name:string;color:string;box:[number,number,number,number]}[]};
const INK="#141416",css=(el:HTMLElement,style:Record<string,string|number>)=>{for(const [k,v] of Object.entries(style))el.style.setProperty(k,String(v));return el};
const box=(style:Record<string,string|number>,text="")=>{const el=css(document.createElement("div"),style);if(text)el.textContent=text;return el};
export class HeatLayer{
 readonly host=document.createElement("kruchok-map");private readonly root=this.host.attachShadow({mode:"open"});
 private readonly key=(e:KeyboardEvent)=>{if(e.key==="Escape")this.hide()};private readonly leave=()=>this.hide();
 /** marks: слой с отметками. Пока открыта карта, он спрятан, иначе всё смешается. */
 constructor(private readonly marks:HTMLElement){
  this.host.style.cssText="all:initial!important;position:absolute!important;left:0!important;top:0!important;width:0!important;height:0!important;z-index:2147483647!important";
 }
 async show(view:HeatView){
  const bytes=Uint8Array.from(atob(view.image.slice(view.image.indexOf(",")+1)),c=>c.charCodeAt(0)),picture=await createImageBitmap(new Blob([bytes],{type:"image/jpeg"}));
  this.hide();scrollTo({left:view.x,top:view.y,behavior:"instant"});document.documentElement.append(this.host);
  const zero=this.host.getBoundingClientRect(),{clientWidth,clientHeight}=document.documentElement;
  // На снимок попала и полоса прокрутки. Лист обрезаем по её край, иначе страница станет шире, чем была.
  const sheet=box({position:"absolute",left:-zero.left+"px",top:-zero.top+"px",width:Math.min(view.width,clientWidth)+"px",height:Math.min(view.height,clientHeight||view.height)+"px",overflow:"hidden",font:'600 13px/20px system-ui,"Segoe UI",Roboto,"Noto Sans",Arial,sans-serif'});
  const canvas=document.createElement("canvas");canvas.width=picture.width;canvas.height=picture.height;canvas.getContext("2d")!.drawImage(picture,0,0);css(canvas,{position:"absolute",left:0,top:0,width:view.width+"px",height:view.height+"px"});
  canvas.setAttribute("role","img");canvas.setAttribute("aria-label","Карта внимания: чем краснее место, тем раньше туда посмотрят");sheet.append(canvas);
  for(const {name,color,box:[l,t,r,b]} of view.hooks){
   const frame=box({position:"absolute",left:l*view.width+"px",top:t*view.height+"px",width:(r-l)*view.width+"px",height:(b-t)*view.height+"px",margin:"-6px",padding:"4px",border:"2px solid #fff","border-radius":"6px","box-shadow":`0 0 0 1.5px ${INK}`});
   const tag=box({position:"absolute","white-space":"nowrap",background:color,color:INK,padding:"0 9px 1px","border-radius":"99px","box-shadow":`0 0 0 1.5px ${INK}`,...(r<.76?{left:"calc(100% + 8px)",top:"50%",transform:"translateY(-50%)"}:{right:"-2px",...(t<.05?{top:"calc(100% + 5px)"}:{bottom:"calc(100% + 5px)"})})},name);
   frame.append(tag);sheet.append(frame);
  }
  this.root.replaceChildren(sheet,this.panel(canvas));this.marks.style.setProperty("visibility","hidden","important");
  addEventListener("keydown",this.key,true);addEventListener("resize",this.leave);(this.root.querySelector("button") as HTMLElement).focus({preventScroll:true});
 }
 hide(){
  if(!this.host.isConnected)return;
  this.host.remove();this.root.replaceChildren();this.marks.style.setProperty("visibility","visible","important");
  removeEventListener("keydown",this.key,true);removeEventListener("resize",this.leave);
 }
 private panel(canvas:HTMLElement){
  const panel=box({position:"fixed",left:"50%",bottom:"22px",transform:"translateX(-50%)",display:"flex","align-items":"center",gap:"8px 18px",padding:"12px 12px 12px 20px","border-radius":"30px",background:"#1d1d20",color:"#f3f2ef",font:'400 14px/20px system-ui,"Segoe UI",Roboto,"Noto Sans",Arial,sans-serif',"flex-wrap":"wrap","justify-content":"center","box-sizing":"border-box","max-width":"calc(100vw - 24px)","white-space":"nowrap","box-shadow":"0 10px 34px rgb(0 0 0/.42)"});
  const scale=box({display:"flex","align-items":"center",gap:"9px"});scale.append(box({},"Посмотрят позже"),box({width:"110px",height:"10px","border-radius":"99px",background:HEAT_SCALE}),box({},"сразу"));
  const slide=document.createElement("input");slide.type="range";slide.min="0";slide.max="100";slide.value="100";slide.setAttribute("aria-label","Насколько видна карта");css(slide,{width:"110px",margin:0,"accent-color":"#f3f2ef",cursor:"pointer"});slide.oninput=()=>canvas.style.setProperty("opacity",String(Number(slide.value)/100));
  const off=document.createElement("button");off.type="button";off.textContent="Убрать карту";css(off,{border:0,"border-radius":"99px",padding:"8px 16px 9px",background:"#f3f2ef",color:INK,font:"inherit","font-weight":600,cursor:"pointer"});off.onclick=()=>this.hide();
  const range=document.createElement("label");css(range,{display:"flex","align-items":"center",gap:"9px"});range.append(box({},"Карта"),slide);
  panel.append(scale,range,off);return panel;
 }
}
