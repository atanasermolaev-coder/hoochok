/*
 * Куда упадёт взгляд: тепловая карта поверх снимка.
 * Снимок становится серым, поэтому цвет на нём значит только одно: чем краснее, тем раньше туда посмотрят.
 * На светлом фоне краску умножаем, на тёмном прибавляем: буквы читаются и там и там, ничего не темнеет.
 */
/** Место на шкале от 0 до 1, цвет и сила краски. Светлота меняется в одну сторону, поэтому шкала понятна и без различения цветов. */
type Stop=[at:number,r:number,g:number,b:number,power:number];
const ON_LIGHT:Stop[]=[[0,255,240,170,0],[.12,255,236,140,.1],[.34,255,212,70,.6],[.56,255,156,40,.76],[.78,240,82,26,.86],[1,196,10,36,.9]];
const ON_DARK:Stop[]=[[0,255,200,60,0],[.12,255,200,60,.05],[.34,255,186,50,.27],[.56,255,140,40,.52],[.78,255,92,40,.8],[1,255,62,56,.98]];
/** Та же шкала для подписи: слева то, что заметят позже, справа то, что увидят сразу. */
export const HEAT_SCALE="linear-gradient(90deg,#fff3c4,#ffdf83 28%,#ffb163 52%,#f36c43 76%,#ca2239)";
const mix=(a:number,b:number,t:number)=>a+(b-a)*t,smooth=(t:number)=>{const x=Math.max(0,Math.min(1,t));return x*x*(3-2*x)};
function ramp(stops:Stop[]){
 const out=new Float32Array(256*4);
 for(let i=0;i<256;i++){
  const z=i/255,n=Math.max(1,stops.findIndex(s=>s[0]>=z)),a=stops[n-1],b=stops[n],t=(z-a[0])/(b[0]-a[0]),power=mix(a[4],b[4],t);
  for(let c=0;c<3;c++)out[i*4+c]=mix(a[c+1],b[c+1],t)/255;out[i*4+3]=power;
 }
 return out;
}
type Grid={w:number;h:number;v:Float32Array};
/** Картинка, ужатая до клеток: по одному числу на клетку. */
function grid(image:CanvasImageSource,wide:number,high:number,cells:number,blur:number,read:(px:Uint8ClampedArray,i:number)=>number):Grid{
 const w=Math.max(8,Math.min(cells,wide)),h=Math.max(8,Math.round(high*w/wide)),c=document.createElement("canvas");c.width=w;c.height=h;
 const ctx=c.getContext("2d",{willReadFrequently:true})!;ctx.imageSmoothingQuality="high";ctx.filter=`blur(${blur}px)`;ctx.drawImage(image,0,0,w,h);
 const px=ctx.getImageData(0,0,w,h).data,v=new Float32Array(w*h);for(let i=0;i<v.length;i++)v[i]=read(px,i*4);return {w,h,v};
}
/** Плавные значения между клетками, по одной строке снимка за раз. */
function smoother({w,h,v}:Grid,width:number,height:number){
 const line=new Float32Array(w),row=new Float32Array(width),left=new Uint16Array(width),right=new Uint16Array(width),part=new Float32Array(width),inside=(i:number,n:number)=>Math.max(0,Math.min(n-1,i));
 for(let x=0;x<width;x++){const p=(x+.5)/width*w-.5,i=Math.floor(p);left[x]=inside(i,w);right[x]=inside(i+1,w);part[x]=smooth(p-i)}
 return (y:number)=>{
  const q=(y+.5)/height*h-.5,j=Math.floor(q),b=smooth(q-j),up=inside(j,h)*w,down=inside(j+1,h)*w;
  for(let i=0;i<w;i++)line[i]=mix(v[up+i],v[down+i],b);
  for(let x=0;x<width;x++)row[x]=mix(line[left[x]],line[right[x]],part[x]);
  return row;
 };
}
/** Шкала по доле внимания: на верхнюю пятую часть шкалы приходится пятая часть всего внимания, поэтому горячее пятно есть и на странице со сплошным текстом. */
function byShare(g:Grid):Grid{
 const bins=new Float64Array(1024);let top=0,all=0;for(const x of g.v)top=Math.max(top,x);if(!top)return g;
 for(const x of g.v){bins[Math.min(1023,Math.floor(x/top*1023))]+=x;all+=x}
 for(let i=1;i<1024;i++)bins[i]+=bins[i-1];
 return {...g,v:g.v.map(x=>bins[Math.min(1023,Math.floor(x/top*1023))]/all)};
}
/** Снимок с нарисованной картой. shot: сам снимок, map: карта с сервера, где сила внимания лежит в прозрачности (см. heatmap_png). */
export function heatPicture(shot:HTMLImageElement,map:HTMLImageElement,limit=2400):HTMLCanvasElement{
 const w=Math.min(limit,shot.naturalWidth),h=Math.round(shot.naturalHeight*w/shot.naturalWidth),out=document.createElement("canvas");out.width=w;out.height=h;
 const ctx=out.getContext("2d",{willReadFrequently:true})!;ctx.fillStyle="#fff";ctx.fillRect(0,0,w,h);ctx.drawImage(shot,0,0,w,h);
 const picture=ctx.getImageData(0,0,w,h),px=picture.data,gray=(p:Uint8ClampedArray,i:number)=>(p[i]*.299+p[i+1]*.587+p[i+2]*.114)/255;
 const heat=smoother(byShare(grid(map,map.naturalWidth,map.naturalHeight,160,2.5,(p,i)=>(p[i+3]/175)**(1/.65))),w,h),around=smoother(grid(out,w,h,120,2,gray),w,h);
 const light=ramp(ON_LIGHT),dark=ramp(ON_DARK);
 for(let y=0,i=0;y<h;y++){
  const hot=heat(y),near=around(y);
  for(let x=0;x<w;x++,i+=4){
   const base=gray(px,i),n=Math.round(hot[x]*255)*4,day=smooth((near[x]-.28)/.3),a=light[n+3],b=dark[n+3];
   for(let c=0;c<3;c++)px[i+c]=255*(day*base*(1-a+a*light[n+c])+(1-day)*(1-(1-base)*(1-b*dark[n+c])));
  }
 }
 ctx.putImageData(picture,0,0);return out;
}
