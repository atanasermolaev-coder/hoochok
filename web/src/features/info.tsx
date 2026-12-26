import React,{useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {api} from "../api";
import {dec,paint,Tag} from "../components/ui";
import {Hang} from "../tackle/tackle";
import {href} from "../router";
import {LAYOUT_TRICKS,TRICKS} from "../../../shared/tricks";

/** Индекс руками: внимание умножается на силу уловки. */
function Calculator(){
 const [seen,setSeen]=useState(40),[force,setForce]=useState(85),value=seen*force/10000;
 return <section className="calc">
  <div>
   <h2>Что такое индекс давления</h2>
   <p>Для снимка экрана Крючок считает, сколько внимания забирает каждая надпись, и умножает на силу уловки. Сумма и есть индекс, от 0 до 1. Подвигайте ползунки:</p>
   <label className="range">Сколько внимания забирает надпись<b>{seen}%</b><input type="range" min="0" max="100" value={seen} style={{"--at":seen+"%"} as React.CSSProperties} onChange={e=>setSeen(+e.target.value)}/></label>
   <label className="range">Насколько сильная уловка<b>{dec(force/100,2)}</b><input type="range" min="0" max="100" value={force} style={{"--at":force+"%"} as React.CSSProperties} onChange={e=>setForce(+e.target.value)}/></label>
   <p className="calc-sum"><output>{dec(value)}</output> <span>{value===0?"Надпись никого не ловит.":value<.1?"Мелочь, её легко не заметить.":value<.35?"Заметная уловка.":"Вся страница держится на этой надписи."}</span></p>
  </div>
  <div className="calc-water" aria-hidden="true"><ul>{[0,.25,.5,.75,1].map(n=><li key={n} style={{top:34+n*280}}>{dec(n,2)}</li>)}</ul><Hang kind="spinner" active={false} style={{"--u":62,"--line":30+value*280+"px"} as React.CSSProperties}/></div>
 </section>;
}
const STEPS=[
 ["Откройте сайт","Магазин, новости или страницу подписки. Если расширения нет, сделайте снимок экрана."],
 ["Нажмите на крючок","Он прочитает надписи и сверит их с уловками, которые знает."],
 ["Посмотрите на отметки","У каждой написано, что с вами делают и как на это ответить."],
];
const RECALL=[["K6",50,51],["K7",210,228],["K8",27,33]] as const;

export function Info(){
 const model=useQuery({queryKey:["model"],queryFn:()=>api<any>("/model-info")}),[hover,setHover]=useState(""),eyes=model.data?.m2.metrics;
 return <div className="info">
  <header className="title"><h1>Как это работает</h1></header>
  <ol className="how-steps">{STEPS.map(([name,text])=><li key={name}><h2>{name}</h2><p>{text}</p></li>)}</ol>
  <section className="kinds"><h2>Что он находит</h2>
   <ul>{[...TRICKS,...LAYOUT_TRICKS].map(t=><li key={t.code} style={paint(t.code)} onPointerEnter={()=>setHover(t.code)} onPointerLeave={()=>setHover("")}><Hang kind={t.kind} active={hover===t.code}/><div><Tag code={t.code}/><p>{t.why}</p></div></li>)}</ul>
   <p className="muted">Две последние видны только расширению: на картинке не понять, кто поставил галочку. А научиться замечать их самому можно <a href={href("game")}>на тренировке</a>.</p>
  </section>
  <Calculator/>
  <section className="proof"><h2>Как часто он прав</h2>
   <p>Мы показали ему английские фразы из магазинов, которых он раньше не видел. Вот сколько он узнал:</p>
   <table className="recall"><thead className="hidden"><tr><th scope="col">Уловка</th><th scope="col">Узнал</th><th scope="col">Доля</th></tr></thead><tbody>{RECALL.map(([code,a,b])=><tr key={code} style={paint(code)}><th scope="row"><Tag code={code}/></th><td>{a} из {b}</td><td><i style={{"--part":a/b} as React.CSSProperties}/><span>{Math.round(a/b*100)}%</span></td></tr>)}</tbody></table>
   <p>Остальные пять уловок проверены только на придуманных фразах. Русские надписи он узнаёт хуже. Как часто он видит уловку там, где её нет, мы пока не измеряли.</p>
  </section>
  <section className="limits"><h2>Чего он не знает</h2><ul>
   <li><strong>Настоящий ли таймер.</strong> Обновите страницу: если отсчёт начался заново, срок выдуман.</li>
   <li><strong>Зачем так написали.</strong> Иногда это просто неудачный текст.</li>
   <li><strong>Честный ли магазин.</strong> Крючок смотрит на слова, а отзывы и цены не проверяет.</li></ul></section>
  <details className="nerds"><summary>Подробности для любопытных</summary>
   <p>Уловки ищет модель, которая училась на базе <a href="https://arxiv.org/abs/1907.07032" target="_blank" rel="noreferrer">Dark Patterns at Scale</a> и на придуманных фразах, а помогают ей правила для русского языка.{eyes&&` Карту внимания сверяли с тем, куда люди смотрели на 41 экране мобильных приложений: корреляция ${dec(eyes.learned_hybrid.CC,2)}. Если просто считать, что все смотрят в центр, получится ${dec(eyes.center.CC,2)}.`}</p>
   {model.data&&<p>Версии моделей: уловки {model.data.m1.version}, внимание {model.data.m2.version}.</p>}
  </details>
 </div>;
}
