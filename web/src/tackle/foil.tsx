import React,{useEffect,useRef} from "react";
/* Лист чеканной фольги, тот же металл и свет, что у блесны. Рисуется один раз и дальше только при движении указателя. */
const FRAG=`precision highp float;
uniform vec2 res;uniform float cell,shine;
vec3 foil(float t){return .73+.27*cos(6.2832*(t+vec3(0.,.36,.68)));}
float studio(vec3 r){
 float a=smoothstep(.15,.5,r.y)*smoothstep(1.,.72,r.y);
 float b=smoothstep(.45,.62,r.x)*smoothstep(.95,.8,r.x);
 float c=smoothstep(-.75,-.6,r.x)*smoothstep(-.35,-.5,r.x)*.6;
 float d=smoothstep(.25,1.,r.z)*(.42+.3*r.y);
 return .20+a*.95+b*.8+c*.9+d+.35*smoothstep(-.2,-.9,r.y);}
void main(){
 vec2 uv=(gl_FragCoord.xy-.5*res)/res.y,g=gl_FragCoord.xy/cell;g.x+=mod(floor(g.y),2.)*.5;
 vec2 f=fract(g)-.5;
 float s1=(shine-.5)*2.2;
 vec2 bend=vec2(.42*sin(uv.x*1.9-s1*1.4)+.12*sin(uv.x*4.7+uv.y*2.6),.30*sin(uv.y*2.2+uv.x*1.5+s1)+.1);
 vec3 n=normalize(vec3(bend+f*smoothstep(.5,0.,length(f))*1.05,1.));
 vec3 r=reflect(vec3(0.,0.,-1.),n);float s=studio(r);
 vec3 tint=foil(n.x*.5+n.y*.34+uv.y*.14+uv.x*.16+s1*.12);
 vec3 col=tint*(.72+.4*s)+pow(max(dot(r,normalize(vec3(.35,.75,.6))),0.),42.)*.5;
 gl_FragColor=vec4(col/(1.+col*.16),1.);
}`;
export function Foil(){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const canvas=ref.current!,gl=canvas.getContext("webgl",{alpha:false,antialias:false});if(!gl)return;
  const program=gl.createProgram()!;
  for(const [type,text] of [[gl.VERTEX_SHADER,"attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}"],[gl.FRAGMENT_SHADER,FRAG]] as const){const s=gl.createShader(type)!;gl.shaderSource(s,text);gl.compileShader(s);gl.attachShader(program,s)}
  gl.bindAttribLocation(program,0,"p");gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))return;
  gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const at=(name:string)=>gl.getUniformLocation(program,name),res=at("res"),cell=at("cell"),shine=at("shine");
  let raf=0,visible=false,goal=.5,now=.5;
  const draw=()=>{
   raf=0;const k=Math.min(2,devicePixelRatio||1),w=Math.round(canvas.clientWidth*k),h=Math.round(canvas.clientHeight*k);if(!w||!h)return;
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
   now+=(goal-now)*.14;if(Math.abs(goal-now)<.001)now=goal;
   gl.viewport(0,0,w,h);gl.uniform2f(res,w,h);gl.uniform1f(cell,Math.max(17,canvas.clientHeight/15)*k);gl.uniform1f(shine,now);gl.drawArrays(gl.TRIANGLES,0,3);canvas.style.opacity="1";
   if(now!==goal)wake();
  };
  const wake=()=>{if(visible&&!raf)raf=requestAnimationFrame(draw)};
  const move=(e:PointerEvent)=>{goal=e.clientX/innerWidth;wake()};
  const io=new IntersectionObserver(([e])=>{visible=e.isIntersecting;wake()});io.observe(canvas);
  const ro=new ResizeObserver(wake);ro.observe(canvas);addEventListener("pointermove",move,{passive:true});
  return()=>{cancelAnimationFrame(raf);io.disconnect();ro.disconnect();removeEventListener("pointermove",move)};
 },[]);
 return <canvas className="foil-sheet" ref={ref} aria-hidden="true"/>;
}
