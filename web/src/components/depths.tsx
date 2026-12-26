import React,{useEffect,useImperativeHandle,useLayoutEffect,useRef,useState} from "react";
import {Hang} from "../tackle/tackle";
import {SHAPES,Kind} from "../tackle/shapes";
/*
 * Страница как поверхность воды. Лист отклоняется назад, и под ним видны приманки:
 * чем больше вклад фразы в индекс, тем глубже висит её снасть. Подпись под снастью говорит, что это за уловка.
 */
export type Sunk={id:string;kind:Kind;/** Подпись под снастью. */name:string;/** Рамка фразы на снимке, пиксели снимка. */bbox:[number,number,number,number];weight:number};
export type DepthsHandle={to:(p:number)=>void};
const FAR=2400,TILT=58*Math.PI/180;
const ease=(x:number)=>x*x*(3-2*x);
type Spot={x:number;top:number;line:number};
export function Depths({ref,width,height,baits,unit=84,room,active,label=false,children}:{
 ref?:React.Ref<DepthsHandle>;width:number;height:number;baits:Sunk[];
 /** Пикселей на единицу снасти. */unit?:number;
 /** Высота сцены в раскрытом виде. */room:number;
 active?:string;label?:boolean;children:React.ReactNode;
}){
 const stage=useRef<HTMLDivElement>(null),sheet=useRef<HTMLDivElement>(null),water=useRef<HTMLDivElement>(null);
 const [spots,setSpots]=useState<Spot[]>([]),[down,setDown]=useState(false);
 const state=useRef({p:0,goal:0,raf:0,last:0,down:false});
 // Проекция точки листа на экран: то же, что делает CSS perspective.
 const project=(x:number,y:number,p:number,W:number,H:number)=>{
  const a=TILT*ease(p),scale=1-.1*ease(p),z=y*Math.sin(a),s=FAR/(FAR-z),lift=-(H/2)*(1-Math.cos(a)*scale*FAR/(FAR+H/2*Math.sin(a)));
  return {x:W/2+x*scale*s,y:H/2+lift+y*scale*Math.cos(a)*s,a,scale,lift};
 };
 const draw=()=>{
  const el=sheet.current,box=stage.current;if(!el||!box)return;
  const p=state.current.p,W=el.offsetWidth,H=el.offsetHeight,q=project(0,H/2,p,W,H);
  el.style.transform=p<.001?"":`translateY(${q.lift.toFixed(1)}px) perspective(${FAR}px) scale(${q.scale.toFixed(4)}) rotateX(${q.a.toFixed(4)}rad)`;
  box.style.setProperty("--p",p.toFixed(3));
  if(water.current)water.current.style.clipPath=`inset(${Math.max(0,q.y-3).toFixed(1)}px -400px -400px -400px)`;
  const wet=p>.62;if(wet!==state.current.down){state.current.down=wet;setDown(wet)}
 };
 const run=(now:number)=>{
  const s=state.current,dt=Math.min(.05,(now-s.last)/1000||.016),d=s.goal-s.p;s.last=now;s.raf=0;
  s.p=Math.abs(d)<.0006?s.goal:s.p+d*(1-Math.exp(-dt*8));draw();if(s.p!==s.goal)s.raf=requestAnimationFrame(run);
 };
 useImperativeHandle(ref,()=>({to(p){const s=state.current;s.goal=Math.max(0,Math.min(1,p));if(matchMedia("(prefers-reduced-motion:reduce)").matches)s.p=s.goal;if(!s.raf){s.last=performance.now();s.raf=requestAnimationFrame(run)}}}),[]);
 useEffect(()=>()=>cancelAnimationFrame(state.current.raf),[]);
 // Куда опустить каждую снасть: под своей фразой, но не ближе соседней.
 const plan=()=>{
  const el=sheet.current;if(!el||!baits.length)return;const W=el.offsetWidth,H=el.offsetHeight,front=project(0,H/2,1,W,H).y,max=Math.max(...baits.map(b=>b.weight),1e-6);
  const wide=(b:Sunk)=>Math.max(SHAPES[b.kind].frame[0]*unit*.5+4,label?78:0);
  const list=baits.map((b,i)=>{const c=project((b.bbox[0]*.5+b.bbox[2]*.5)/width*W-W/2,(b.bbox[1]+b.bbox[3])/2/height*H-H/2,1,W,H);return {i,b,x:c.x}}).sort((m,n)=>m.x-n.x);
  const left=Math.min(0,(W-stage.current!.offsetWidth)/2);
  for(let k=0;k<60;k++){for(let j=1;j<list.length;j++){const m=list[j-1],n=list[j],lack=wide(m.b)+wide(n.b)-(n.x-m.x);if(lack>0){m.x-=lack/2;n.x+=lack/2}}
   for(const m of list)m.x=Math.min(W-left-wide(m.b),Math.max(left+wide(m.b),m.x))}
  if(water.current)water.current.style.width=W+"px";
  const next:Spot[]=[];
  for(const m of list){const tall=SHAPES[m.b.kind].frame[1]*unit,free=Math.max(24,room-front-tall-(label?52:8)),share=m.b.weight/max;next[m.i]={x:m.x,top:front-26,line:26+16+(free-16)*(.12+.88*share)}}
  setSpots(next);
  draw();
 };
 useLayoutEffect(()=>{plan();const ro=new ResizeObserver(plan);if(sheet.current)ro.observe(sheet.current);if(stage.current)ro.observe(stage.current);return()=>ro.disconnect()},[baits,unit,room,width,height,label]);
 return <div className="depths" ref={stage}>
  <div className="depths-water" ref={water} aria-hidden="true">{spots.map((s,i)=>{const b=baits[i];return b&&<div className={"depths-drop"+(down?" down":"")} key={b.id} style={{left:s.x,top:s.top,transitionDelay:i*70+"ms"}}><Hang kind={b.kind} cast up={!down} active={active===b.id} style={{"--u":unit,"--line":s.line+"px"} as React.CSSProperties}/>{label&&<p style={{top:s.line+SHAPES[b.kind].frame[1]*unit+6}}>{b.name}</p>}</div>})}</div>
  <div className="depths-sheet" ref={sheet}>{children}</div>
 </div>;
}
