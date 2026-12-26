import React,{useState} from "react";
import {Hunt} from "../game/hunt";
import {SCENES} from "../game/scenes";
export function Game(){
 const [at,setAt]=useState(0),scene=SCENES[at],next=SCENES[at+1];
 const open=(i:number)=>{setAt(i);scrollTo({top:0,behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth"})};
 return <>
  <header className="title game-title"><div><h1>Найдите уловки сами</h1><p>Нажимайте на всё, что подталкивает вас решить не думая.</p></div>
   <div className="switch" role="group" aria-label="Страница">{SCENES.map((s,i)=><button key={s.key} aria-pressed={i===at} onClick={()=>setAt(i)}>{s.title}</button>)}</div></header>
  <Hunt key={scene.key} scene={scene} after={next?<button className="primary" onClick={()=>open(at+1)}>Дальше: {next.title.toLowerCase()}</button>:<button className="primary" onClick={()=>open(0)}>Вернуться к магазину</button>}/>
  <p className="fine">Магазин, новости и кинотеатр вымышлены. Похожие фразы исследователи собрали <a href="https://arxiv.org/abs/1907.07032" target="_blank" rel="noreferrer">на 11 тысячах сайтов</a>.</p>
 </>;
}
