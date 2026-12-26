import React,{useEffect,useState} from "react";
import {keepPreviousData,useQuery} from "@tanstack/react-query";
import {api,Technique,UIRisk} from "../api";
import {Catch,Caught} from "../components/catch";
import {Editor} from "../components/editor";
import {Save,Tag,dec} from "../components/ui";
import {Keeper} from "../App";
import {kindOf} from "../../../shared/history-contract";
import {LURES} from "../lures";
import {href} from "../router";
type Answer={text:string;techniques:Technique[];ui_risk?:UIRisk};
const SAMPLE="Вы не поверите! Только сегодня. Осталось всего 2 штуки.";
const LINK=/^\s*(?:https?:\/\/|www\.)\S+\s*$/i;
/** Приманка тем глубже, чем больше места уловка занимает в тексте. */
const share=(t:Technique,length:number)=>Math.min(1,t.evidence.reduce((n,e)=>n+e.end-e.start,0)/Math.max(1,length));

export function TextAnalysis({keep}:{keep:Keeper}){
 const [text,setText]=useState(""),[calmText,setCalm]=useState(""),[hover,setHover]=useState(""),onlyLink=LINK.test(text);
 useEffect(()=>{const t=setTimeout(()=>setCalm(text),text?220:0);return()=>clearTimeout(t)},[text]);
 useEffect(()=>{const e=keep.opened;if(e&&kindOf(e)==="text")setText(e.input||e.subject)},[keep.opened]);
 const answer=useQuery({queryKey:["text",calmText],enabled:Boolean(calmText.trim())&&!LINK.test(calmText),placeholderData:keepPreviousData,gcTime:60000,
  queryFn:async():Promise<Answer>=>({text:calmText,...await api<Omit<Answer,"text">>("/text",{text:calmText})})});
 const r=text.trim()&&!onlyLink?answer.data:undefined,fresh=r?.text===text;
 // Пока ответ догоняет набор, держим только те метки, под которыми остались те же слова.
 const live=(r?.techniques||[]).map(t=>({...t,evidence:t.evidence.filter(e=>text.slice(e.start,e.end)===r!.text.slice(e.start,e.end))})).filter(t=>t.evidence.length);
 const caught:Caught[]=live.map(t=>({code:t.code,share:share(t,text.length)})),model=fresh&&r.ui_risk?.available?r.ui_risk:undefined;
 return <div className="tool">
  <div className="tool-main">
   <header className="title"><h1>Проверьте текст</h1><p>Письмо, объявление, надпись на кнопке. Уловки подсветятся, пока вы печатаете.</p></header>
   <Editor label="Текст" value={text} onChange={setText} techniques={live} placeholder="Например: успейте купить до полуночи"/>
   <div className="row actions"><button className="secondary" onClick={()=>setText(SAMPLE)}>Показать пример</button>{text&&<button className="secondary" onClick={()=>setText("")}>Очистить</button>}{r&&fresh&&<Save kept={keep.has("text",text)} onClick={()=>keep.save("Текст",text,{techniques:r.techniques,ui_risk:r.ui_risk},{input:text})}/>}</div>
   {onlyLink&&<p role="status" className="advice">Это ссылка, а сама страница Крючку отсюда не видна. Откройте её и нажмите на значок <a href={href("extension")}>расширения</a> или <a href={href("scan")}>сделайте снимок экрана</a>.</p>}
   {answer.error&&text&&!onlyLink&&<p role="alert" className="error">{answer.error.message}</p>}
   {!text.trim()&&<section className="phrases"><h2>Или попробуйте на этих фразах</h2><ul>{LURES.map(l=><li key={l.code}><button onClick={()=>setText(l.bait)}><span>{l.bait}</span><Tag code={l.code}/></button></li>)}</ul></section>}
   {r&&<section className="result" aria-live="polite">
    {live.length?live.map(t=><div className="tech" key={t.code} onPointerEnter={()=>setHover(t.code)} onPointerLeave={()=>setHover("")}><Tag code={t.code}/><p>{t.explanation} <span className="muted">{t.advice}</span></p></div>):fresh&&<><h2>Уловок не нашлось</h2><p className="muted">Крючок знает не все приёмы и мог что-то пропустить.</p></>}
    {model&&<p className="muted small">Отдельная модель для английских магазинов: {model.candidate?"похоже на уловку":"на уловку не похоже"}, {dec(model.score||0)} из 1.</p>}
   </section>}
  </div>
  <div className="tool-side above"><Catch items={caught} active={hover} reach={440} start={110}/></div>
 </div>;
}
