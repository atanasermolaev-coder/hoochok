import {SHAPES,Kind} from "./shapes";
/*
 * Один WebGL-холст на все снасти: рисуем кадр и копируем его в обычный canvas на странице.
 * Свет тот же, что у блесны на главной; краску каждой снасти задаёт coat в shapes.ts.
 */
const HEAD=`precision highp float;
uniform vec2 res;uniform float unit,spin,tilt,blade,hue;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
vec2 U(vec2 a,vec2 b){return a.x<b.x?a:b;}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float tap(vec3 p,vec3 a,vec3 b,float ra,float rb){vec3 q=p-a,d=b-a;float h=clamp(dot(q,d)/dot(d,d),0.,1.);return length(q-d*h)-mix(ra,rb,h);}
float seg(vec3 p,vec3 a,vec3 b,float r){return tap(p,a,b,r,r);}
float ring(vec3 p,float R,float r){return length(vec2(length(p.xy)-R,p.z))-r;}
float ell(vec3 p,vec3 r){float a=length(p/r),b=length(p/(r*r));return a*(a-1.)/max(b,1e-4);}
float arc(vec3 p,float R,float w,float a0,float a1){float a=clamp(atan(p.y,p.x),a0,a1);return length(p-vec3(R*cos(a),R*sin(a),0.))-w;}
float bar(vec3 p,float R,float top,float low){vec2 q=vec2(length(p.xz)-R+.035,abs(p.y-.5*(top+low))-.5*(top-low)+.035);return length(max(q,0.))+min(max(q.x,q.y),0.)-.035;}
float jhook(vec3 p,float l,float r,float w){
 float d=seg(p,vec3(0.),vec3(0.,-l,0.),w);
 d=min(d,arc(p-vec3(r,-l,0.),r,w,-3.1415,0.));
 d=min(d,tap(p,vec3(2.*r,-l,0.),vec3(1.94*r,-l+1.3*r,0.),w,w*.15));
 return min(d,tap(p,vec3(1.95*r,-l+.95*r,0.),vec3(1.55*r,-l+.45*r,0.),w*.5,w*.12));}
vec3 tri(vec3 p){float s=2.0944,a=mod(atan(p.z,p.x)+s*.5,s)-s*.5,r=length(p.xz);return vec3(r*cos(a),p.y,r*sin(a));}
float treble(vec3 p,float l,float r,float w){return jhook(tri(p),l,r,w);}
`;
const TAIL=`
vec3 pose(vec3 p){p.y-=1.;p.yz=rot(tilt)*p.yz;p.y+=1.;p.xz=rot(spin)*p.xz;return p;}
float scene(vec3 p){return map(pose(p)).x;}
vec3 foil(float t){return .73+.27*cos(6.2832*(t+vec3(0.,.36,.68)));}
float studio(vec3 r){
 float a=smoothstep(.15,.5,r.y)*smoothstep(1.,.72,r.y);
 float b=smoothstep(.45,.62,r.x)*smoothstep(.95,.8,r.x);
 float c=smoothstep(-.75,-.6,r.x)*smoothstep(-.35,-.5,r.x)*.6;
 float d=smoothstep(.25,1.,r.z)*(.42+.3*r.y);
 return .20+a*.95+b*.8+c*.9+d+.35*smoothstep(-.2,-.9,r.y);}
void main(){
 vec2 uv=vec2((gl_FragCoord.x-.5*res.x)/unit,1.09-(res.y-gl_FragCoord.y)/unit);float px=1.1/unit;
 vec3 ro=vec3(uv,2.),rd=vec3(0.,0.,-1.);float t=0.,near=9.;bool hit=false;
 for(int i=0;i<96;i++){float d=scene(ro+rd*t);near=min(near,d);if(d<.0012){hit=true;break;}t+=d*.85;if(t>4.)break;}
 vec3 col=vec3(0.);float alpha=0.;
 if(hit){
  vec3 p=ro+rd*t;vec2 e=vec2(1.,-1.)*.0015;
  vec3 n=normalize(e.xyy*scene(p+e.xyy)+e.yyx*scene(p+e.yyx)+e.yxy*scene(p+e.yxy)+e.xxx*scene(p+e.xxx));
  float ao=clamp(scene(p+n*.09)/.09,0.,1.);
  vec3 l=pose(p);float m=map(l).y;
  if(m<.5){vec2 g=l.xy*9.+vec2(mod(floor(l.y*9.),2.)*.5,0.),f=fract(g)-.5;n=normalize(n+vec3(f*smoothstep(.5,0.,length(f))*.8,0.));}
  if(m>1.5&&m<2.5){vec2 g=vec2(l.x+l.z,l.y)*13.;g.x+=mod(floor(g.y),2.)*.5;vec2 f=fract(g)-vec2(.5,.9);n=normalize(n+vec3(f*smoothstep(.75,.35,length(f))*.34,0.));}
  vec3 r=reflect(rd,n);float s=studio(r),fr=pow(1.-max(n.z,0.),3.),key=max(dot(r,normalize(vec3(.35,.75,.6))),0.);
  bool dyed=m<.5||(m>1.5&&m<2.5)||m>4.5&&m<5.5;vec3 tint=vec3(.86,.87,.9),shift=foil(hue+n.x*.55+n.y*.38+l.y*.16+spin*.05);
  if(dyed){vec4 c=coat(l);tint=mix(c.rgb,c.rgb*shift*1.35,c.a);}
  if(m>2.5&&m<3.5){col=vec3(.03)+s*.10+pow(key,60.)*.9;}
  else if(m>3.5&&m<4.5){col=vec3(.93,.92,.89)*(.34+.62*clamp(s,0.,1.1))+pow(key,60.)*.4;}
  else if(m>4.5&&m<5.5){
   col=mix(tint,vec3(1.,.93,.95),.2)*(.36+.52*s)+fr*.55*tint+pow(key,34.)*.7;
   SOFT
  }
  else if(m>5.5){float k=.5+.5*sin(l.y*90.+sin(l.x*40.)*.6);col=vec3(.66,.68,.73)*(s*.86+.16+.03*k)+fr*.2+pow(key,14.)*.35;}
  else if(dyed){col=tint*((m<.5?.82:.5)+(m<.5?.42:.6)*s)+fr*(.22+.3*shift)+pow(key,60.)*.95+pow(key,9.)*.13;}
  else{col=tint*(s+.13)+fr*.35*tint+pow(key,42.)*.8;}
  col*=.45+.55*ao;col=col/(1.+col*.18);alpha=1.;
 }else{alpha=clamp(1.-near/px,0.,1.);col=vec3(.45)*alpha;}
 gl_FragColor=vec4(col,alpha);
}`;
// Сквозь силикон видно крючок: идём по лучу дальше и ищем его внутри.
const SEE=`float q=0.,m2=1.;for(int i=0;i<14;i++){float d=inner(pose(p+rd*q));m2=min(m2,d);q+=max(d,.02);if(q>.55)break;}col=mix(col,vec3(.16,.15,.2),.62*smoothstep(.016,.0,m2));`;
const VERT="attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
type Program={program:WebGLProgram;shaders:WebGLShader[];ready:boolean;failed:boolean;u:Record<string,WebGLUniformLocation|null>};
export type Pose={spin:number;tilt:number;blade:number};
let canvas:HTMLCanvasElement|null=null,gl:WebGLRenderingContext|null=null,parallel:{COMPLETION_STATUS_KHR:number}|null=null;
let supported:boolean|null=null;
const programs=new Map<Kind,Program>();
function boot(){
 if(supported!==null)return supported;
 canvas=document.createElement("canvas");canvas.width=canvas.height=16;
 gl=canvas.getContext("webgl",{alpha:true,premultipliedAlpha:true,antialias:false});
 if(!gl)return supported=false;
 parallel=gl.getExtension("KHR_parallel_shader_compile");
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
 canvas.addEventListener("webglcontextlost",()=>{supported=false});
 return supported=true;
}
function prepare(kind:Kind):Program{
 const known=programs.get(kind);if(known)return known;
 const g=gl!,program=g.createProgram()!;
 const source=HEAD+SHAPES[kind].map+(SHAPES[kind].coat||"vec4 coat(vec3 p){return vec4(.86,.87,.9,0.);}")+TAIL.replace("SOFT",kind==="soft"?SEE:"");
 const shaders=([[g.VERTEX_SHADER,VERT],[g.FRAGMENT_SHADER,source]] as const).map(([type,text])=>{const s=g.createShader(type)!;g.shaderSource(s,text);g.compileShader(s);g.attachShader(program,s);return s});
 g.bindAttribLocation(program,0,"p");g.linkProgram(program);
 const entry:Program={program,shaders,ready:false,failed:false,u:{}};programs.set(kind,entry);return entry;
}
/** Готова ли форма. Сборка шейдера идёт в фоне и не тормозит страницу. */
export function status(kind:Kind):"ready"|"wait"|"off"{
 if(!boot())return "off";
 const e=prepare(kind),g=gl!;
 if(e.failed)return "off";if(e.ready)return "ready";
 if(parallel&&!g.getProgramParameter(e.program,parallel.COMPLETION_STATUS_KHR))return "wait";
 if(!g.getProgramParameter(e.program,g.LINK_STATUS)){e.failed=true;console.error("Снасть "+kind+": "+g.getShaderInfoLog(e.shaders[1]));return "off"}
 for(const name of ["res","unit","spin","tilt","blade","hue"])e.u[name]=g.getUniformLocation(e.program,name);
 e.ready=true;return "ready";
}
/** Рисует снасть в target. unit — пикселей холста на единицу формы. */
export function paint(target:CanvasRenderingContext2D,kind:Kind,pose:Pose,unit:number){
 if(status(kind)!=="ready")return false;
 const g=gl!,c=canvas!,e=programs.get(kind)!,shape=SHAPES[kind],w=target.canvas.width,h=target.canvas.height;
 if(c.width<w||c.height<h){c.width=Math.max(c.width,w);c.height=Math.max(c.height,h)}
 g.viewport(0,0,w,h);g.useProgram(e.program);
 g.uniform2f(e.u.res,w,h);g.uniform1f(e.u.unit,unit);g.uniform1f(e.u.spin,pose.spin);g.uniform1f(e.u.tilt,pose.tilt);g.uniform1f(e.u.blade,pose.blade);g.uniform1f(e.u.hue,shape.hue);
 g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);g.drawArrays(g.TRIANGLES,0,3);
 target.clearRect(0,0,w,h);target.drawImage(c,0,c.height-h,w,h,0,0,w,h);
 return true;
}
