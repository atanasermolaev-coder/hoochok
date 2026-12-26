/*
 * Снасти: формы для общего фрагментного шейдера (см. engine.ts).
 * Каждая форма задаёт map(p) → (расстояние, материал). Кольцо для лески всегда в точке (0,1,0).
 * Материалы: 0 чеканная пластина, 1 сталь, 2 крашеный корпус, 3 чёрный лак, 4 белый лак, 5 силикон, 6 свинец.
 * coat(p) раскрашивает материалы 0, 2 и 5: цвет в точке p и доля фольги под краской.
 */
export type Kind="devil"|"popper"|"wobbler"|"balance"|"spoon"|"spinner"|"jig"|"soft"|"sabiki"|"hook"|"sinker"|"trap";
type Shape={
 /** Размер кадра в единицах формы: ширина и высота от кольца вниз. */
 frame:[number,number];
 /** Поворот в покое и сдвиг цвета фольги. */
 rest:number;hue:number;
 map:string;coat?:string;
};
const RING="ring(p-vec3(0.,1.,0.),.085,.02)";
export const SHAPES:Record<Kind,Shape>={
 spoon:{frame:[1.36,3.24],rest:.62,hue:0,map:`
float plate(vec3 p){
 p.z+=.20*p.y*p.y-.07*sin(p.y*2.6);
 vec3 r=vec3(mix(.53,.27,smoothstep(-.75,1.,p.y)),1.02,.06);
 float a=length(p/r),b=length(p/(r*r));return a*(a-1.)/b*.75;}
vec2 map(vec3 p){
 p.y+=.09;
 vec2 d=vec2(plate(p-vec3(0.,0.,.2)),0.);
 d=U(d,vec2(min(ring(p-vec3(0.,1.09,0.),.085,.02),ring((p-vec3(0.,-1.09,0.)).zyx,.085,.02)),1.));
 return U(d,vec2(jhook((p-vec3(0.,-1.18,0.)).zyx,.54,.25,.026),1.));}`,coat:`vec4 coat(vec3 p){float t=smoothstep(-.03,.03,p.y+p.x*.55-.42);vec3 c=mix(vec3(1.,.76,.16),vec3(1.,.27,.18),t);return vec4(c,.08);}`},
 spinner:{frame:[1.4,2.72],rest:.35,hue:.3,map:`
vec2 map(vec3 p){
 vec2 d=vec2(min(${RING},seg(p,vec3(0.,.92,0.),vec3(0.,-.92,0.),.017)),1.);
 d=U(d,vec2(length(vec2(length(p.xz)-.045,p.y-.68))-.016,1.));
 vec3 q=p;q.xz=rot(blade)*q.xz;q.y-=.68;
 vec3 b=vec3(q.z,-(q.x*.42-q.y*.907),q.x*.907+q.y*.42);
 b.y+=.5;b.z+=.55*b.x*b.x+.22*b.y*b.y-.05;
 d=U(d,vec2(ell(b,vec3(mix(.3,.17,smoothstep(-.3,.5,b.y)),.5,.04))*.7,0.));
 d=U(d,vec2(length(p-vec3(0.,.52,0.))-.085,2.));
 float R=mix(.075,.125,smoothstep(-.6,.35,p.y))+.012*sin(p.y*46.);
 d=U(d,vec2(bar(p,R,.42,-.62)*.8,p.y>.1||p.y<-.28?1.:3.));
 d=U(d,vec2(ring(p-vec3(0.,-.99,0.),.075,.018),1.));
 return U(d,vec2(treble(p-vec3(0.,-1.05,0.),.32,.18,.022),1.));}`,coat:`vec4 coat(vec3 p){vec2 g=vec2(atan(p.x,p.z)*2.2,p.y*7.);g.x+=mod(floor(g.y),2.)*.5;float d=smoothstep(.2,.26,length(fract(g)-.5));return vec4(mix(vec3(.12,.07,.05),vec3(1.,.5,.1),d),.2);}`},
 jig:{frame:[1.06,1.56],rest:.3,hue:.55,map:`
vec2 map(vec3 p){
 vec2 d=vec2(ring(p-vec3(0.,1.,0.),.07,.018),1.);
 vec3 q=p-vec3(0.,.6,0.);q.xy=rot(.16)*q.xy;
 d=U(d,vec2(ell(q,vec3(mix(.29,.2,smoothstep(-.2,.34,q.y)),.35,.27)),2.));
 d=U(d,vec2(length(p-vec3(.1,.68,.23))-.055,3.));
 return U(d,vec2(jhook(p-vec3(-.03,.34,0.),.44,.21,.024),1.));}`,coat:`vec4 coat(vec3 p){return vec4(mix(vec3(.1,.72,.42),vec3(.62,1.,.66),smoothstep(.35,.95,p.y+p.z*.35)),.3);}`},
 popper:{frame:[1.2,2.5],rest:.3,hue:.8,map:`
vec2 map(vec3 p){
 vec2 d=vec2(min(${RING},seg(p,vec3(0.,.92,0.),vec3(0.,.6,0.),.02)),1.);
 float R=.075+.255*smoothstep(-.66,.42,p.y)-.03*smoothstep(.5,.86,p.y);
 float b=bar(p,R,.86,-.62)*.8;
 b=max(b,-(length(p-vec3(0.,1.0,.13))-.33));
 d=U(d,vec2(b,length(p-vec3(0.,1.0,.13))<.345?4.:2.));
 vec3 e=vec3(abs(p.x)-.215,p.y-.36,p.z-.17);
 d=U(d,vec2(length(e)-.095,4.));
 d=U(d,vec2(length(e-vec3(.03,0.,.03))-.07,3.));
 d=U(d,vec2(ring((p-vec3(0.,.02,.27)).zyx,.05,.016),1.));
 d=U(d,vec2(treble(p-vec3(0.,-.03,.3),.2,.12,.018),1.));
 d=U(d,vec2(ring(p-vec3(0.,-.69,0.),.06,.017),1.));
 return U(d,vec2(treble(p-vec3(0.,-.74,0.),.3,.17,.022),1.));}`,coat:`vec4 coat(vec3 p){vec3 c=mix(vec3(1.,.95,.95),vec3(1.,.34,.64),smoothstep(-.42,.3,p.y+.12*sin(p.x*9.)));vec2 g=vec2(atan(p.x,p.z)*2.6,p.y*6.2);g.x+=mod(floor(g.y),2.)*.5;float d=smoothstep(.17,.22,length(fract(g)-.5));return vec4(mix(vec3(.3,.04,.2),c,d),.22);}`},
 wobbler:{frame:[1.5,2.42],rest:.25,hue:.12,map:`
vec2 map(vec3 p){
 vec2 d=vec2(min(${RING},seg(p,vec3(0.,.92,0.),vec3(0.,.8,0.),.02)),1.);
 float u=(p.y+.02)/.9,R=.36*pow(max(0.,1.-u*u),.62)*(1.-.22*u);
 float cx=.05-.05*u;
 float b=(length(vec2(p.x-cx,p.z/.56))-R)*.5;
 b=max(b,abs(p.y+.02)-.9);
 d=U(d,vec2(b,2.));
 vec3 f=p-vec3(.02,-1.02,0.);
 d=U(d,vec2(max(ell(f,vec3(.27*(1.-.6*smoothstep(-.2,.2,f.y)),.23,.03)),-(length(f.xy-vec2(0.,-.36))-.2)),2.));
 vec3 l=p-vec3(.25,.86,0.);l.xy=rot(.75)*l.xy;
 d=U(d,vec2(ell(l,vec3(.21,.022,.16)),1.));
 vec3 e=vec3(p.x+.02,p.y-.5,abs(p.z)-.135);
 d=U(d,vec2(length(e)-.08,4.));
 d=U(d,vec2(length(e-vec3(0.,0.,.035))-.057,3.));
 d=U(d,vec2(treble(p-vec3(.43,.1,0.),.2,.13,.019),1.));
 return U(d,vec2(treble(p-vec3(.24,-.52,0.),.2,.13,.019),1.));}`,coat:`vec4 coat(vec3 p){float b=p.x+.06*p.y;vec3 c=mix(vec3(.16,.62,.2),vec3(.84,.96,.2),smoothstep(-.26,-.04,b));c=mix(c,vec3(1.,.52,.12),smoothstep(.1,.27,b));float s=smoothstep(.45,.72,sin(p.y*17.+b*5.+.5*sin(p.y*6.)))*smoothstep(.12,-.06,b);return vec4(mix(c,vec3(.06,.1,.05),s*.92),.2);}`},
 balance:{frame:[2.5,1.5],rest:.28,hue:.42,map:`
vec2 map(vec3 p){
 vec2 d=vec2(min(${RING},seg(p,vec3(0.,.92,0.),vec3(0.,.7,0.),.02)),1.);
 float u=p.x/.8,R=.215*pow(max(0.,1.-u*u),.6)*(1.+.22*u);
 float b=(length(vec2(p.y-.55,p.z*1.2))-R)*.7;
 d=U(d,vec2(max(b,abs(p.x)-.8),2.));
 vec3 e=vec3(p.x-.5,p.y-.6,abs(p.z)-.115);
 d=U(d,vec2(length(e)-.055,4.));d=U(d,vec2(length(e-vec3(0.,0.,.025))-.038,3.));
 vec3 q=vec3(abs(p.x),p.yz);
 float h=seg(q,vec3(.7,.55,0.),vec3(.95,.5,0.),.023);
 h=min(h,arc(q-vec3(.95,.69,0.),.19,.023,-1.571,.55));
 h=min(h,tap(q,vec3(1.112,.789,0.),vec3(1.0,.95,0.),.023,.004));
 h=min(h,tap(q,vec3(1.03,.9,0.),vec3(1.01,.78,0.),.012,.003));
 d=U(d,vec2(h,1.));
 vec3 f=p-vec3(-.82,.66,0.);f.xy=rot(-.5)*f.xy;
 d=U(d,vec2(ell(f,vec3(.2,.085,.02)),2.));
 d=U(d,vec2(ring(p-vec3(0.,.29,0.),.05,.016),1.));
 return U(d,vec2(treble(p-vec3(0.,.24,0.),.22,.15,.021),1.));}`,coat:`vec4 coat(vec3 p){float h=p.y-.55;vec3 c=mix(vec3(.96,.98,1.),vec3(.16,.5,1.),smoothstep(-.06,.07,h));float s=smoothstep(.5,.8,sin(p.x*21.+h*7.))*smoothstep(.0,.1,h);return vec4(mix(c,vec3(.03,.1,.3),s*.85),.26);}`},
 devil:{frame:[1.6,2.12],rest:.32,hue:.62,map:`
vec2 map(vec3 p){
 vec2 d=vec2(${RING},1.);
 float a=atan(p.z,p.x),s=1.0472;a=mod(a+s*.5,s)-s*.5;
 float c=length(p.xz),r=mix(c,c*cos(a),.75),t=clamp((.9-p.y)/1.3,0.,1.);
 float R=.045+.2*pow(t,1.15)*sqrt(max(0.,1.-pow(max(0.,(t-.62)/.38),3.)));
 d=U(d,vec2(max(r-R,abs(p.y-.25)-.655)*.72,2.));
 vec3 e=vec3(abs(p.x)-.085,p.y+.02,p.z-.2);
 d=U(d,vec2(length(e)-.06,4.));d=U(d,vec2(length(e-vec3(0.,0.,.025))-.042,3.));
 vec3 q=tri(p)-vec3(.31,-.36,0.);
 float h=min(arc(q,.31,.025,-3.14,.3),length(q+vec3(.31,0.,0.))-.025);
 h=min(h,tap(q,vec3(.296,.092,0.),vec3(.2,.3,0.),.025,.004));
 h=min(h,tap(q,vec3(.23,.235,0.),vec3(.2,.12,0.),.013,.003));
 d=U(d,vec2(h,1.));
 return U(d,vec2(length(q-vec3(.0,-.31,0.))-.082,2.));}`,coat:`vec4 coat(vec3 p){vec3 c=mix(vec3(1.,.27,.2),vec3(.1,.05,.06),smoothstep(.36,.6,p.y));return vec4(c,.18);}`},
 soft:{frame:[1.36,2.3],rest:-.35,hue:.9,map:`
float inner(vec3 p){return jhook(p-vec3(-.02,.62,0.),.74,.25,.026);}
vec2 map(vec3 p){
 vec2 d=vec2(${RING},1.);
 d=U(d,vec2(length(p-vec3(0.,.76,0.))-.17,6.));
 float cx=.06*sin(p.y*2.4+.6);
 float R=.25*smoothstep(-1.2,-.05,p.y)*(1.-.3*smoothstep(.1,.66,p.y));
 R*=1.+.075*sin(p.y*36.)*smoothstep(-.95,-.6,p.y);
 float b=bar(p-vec3(cx,0.,0.),R,.63,-.86)*.75;
 vec3 f=p-vec3(.1,-.95,0.);f.xy=rot(.22)*f.xy;
 b=smin(b,ell(f,vec3(.26,.06,.17)),.1);
 d=U(d,vec2(b,5.));
 return U(d,vec2(inner(p),1.));}`,coat:`vec4 coat(vec3 p){vec3 c=mix(vec3(.5,.36,.98),vec3(.78,.62,1.),smoothstep(-.9,.5,p.y));return vec4(c,.3);}`},
 sabiki:{frame:[1.2,2.76],rest:.3,hue:.35,map:`
vec2 map(vec3 p){
 vec2 d=vec2(min(${RING},seg(p,vec3(0.,.92,0.),vec3(0.,-1.22,0.),.014)),1.);
 for(int i=0;i<4;i++){
  vec3 q=p-vec3(0.,.62-.43*float(i),0.);if(mod(float(i),2.)>.5)q.x=-q.x;
  d=U(d,vec2(length(q)-.036,1.));
  d=U(d,vec2(tap(q,vec3(0.),vec3(.25,-.07,0.),.014,.012),1.));
  vec3 h=q-vec3(.25,-.09,0.);
  d=U(d,vec2(ell(h-vec3(0.,-.04,0.),vec3(.072,.1,.072)),2.));
  d=U(d,vec2(jhook(h,.29,.09,.016),1.));
 }
 return U(d,vec2(ell(p-vec3(0.,-1.41,0.),vec3(.125,.22,.125)),6.));}`,coat:`vec4 coat(vec3 p){return vec4(mix(vec3(.1,.62,.72),vec3(.45,.95,1.),smoothstep(-.06,.06,fract((p.y+.3)/.43)-.5)),.3);}`},
 hook:{frame:[1.72,2.04],rest:-.38,hue:0,map:`
vec2 map(vec3 p){
 float d=ring(p-vec3(0.,1.,0.),.085,.03);
 d=min(d,seg(p,vec3(0.,.9,0.),vec3(0.,-.42,0.),.042));
 d=min(d,arc(p-vec3(.36,-.42,0.),.36,.042,-3.1415,0.));
 d=min(d,length(p-vec3(0.,-.42,0.))-.042);
 d=min(d,tap(p,vec3(.72,-.42,0.),vec3(.69,.13,0.),.042,.006));
 d=min(d,tap(p,vec3(.7,-.06,0.),vec3(.54,-.24,0.),.02,.004));
 return vec2(d,1.);}`},
 sinker:{frame:[.9,1.98],rest:.35,hue:0,map:`
vec2 map(vec3 p){
 vec2 d=vec2(${RING},1.);
 float r=length(p.xz),t=clamp((.88-p.y)/1.7,0.,1.),R=.12+.235*pow(t,.8);
 R-=.012*smoothstep(.05,.02,abs(p.y-.62))+.012*smoothstep(.05,.02,abs(p.y+.5));
 vec2 q=vec2(r-R+.06,abs(p.y-.03)-.85+.06);
 float b=(length(max(q,0.))+min(max(q.x,q.y),0.)-.06)*.8;
 return U(d,vec2(b,6.));}`},
 trap:{frame:[1.24,2.76],rest:.12,hue:0,map:`
float rib(vec2 p,vec2 a,vec2 b,float t,float w){vec2 q=p-a,d=b-a;return length(vec3(q-d*clamp(dot(q,d)/dot(d,d),0.,1.),t))-w;}
vec2 map(vec3 p){
 float d=${RING};
 float s=.5236,a=mod(atan(p.z,p.x)+s*.5,s)-s*.5,r=length(p.xz),t=r*sin(a),x=r*cos(a);
 vec2 q=vec2(x,p.y);
 d=min(d,rib(q,vec2(.03,.92),vec2(.5,.42),t,.013));
 d=min(d,rib(q,vec2(.5,.42),vec2(.5,-1.5),t,.013));
 d=min(d,rib(q,vec2(.5,-1.5),vec2(.12,-.62),t,.011));
 float y=clamp(floor((p.y+1.5)/.384+.5),0.,5.)*.384-1.5;
 d=min(d,length(vec2(r-.5,p.y-y))-(y<-1.45||y>.4?.026:.015));
 d=min(d,length(vec2(r-.12,p.y+.62))-.018);
 d=min(d,length(vec2(r-.31,p.y+1.06))-.012);
 return vec2(d*.9,1.);}`},
};
