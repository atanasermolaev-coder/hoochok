import React,{useEffect,useLayoutEffect,useRef} from "react";
import {SHAPES,Kind} from "./shapes";
import {paint,status} from "./engine";
import {STILLS} from "./stills";
/*
 * Снасть на леске. В покое это готовая картинка, качание делает CSS, а поворот рисует шейдер.
 * Пока снасть никто не крутит, видеокарта свободна.
 */
type Item={
 kind:Kind;canvas:HTMLCanvasElement;ctx:CanvasRenderingContext2D;box:HTMLElement;
 still:HTMLImageElement;live:boolean;visible:boolean;drawn:boolean;size:number;active:boolean;fixed:boolean;
 spin:number;vel:number;blade:number;sway:number;swing:number;drop:number;dropVel:number;up:boolean;onGone?:()=>void;
};
const items=new Set<Item>();
const calm=()=>matchMedia("(prefers-reduced-motion:reduce)").matches;
const TURN=Math.PI*2;
let raf=0,last=0,quality=Math.min(2,Math.max(1.5,typeof devicePixelRatio==="number"?devicePixelRatio:1)),slow=0;
function wake(){if(!raf){last=performance.now();raf=requestAnimationFrame(frame)}}
function step(it:Item,dt:number){
 const rest=SHAPES[it.kind].rest;
 const goal=it.active&&!it.fixed?2.4:0;
 it.vel+=(goal-it.vel)*Math.min(1,dt*(it.active?3:1.5));
 it.spin+=it.vel*dt;
 const home=Math.round((it.spin-rest)/TURN)*TURN+rest;
 if(!it.active)it.spin+=(home-it.spin)*Math.min(1,dt*1.6);
 const turning=it.active&&!it.fixed||Math.abs(it.vel)>.02||Math.abs(home-it.spin)>.004;
 if(it.kind==="spinner"&&turning)it.blade+=(it.active?8:Math.abs(it.vel)*2.4+.4)*dt;
 it.swing+=(-it.sway*16-it.swing*1.25)*dt;it.sway+=it.swing*dt;
 // Заброс и подъём: пружина по вертикали, 0 — на месте, -1 — наверху за краем.
 const to=it.up?-1:0;
 it.dropVel+=((to-it.drop)*(it.up?60:90)-it.dropVel*(it.up?15:11))*dt;it.drop+=it.dropVel*dt;
 const falling=Math.abs(to-it.drop)>.002||Math.abs(it.dropVel)>.01;
 if(!falling&&it.up&&it.onGone){const done=it.onGone;it.onGone=undefined;done()}
 const swaying=Math.abs(it.sway)>.0008||Math.abs(it.swing)>.003;
 it.box.style.transform=swaying||falling?`translateY(${(it.drop*110).toFixed(2)}%) rotate(${it.sway.toFixed(4)}rad)`:it.up?"translateY(-110%)":"";
 return {turning,moving:turning||swaying||falling};
}
function frame(now:number){
 const gap=now-last;last=now;raf=0;
 // На редких кадрах считаем движение мелкими шагами: скорость не зависит от видеокарты.
 const total=Math.min(.14,gap/1000||.016),steps=Math.ceil(total/.017),dt=total/steps;
 let busy=false,drew=0;
 for(const it of items){
  if(!it.visible)continue;
  let state={turning:false,moving:false};for(let i=0;i<steps;i++)state=step(it,dt);
  const {turning,moving}=state;
  const css=it.canvas.clientWidth;
  if(css&&(turning||it.live&&(!it.drawn||it.size!==css))){
   const k=turning?quality:Math.max(2,quality),[w,h]=SHAPES[it.kind].frame,unit=css/w*k,W=Math.round(css*k),H=Math.round(h*unit);
   if(it.canvas.width!==W||it.canvas.height!==H){it.canvas.width=W;it.canvas.height=H}
   const ready=status(it.kind);
   if(ready==="ready"){
    paint(it.ctx,it.kind,{spin:it.spin,tilt:.05,blade:it.blade},unit);it.drawn=!turning;it.size=css;drew++;
    if(!it.live){it.live=true;it.canvas.style.visibility="visible";it.still.style.visibility="hidden"}
   }else if(ready==="off")it.drawn=true;
  }
  if(moving||it.live&&!it.drawn)busy=true;
 }
 // Слабая видеокарта: снижаем разрешение движущихся снастей, а не частоту кадров.
 slow=drew&&gap>34&&gap<600?slow+1:0;if(slow>14&&quality>.8){quality*=.8;slow=0}
 if(busy)raf=requestAnimationFrame(frame);
}
let listening=false;
function listen(){
 if(listening||typeof window==="undefined")return;listening=true;
 let px=0,pending=false,x=0,y=0;
 addEventListener("pointermove",e=>{x=e.clientX;y=e.clientY;if(pending||calm())return;pending=true;requestAnimationFrame(()=>{
  pending=false;const dx=Math.max(-60,Math.min(60,x-px));px=x;if(!dx)return;let near=false;
  for(const it of items){if(!it.visible)continue;const b=it.canvas.getBoundingClientRect(),d=Math.hypot(x-(b.left+b.width/2),y-(b.top+b.height/2)),f=Math.max(0,1-d/260);
   if(f>0){if(!it.fixed)it.vel+=dx*f*.045;it.swing+=dx*f*.011;near=true}}
  if(near)wake();
 })},{passive:true});
}
export type HangProps={
 kind:Kind;
 /** Крутить, пока true: наведение или фокус на родителе. */
 active?:boolean;
 /** Не вращать, только качать: на крючке что-то висит. */
 fixed?:boolean;
 /** Опустить на леске при появлении. */
 cast?:boolean;
 /** Поднять и сообщить, когда снасть скрылась. */
 up?:boolean;onGone?:()=>void;
 className?:string;style?:React.CSSProperties;children?:React.ReactNode;
};
export function Hang({kind,active=false,fixed=false,cast=false,up=false,onGone,className="",style,children}:HangProps){
 const box=useRef<HTMLSpanElement>(null),canvas=useRef<HTMLCanvasElement>(null),still=useRef<HTMLImageElement>(null),item=useRef<Item|null>(null);
 useLayoutEffect(()=>{
  const c=canvas.current,ctx=c?.getContext("2d");if(!c||!ctx||!box.current||!still.current)return;
  const quiet=calm(),it:Item={kind,canvas:c,ctx,box:box.current,still:still.current,live:false,visible:false,drawn:false,size:0,active:false,fixed,spin:SHAPES[kind].rest,vel:0,blade:.6,sway:0,swing:0,drop:cast&&!quiet?-1:0,dropVel:0,up:false};
  if(cast&&!quiet){it.box.style.transform="translateY(-110%)";it.swing=(Math.random()-.5)*1.6}
  item.current=it;items.add(it);listen();
  const io=new IntersectionObserver(([e])=>{it.visible=e.isIntersecting;if(it.visible){if(!quiet&&!it.drawn&&!cast)it.swing+=(Math.random()-.5)*.9;wake()}},{rootMargin:"160px"});io.observe(box.current.parentElement!);
  const ro=new ResizeObserver(wake);ro.observe(c);
  return()=>{items.delete(it);io.disconnect();ro.disconnect();item.current=null;c.style.visibility="";it.still.style.visibility=""};
 },[kind,cast,fixed]);
 useEffect(()=>{const it=item.current;if(!it)return;it.active=active&&!calm();if(active&&!calm()){it.swing+=.35}wake()},[active]);
 useEffect(()=>{
  const it=item.current;if(!it)return;
  // Без анимаций поднятая снасть просто исчезает.
  if(calm()){it.box.style.visibility=up?"hidden":"";if(up)onGone?.();return}
  it.up=up;it.onGone=up?onGone:undefined;wake();
 },[up]);
 const [w,h]=SHAPES[kind].frame;
 return <span className={"hang "+(cast?"cast ":"")+className} style={{"--w":w,"--h":h,...style} as React.CSSProperties} aria-hidden={children?undefined:true}><span className="hang-swing" ref={box}><i className="hang-line"/><span className="hang-body"><img ref={still} src={STILLS[kind]} alt="" draggable={false}/><canvas ref={canvas}/></span>{children}</span></span>;
}
