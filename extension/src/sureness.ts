import {promiseOf} from "./memory";
/*
 * Насколько Крючок уверен в находке. Страницу проверяют правила, а не модель, поэтому процент здесь — сумма баллов
 * за признаки, а не измеренная точность: веса подобраны вручную. Уровень словом всегда выводится из процента.
 */
export type Sure="high"|"medium"|"low";
export const SURE:Record<Sure,{name:string;why:string}>={
 high:{name:"высокая",why:"Признаки прямые, спутать трудно."},
 medium:{name:"средняя",why:"Похоже, но возможны исключения."},
 low:{name:"низкая",why:"Признак слабый, решайте сами."},
};
/** Подтвердилось: рядом нашлась полная цена или таймер начался заново. Ста процентов не обещаем никогда. */
export const PROVEN=95;
export const levelOf=(percent:number):Sure=>percent>=75?"high":percent>=50?"medium":"low";
export const sureText=(percent:number)=>{const s=SURE[levelOf(percent)];return `Уверенность ${s.name}, ${percent}%. ${s.why}`};

/** Уловка, которую выдали слова. */
export function sureOfWords({code,phrase,text,others=0,checked=false}:{code:string;phrase:string;/** Весь кусок текста, где нашлась фраза. */text:string;/** Сколько других уловок в том же куске. */others?:number;/** Рядом нашлось подтверждение: например, полная цена. */checked?:boolean}):number{
 if(checked)return PROVEN;
 // Стыдящий отказ просто так не пишут. А «невероятный» и голые цифры таймера бывают и без уловки.
 let n=code==="K8"?85:code==="K2"||/^[\d:\s]+$/.test(phrase)?40:60;
 // Короткая надпись обращается к покупателю, в длинном тексте те же слова могут быть просто рассказом.
 if(text.length<=80)n+=25;else if(text.length>300)n-=25;
 if(others)n+=15;
 // «Только сегодня», «осталось 2 штуки» и «смотрят 17 человек» бывают правдой, по одной странице это не узнать.
 // Высокой уверенность станет, когда при новом заходе окажется, что срок или остаток не изменился.
 if(promiseOf(code,phrase,text)||code==="K7"&&/\d/.test(phrase))n=Math.min(n,70);
 return Math.min(PROVEN,n);
}
/** Условия, которые узнаём по общим словам: «с целью», «собираем информацию». */
const BROAD=new Set(["V1-extra","V2-data","V2-purpose","V2-sharing"]);
/** Условие об оплате или данных. joined: фразу сложили из двух соседних абзацев. */
export const sureOfCondition=(code:string,joined=false):number=>joined||BROAD.has(code)?65:90;
/** То, что видно по устройству страницы, а не по словам. */
export const sureOfLayout=(code:string):number=>code==="V1-option-unknown"?30:code==="D2-asymmetry"?60:90;
