/*
 * Куда упадёт взгляд. Рисуем как карту глубин: линии одного уровня и лёгкий голубой тон.
 * Сам снимок не темнеет, текст под линиями остаётся читаемым.
 */
const LEVELS=[.22,.45,.7],LINE=[13,92,116],TINT=[64,190,214];
/** Карта приходит с сервера картинкой: сила внимания лежит в прозрачности (см. heatmap_png). */
function field(map:HTMLImageElement,w:number,h:number){
 const small=document.createElement("canvas"),k=Math.min(1,150/map.naturalWidth);small.width=Math.max(8,Math.round(map.naturalWidth*k));small.height=Math.max(8,Math.round(map.naturalHeight*k));
 const s=small.getContext("2d",{willReadFrequently:true})!;s.imageSmoothingQuality="high";s.filter="blur(4px)";s.drawImage(map,0,0,small.width,small.height);
 const data=s.getImageData(0,0,small.width,small.height).data,sw=small.width,sh=small.height,z=new Float32Array(sw*sh);
 for(let i=0;i<z.length;i++)z[i]=Math.min(1,(data[i*4+3]/175)**(1/.65));
 const at=(x:number,y:number)=>z[Math.max(0,Math.min(sh-1,y))*sw+Math.max(0,Math.min(sw-1,x))],soft=(t:number)=>t*t*(3-2*t);
 return (x:number,y:number)=>{const u=(x+.5)/w*sw-.5,v=(y+.5)/h*sh-.5,i=Math.floor(u),j=Math.floor(v),a=soft(u-i),b=soft(v-j);return (at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b};
}
export function attentionMap(map:HTMLImageElement,width:number,height:number):HTMLCanvasElement{
 const w=Math.min(1100,width),h=Math.round(height*w/width),out=document.createElement("canvas");out.width=w;out.height=h;
 const ctx=out.getContext("2d")!,image=ctx.createImageData(w,h),px=image.data,read=field(map,w,h),z=new Float32Array(w*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)z[y*w+x]=read(x,y);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,v=z[i],slope=Math.hypot(z[i+(x<w-1?1:0)]-v,z[i+(y<h-1?w:0)]-v)+1e-5;let band=0,line=0;
  for(const l of LEVELS){if(v>=l)band++;const d=Math.abs(v-l)/slope;if(d<1.3)line=Math.max(line,Math.min(1,1.6-d))}
  const tone=band/LEVELS.length*.34,a=line*.6+tone*(1-line*.6),o=i*4;
  for(let c=0;c<3;c++)px[o+c]=(LINE[c]*line*.6+TINT[c]*tone*(1-line*.6))/(a||1);
  px[o+3]=a*255;
 }
 ctx.putImageData(image,0,0);return out;
}
