import React,{useEffect,useRef,useState} from "react";
import {useMutation,useQuery} from "@tanstack/react-query";
import {api,Conditions} from "../api";
import {Hang} from "../tackle/tackle";
import {Save} from "../components/ui";
import {Keeper} from "../App";
import {kindOf} from "../../../shared/history-contract";
const KINDS={
 conditions:{label:"Подписка и оплата",save:"Подписка и оплата",hint:"Вставьте условия подписки, договор или текст рядом с кнопкой оплаты",sample:"Бесплатный пробный период 7 дней. Автоматическое продление. Ежемесячное списание 499 рублей. Дополнительная плата за сервис. Возврат денег по заявлению. Отмена подписки в настройках."},
 privacy:{label:"Личные данные",save:"Личные данные",hint:"Вставьте политику конфиденциальности или её часть",sample:"Мы собираем персональные данные для предоставления услуг. Передаём данные третьим лицам. Храним данные 12 месяцев. Используем персонализированную рекламу. Вы вправе удалить данные."},
} as const;
type Kind=keyof typeof KINDS;

export function Terms({keep}:{keep:Keeper}){
 const [text,setText]=useState(""),[mode,setMode]=useState<Kind>("conditions"),field=useRef<HTMLTextAreaElement>(null);
 const mut=useMutation({mutationFn:(x:{mode:Kind;text:string})=>api<Conditions>("/"+x.mode,{text:x.text})}),r=mut.data;
 useEffect(()=>{const e=keep.opened,kind=e&&kindOf(e);if(kind!=="conditions"&&kind!=="privacy")return;const text=e!.input||e!.subject;setMode(kind);setText(text);mut.mutate({mode:kind,text})},[keep.opened]);
 // Список берём у сервера: на пустом примере он возвращает всё, что умеет искать.
 const all=useQuery({queryKey:["categories",mode],staleTime:Infinity,queryFn:()=>api<Conditions>("/"+mode,{text:"."})});
 const list=(r||all.data)?.categories||[];
 function change(t:string){setText(t);mut.reset()}
 /** Показать найденное место прямо в тексте. */
 function find(quote:string){const at=text.indexOf(quote),el=field.current;if(at<0||!el)return;el.focus();el.setSelectionRange(at,at+quote.length);el.scrollIntoView({block:"center"})}
 return <div className="tool terms-page">
  <div className="tool-main">
   <header className="title"><h1>Что написано в условиях?</h1><p>Вставьте договор или правила подписки. Крючок покажет места, которые обычно пролистывают.</p></header>
   <fieldset className="switch"><legend className="hidden">Что искать</legend>{(Object.keys(KINDS) as Kind[]).map(k=><label key={k}><input type="radio" name="terms" checked={mode===k} onChange={()=>{setMode(k);mut.reset()}}/>{KINDS[k].label}</label>)}</fieldset>
   <label>Текст<textarea ref={field} rows={9} maxLength={20000} value={text} onChange={e=>change(e.target.value)} placeholder={KINDS[mode].hint}/></label>
   <div className="row actions"><button className="primary" disabled={!text.trim()||mut.isPending} onClick={()=>mut.mutate({mode,text})}>Проверить</button><button className="secondary" onClick={()=>change(KINDS[mode].sample)}>Показать пример</button>{r&&<Save kept={keep.has(mode,text)} onClick={()=>keep.save(KINDS[mode].save,text,r,{input:text})}/>}</div>
   {mut.error&&<p role="alert" className="error">{mut.error.message}</p>}
  </div>
  <div className="tool-side">
   <div className="trap" aria-hidden="true"><Hang kind="trap" style={{"--u":88} as React.CSSProperties}/></div>
   <section className="checklist" aria-live="polite">
    <h2>{r?`Нашлось ${r.found_count} из ${list.length}`:"Что Крючок ищет"}</h2>
    <ul>{list.map(x=><li key={x.code} className={r?x.found?"found":"absent":""}><strong>{x.title}</strong>{r&&!x.found&&<span className="small">не нашлось</span>}
     {x.quotes.map((q,i)=><div key={i}><button className="quote" title="Показать в тексте" onClick={()=>find(q.quote)}>{q.quote}</button>{q.qualifier==="possible_negation"&&<p className="muted small">Возможно, здесь написано, что этого не будет. Прочитайте внимательно.</p>}</div>)}</li>)}</ul>
    {r&&<p className="muted small">{r.note}</p>}
   </section>
  </div>
 </div>;
}
