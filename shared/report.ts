import type {Scan} from "./contracts";
import {pct,plural,trickOf} from "./tricks";
/*
 * Разбор снимка одной картинкой: сам снимок с рамками, под ним список уловок.
 * Рисуем прямо в браузере, на сервер для этого ничего не отправляем.
 */
const FACE='"Geologica Variable",Geologica,"Segoe UI",Arial,sans-serif',WIDE=1400,PAD=60,INK="#f3f2ef",SUB="#a5a5ac",DARK="#141416";
const font=(weight:number,size:number)=>`${weight} ${size}px ${FACE}`;
function wrap(c:CanvasRenderingContext2D,text:string,width:number,most:number){
 const out:string[]=[];let line="";
 for(const word of text.split(/\s+/)){
  const next=line?line+" "+word:word;if(!line||c.measureText(next).width<=width){line=next;continue}
  if(out.length===most-1){out.push(line+"…");return out}
  out.push(line);line=word;
 }
 return [...out,line];
}
/** where: откуда снимок, например «на ozon.ru». */
export async function reportPicture(shot:HTMLImageElement,scan:Scan,where=""):Promise<Blob>{
 await Promise.all([document.fonts.load(font(500,48),"Ку"),document.fonts.load(font(400,28),"Ку")]).catch(()=>{});
 const found=scan.blocks.filter(b=>b.techniques.length).sort((a,b)=>b.contribution-a.contribution),n=found.length;
 const canvas=document.createElement("canvas"),c=canvas.getContext("2d")!,inner=WIDE-PAD*2;
 // Высокий снимок с телефона не растягиваем на всю ширину, иначе картинка выйдет на несколько экранов.
 const k=Math.min(inner/scan.width,1500/scan.height),w=Math.round(scan.width*k),h=Math.round(scan.height*k),left=PAD+Math.round((inner-w)/2),top=PAD+150;
 c.font=font(400,30);const rows=found.slice(0,12).map(b=>({b,text:wrap(c,b.text.replace(/\s+/g," ").slice(0,300),inner-70,3)}));
 canvas.width=WIDE;canvas.height=top+h+56+rows.reduce((sum,r)=>sum+r.text.length*42+58,0)+(n>12?50:0)+96;
 c.fillStyle=DARK;c.fillRect(0,0,WIDE,canvas.height);c.textBaseline="alphabetic";
 c.fillStyle=INK;c.font=font(500,52);c.fillText((n?`${n} ${plural(n,"уловка","уловки","уловок")}`:"Уловок не нашлось")+(where?" "+where:""),PAD,PAD+50,inner);
 c.fillStyle=SUB;c.font=font(400,28);c.fillText(n?`Забирают ${pct(found.reduce((sum,b)=>sum+b.attention,0))} внимания. Индекс давления ${scan.awmi.toFixed(2).replace(".",",")} из 1.`:"Крючок знает не все приёмы и мог что-то пропустить.",PAD,PAD+100,inner);
 c.save();c.beginPath();c.roundRect(left,top,w,h,16);c.clip();c.drawImage(shot,left,top,w,h);c.restore();
 const number=(x:number,y:number,i:number,color:string)=>{
  c.fillStyle=DARK;c.beginPath();c.arc(x,y,21,0,7);c.fill();c.fillStyle=color;c.beginPath();c.arc(x,y,19,0,7);c.fill();
  c.fillStyle=DARK;c.font=font(600,21);c.textAlign="center";c.fillText(String(i+1),x,y+7.5);c.textAlign="left";
 };
 const colorOf=(code?:string)=>trickOf(code||"")?.color||"#e4e4e8";
 found.forEach(b=>{
  const [x,y,r,d]=b.bbox,box=[left+x*k-7,top+y*k-7,(r-x)*k+14,(d-y)*k+14] as const;
  c.lineWidth=8;c.strokeStyle="rgb(20 20 22/.55)";c.beginPath();c.roundRect(...box,9);c.stroke();c.lineWidth=5;c.strokeStyle=colorOf(b.techniques[0].code);c.beginPath();c.roundRect(...box,9);c.stroke();
 });
 found.forEach((b,i)=>number(Math.max(left+22,left+b.bbox[0]*k-8),Math.max(top+22,top+b.bbox[1]*k-8),i,colorOf(b.techniques[0].code)));
 let y=top+h+76;
 rows.forEach(({b,text},i)=>{
  number(PAD+20,y-10,i,colorOf(b.techniques[0].code));c.fillStyle=INK;c.font=font(400,30);for(const line of text){c.fillText(line,PAD+64,y);y+=42}
  c.fillStyle=SUB;c.font=font(400,25);c.fillText(b.techniques.map(t=>trickOf(t.code)?.name||t.name).join(", "),PAD+64,y-4);y+=58;
 });
 c.fillStyle=SUB;c.font=font(400,25);if(n>12){c.fillText(`И ещё ${n-12}`,PAD+64,y);y+=50}
 c.fillText(`Проверено Крючком ${new Date(scan.completedAt||Date.now()).toLocaleDateString("ru-RU",{day:"numeric",month:"long",year:"numeric"}).replace(" г.","")}. Оценка по одному снимку, правдивость слов не проверялась.`,PAD,canvas.height-PAD,inner);
 return new Promise((ok,no)=>canvas.toBlob(b=>b?ok(b):no(Error("Картинка не получилась. Попробуйте ещё раз.")),"image/png"));
}
export function saveFile(data:Blob,name:string){
 const a=document.createElement("a"),url=URL.createObjectURL(data);a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
export const fileDate=(date?:string)=>(date?new Date(date):new Date()).toLocaleDateString("sv-SE");
