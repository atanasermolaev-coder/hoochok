import React,{useEffect,useRef,useState} from "react";
/** Готовый кадр той же блесны: виден, только если WebGL недоступен. */
import picture from "./lure-still.webp";
/* Блесна: SDF-сцена в одном фрагментном шейдере, без 3D-библиотек. */
const FRAG=`precision highp float;
uniform vec2 res;uniform float spin,tilt,sway,pull,scale;
float seg(vec3 p,vec3 a,vec3 b,float r){vec3 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.))-r;}
float ring(vec3 p,float R,float r){return length(vec2(length(p.xy)-R,p.z))-r;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float spoon(vec3 p){
 p.z+=.20*p.y*p.y-.07*sin(p.y*2.6);
 vec3 r=vec3(mix(.53,.27,smoothstep(-.75,1.,p.y)),1.02,.06);
 float a=length(p/r),b=length(p/(r*r));return a*(a-1.)/b*.75;}
float hook(vec3 p){
 p=p.zyx;vec2 c=vec2(.25,-1.72);float d=seg(p,vec3(0.,-1.18,0.),vec3(0.,-1.72,0.),.026);
 vec3 q=p-vec3(c,0.);float arc=length(vec2(length(q.xy)-.25,q.z))-.026;if(q.y>0.)arc=min(length(q-vec3(.25,0.,0.)),length(q+vec3(.25,0.,0.)))-.026;
 d=min(d,arc);d=min(d,seg(p,vec3(.5,-1.72,0.),vec3(.5,-1.43,0.),.026));
 return min(d,seg(p,vec3(.5,-1.43,0.),vec3(.41,-1.55,0.),.014));}
vec2 map(vec3 p){
 p.z-=.2;
 float a=spoon(p),b=min(ring(p-vec3(0.,1.09,.0+-.2),.085,.02),ring((p-vec3(0.,-1.09,-.2)).zyx,.085,.02));
 b=min(b,hook(p-vec3(0.,0.,-.2)));return a<b?vec2(a,0.):vec2(b,1.);}
vec2 swing(vec2 p){p.y-=3.2;p=rot(sway*.16)*p;p.y+=3.2-pull;return p;}
vec3 pose(vec3 p){p.xy=swing(p.xy);p.yz=rot(tilt)*p.yz;p.xz=rot(spin)*p.xz;return p;}
float scene(vec3 p){return map(pose(p)).x;}
vec3 foil(float t){return .73+.27*cos(6.2832*(t+vec3(0.,.36,.68)));}
float studio(vec3 r){
 float a=smoothstep(.15,.5,r.y)*smoothstep(1.,.72,r.y);
 float b=smoothstep(.45,.62,r.x)*smoothstep(.95,.8,r.x);
 float c=smoothstep(-.75,-.6,r.x)*smoothstep(-.35,-.5,r.x)*.6;
 float d=smoothstep(.25,1.,r.z)*(.42+.3*r.y);
 return .20+a*.95+b*.8+c*.9+d+.35*smoothstep(-.2,-.9,r.y);}
void main(){
 vec2 uv=(gl_FragCoord.xy-.5*res)/scale;uv.y-=.28;float px=1.2/scale;
 vec3 ro=vec3(uv,3.),rd=vec3(0.,0.,-1.);float t=0.,near=9.;bool hit=false;
 vec2 w=swing(uv);if(abs(w.x)<.72&&w.y<1.35)for(int i=0;i<84;i++){float d=scene(ro+rd*t);near=min(near,d);if(d<.0015){hit=true;break;}t+=d*.8;if(t>6.)break;}
 vec3 col=vec3(0.);float alpha=0.;
 if(hit){
  vec3 p=ro+rd*t;vec2 e=vec2(.0018,0.);
  vec3 n=normalize(vec3(scene(p+e.xyy)-scene(p-e.xyy),scene(p+e.yxy)-scene(p-e.yxy),scene(p+e.yyx)-scene(p-e.yyx)));
  vec3 l=pose(p);float kind=map(l).y;
  if(kind<.5){vec2 g=l.xy*9.+vec2(mod(floor(l.y*9.),2.)*.5,0.);vec2 f=fract(g)-.5;float m=smoothstep(.5,.0,length(f));n=normalize(n+vec3(f*m*.8,0.));}
  vec3 r=reflect(rd,n);float s=studio(r),fr=pow(1.-max(n.z,0.),3.);
  vec3 tint=kind<.5?foil(n.x*.55+n.y*.38+l.y*.16+spin*.05):vec3(.86,.87,.9);
  col=tint*(s+.13)+fr*.35*tint+pow(max(dot(r,normalize(vec3(.35,.75,.6))),0.),42.)*.8;
  col=col/(1.+col*.18);alpha=1.;
 }else{alpha=clamp(1.-near/px,0.,1.);col=vec3(.45)*alpha;}
 // Леска: от верхнего края до кольца
 float line=smoothstep(px*1.15,0.,abs(w.x))*step(1.17*cos(tilt),w.y)*.62;
 col=mix(col,vec3(.8,.81,.84)*line,1.-alpha);alpha=max(alpha,line);
 gl_FragColor=vec4(col,alpha);
}`;
const VERT="attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
function start(canvas:HTMLCanvasElement,mood:{current:{busy:boolean;tug:boolean}}):(()=>void)|null{
 const gl=canvas.getContext("webgl",{alpha:true,premultipliedAlpha:true,antialias:false});if(!gl)return null;
 const compile=(type:number,src:string)=>{const s=gl.createShader(type)!;gl.shaderSource(s,src);gl.compileShader(s);return s};
 const prog=gl.createProgram()!;gl.attachShader(prog,compile(gl.VERTEX_SHADER,VERT));gl.attachShader(prog,compile(gl.FRAGMENT_SHADER,FRAG));gl.linkProgram(prog);
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))return null;
 gl.useProgram(prog);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.bindAttribLocation(prog,0,"p");
 const loc=gl.getAttribLocation(prog,"p");gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
 const u=(n:string)=>gl.getUniformLocation(prog,n);const U={res:u("res"),spin:u("spin"),tilt:u("tilt"),sway:u("sway"),pull:u("pull"),scale:u("scale")};
 const still=matchMedia("(prefers-reduced-motion:reduce)").matches;
 let quality=Math.min(2,Math.max(1.5,devicePixelRatio||1)),slow=0,raf=0,last=0,spin=.62,vel=0,sway=0,sv=0,pull=0,mx=0,my=0,aim=0;
 const move=(e:PointerEvent)=>{const x=e.clientX/innerWidth*2-1;vel+=(x-mx)*1.6;sv+=(x-mx)*.5;mx=x;my=e.clientY/innerHeight*2-1};
 const draw=(now:number)=>{
  const gap=now-last,dt=Math.min(.04,gap/1000||.016);last=now;
  // Слабая видеокарта: снижаем разрешение, пока движение не станет плавным.
  slow=gap>34&&gap<1000?slow+1:0;if(slow>12&&quality>.6){quality*=.75;slow=0}
  const w=canvas.clientWidth,h=canvas.clientHeight,k=quality;
  if(canvas.width!==Math.round(w*k)||canvas.height!==Math.round(h*k)){canvas.width=Math.round(w*k);canvas.height=Math.round(h*k);gl.viewport(0,0,canvas.width,canvas.height)}
  if(!still){
   const {busy,tug}=mood.current;aim+=dt;
   vel+=((busy?7:0)-vel)*dt*1.4;spin+=vel*dt;
   if(!busy)spin+=(Math.round((spin-.62)/Math.PI)*Math.PI+.62+Math.sin(aim*.55)*.5-spin)*dt*.9;
   sv+=(-sway*9-sv*1.1)*dt;sway+=sv*dt;pull+=((tug?-.22:0)-pull)*dt*7;
  }
  gl.uniform2f(U.res,canvas.width,canvas.height);gl.uniform1f(U.spin,spin);gl.uniform1f(U.tilt,still?.05:my*.16);gl.uniform1f(U.sway,sway+(still?0:Math.sin(aim*.8)*.12));gl.uniform1f(U.pull,pull);gl.uniform1f(U.scale,Math.min(canvas.height/4.7,canvas.width/1.5));
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,3);
  raf=still||!visible?0:requestAnimationFrame(draw);
 };
 let visible=true;
 const wake=()=>{if(!raf){last=performance.now();raf=requestAnimationFrame(draw)}};
 const io=new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible)wake()});io.observe(canvas);
 const ro=new ResizeObserver(wake);ro.observe(canvas);
 addEventListener("pointermove",move,{passive:true});
 return()=>{cancelAnimationFrame(raf);io.disconnect();ro.disconnect();removeEventListener("pointermove",move);gl.getExtension("WEBGL_lose_context")?.loseContext()};
}
export function Lure({busy,tug}:{busy:boolean;tug:boolean}){
 const ref=useRef<HTMLDivElement>(null),mood=useRef({busy,tug}),[plain,setPlain]=useState(false);mood.current={busy,tug};
 useEffect(()=>{const canvas=document.createElement("canvas");ref.current!.append(canvas);const stop=start(canvas,mood);if(!stop){canvas.remove();setPlain(true);return}return()=>{stop();canvas.remove()}},[]);
 return <div className="lure" ref={ref} aria-hidden="true">{plain&&<><i/><img src={picture} alt=""/></>}</div>
}
