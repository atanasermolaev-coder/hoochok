import type {Check,Source} from "./contracts";
import {plural} from "./tricks";
/* Проверка утверждений: одни и те же слова на сайте и в расширении. */
export const VERDICTS:Record<string,string>={supported:"Редакции это подтвердили",contradicted:"Редакции это опровергли",partially_supported:"Правда, но не вся",unverified:"Готового ответа нет"};
/** Как разделы называются в истории. */
export const FACT_MODES:Record<string,string>={verify:"Правда ли это",search:"Что об этом пишут",compare:"Два текста",advertising:"Обещание из рекламы"};
/** Заголовок ответа: по нему сразу видно, что нашлось. */
export function factTitle(r:Check):string{
 if(r.mode==="compare")return "Чем отличаются тексты";
 if(r.mode==="advertising")return "Что спросить у продавца";
 if(r.verdict!=="unverified")return VERDICTS[r.verdict]||r.verdict;
 if(!r.sources.length)return "Ничего не нашлось";
 return r.sources.some(s=>s.review)?"Похожее уже проверяли":"Вот что об этом известно";
}
/** Разбор редакции, которая проверяет факты, а не просто статья по теме. */
export const reviewed=(s:Source)=>Boolean(s.review)||s.source_kind==="publisher_article"||s.source_kind==="read_publication";
/**
 * Шаги проверки, они же глубины грузила: главные слова, статьи, нужное место в них, оценка редакции.
 * Последнего шага нет, если спросить некого: по-русски разборы ищет только Google, а ему нужен ключ.
 */
export function depths(claim:string,google:boolean,r?:Check,abroad=false):{name:string;about:string;count:string;hit:boolean}[]{
 const found=r?.sources||[],articles=found.filter(s=>!s.review),quotes=articles.reduce((n,s)=>n+(s.fragments||[]).filter(q=>q!==s.snippet).length,0),marks=found.filter(reviewed),words=r?.words||[];
 const russian=!claim||/[а-яё]/i.test(claim),level=(name:string,about:string,n:number,forms:[string,string,string])=>({name,about,count:r?n?`${n} ${plural(n,...forms)}`:"пусто":"",hit:n>0});
 const list=[
  level("Главные слова",words.length?words.join(", "):"по ним и ищем",words.length,["слово","слова","слов"]),
  level("Статьи",articles.length?[...new Set(articles.map(s=>said(s).title))].slice(0,2).join(", "):russian?"в Википедии":"в Википедии и журналах",articles.length,["статья","статьи","статей"]),
  level("Нужное место","где пишут именно об этом",quotes,["отрывок","отрывка","отрывков"]),
 ];
 if(google||!russian||marks.length)list.push(level("Оценка редакции",marks.length?[...new Set(marks.map(s=>s.review?.publisher||s.author||s.provider))].slice(0,2).join(", "):"те, кто проверяет факты",marks.length,["разбор","разбора","разборов"]));
 if(abroad){const far=found.filter(s=>s.language).length;list.push(level("За рубежом","ищем по-английски и по-испански, потом переводим",far,["материал","материала","материалов"]))}
 return list;
}
/** Слова материала для показа: у зарубежного это перевод. */
export const said=(s:Source)=>({title:s.russian?.title||s.title||s.url,text:s.russian?.text||s.snippet,claim:s.russian?.text||s.review?.claim||"",rating:s.russian?.rating||s.review?.rating||"",quotes:s.russian?[]:(s.fragments||[]).filter(q=>q!==s.snippet)});
const TONGUE:Record<string,string>={en:"перевод с английского",es:"перевод с испанского"};
/** На каких фразах искали: видно, верно ли перевели. */
export function translated(r:Check):string{const list=Object.values(r.phrases||{});return list.length?`За рубежом искали так: ${list.map(x=>`«${x}»`).join(", ")}. Перевела нейросеть, она может ошибиться.`:""}
/** Издание и дата под заголовком статьи. */
export function byline(s:Source):string{
 const at=s.date&&/^\d{4}-\d\d-\d\d/.test(s.date)?new Date(s.date.slice(0,10)+"T12:00").toLocaleDateString("ru-RU",{day:"numeric",month:"long",year:"numeric"}).replace(" г.",""):s.date;
 return [s.author||(s.provider==="Google Fact Check Tools"?"":s.provider),s.language?TONGUE[s.language]:"",at].filter(Boolean).join(", ");
}
/** Кто не ответил: из-за этого картина может быть неполной. */
export function silent(r:Check):string{
 const names=r.provider_errors.map(x=>x==="Google Fact Check Tools"?"Google Fact Check":x);
 return names.length?`Не ответили: ${names.join(", ")}. Попробуйте ещё раз через минуту.`:"";
}
/** На что Крючок смотрит в рекламе. Первым стоит имя, которое присылает сервер. */
export const PROMISES=[
 ["Числовое обещание","Числа","«на 50% эффективнее»"],
 ["Сравнительное обещание","Сравнения","«лучше других»"],
 ["Абсолютное обещание","Гарантии","«всегда», «гарантированно»"],
] as const;
