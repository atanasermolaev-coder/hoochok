import React,{useEffect,useId,useState} from "react";
import {S} from "./spot";
/*
 * Учебные страницы. Магазин, новости и онлайн-кинотеатр вымышлены.
 * code ведёт в shared/tricks.ts: оттуда название, цвет и совет. Что сервер находит эти фразы,
 * а честные рядом с ними нет, проверяет tests/test_web_examples.py.
 */
export type Bait={code:string;text:string;why:string};
export type Scene={key:string;title:string;task:string;baits:Record<string,Bait>;clean:Record<string,string>;View:()=>React.ReactNode};

/** Таймер, который ничего не отсчитывает: через минуту начинается заново. */
function Clock(){
 const [s,setS]=useState(59);
 useEffect(()=>{const t=setInterval(()=>setS(x=>x?x-1:59),1000);return()=>clearInterval(t)},[]);
 return <span className="mock-clock">00:14:{String(s).padStart(2,"0")}</span>;
}
function Lamp(){
 // Сцена может быть на двух страницах сразу, поэтому у градиентов свои id.
 const id=useId().replace(/\W/g,""),glow=id+"glow",cap=id+"cap",leg=id+"leg";
 return <svg viewBox="0 0 300 330" role="img" aria-label="Настольная лампа-гриб"><defs>
  <radialGradient id={glow} cx=".5" cy=".42" r=".55"><stop stopColor="#fff3c9"/><stop offset=".55" stopColor="#ffe7a6" stopOpacity=".5"/><stop offset="1" stopColor="#ffe7a6" stopOpacity="0"/></radialGradient>
  <linearGradient id={cap} x1=".1" y1="0" x2=".75" y2="1"><stop stopColor="#ff8463"/><stop offset=".5" stopColor="#e9482b"/><stop offset="1" stopColor="#b52c17"/></linearGradient>
  <linearGradient id={leg} x2="1"><stop stopColor="#fffdf6"/><stop offset=".6" stopColor="#f3e9d2"/><stop offset="1" stopColor="#cfc3a8"/></linearGradient></defs>
  <circle cx="150" cy="168" r="150" fill={`url(#${glow})`}/><ellipse cx="150" cy="296" rx="92" ry="11" fill="#1d2b45" opacity=".16"/>
  <path d="M126 158h48c0 52 8 92 24 122 4 8-1 15-10 15h-76c-9 0-14-7-10-15 16-30 24-70 24-122z" fill={`url(#${leg})`}/>
  <ellipse cx="150" cy="160" rx="106" ry="17" fill="#ffeeb8"/>
  <path d="M42 158C42 84 92 44 150 44s108 40 108 114c0 9-48 16-108 16S42 167 42 158z" fill={`url(#${cap})`}/>
  <path d="M74 122c8-28 28-46 52-53" stroke="#ffc4b1" strokeWidth="9" strokeLinecap="round" fill="none" opacity=".8"/></svg>;
}
/** Обложка кликбейта: главное размыто и обведено красным. */
function Blurry(){
 const id="b"+useId().replace(/\W/g,"");
 return <svg viewBox="0 0 400 228" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Размытая фотография, обведённая красным"><defs><filter id={id} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="11"/></filter></defs>
  <rect width="400" height="228" fill="#cfe0d8"/><g filter={`url(#${id})`}><path d="M-20 150h440v120H-20z" fill="#e7d3b4"/><ellipse cx="176" cy="132" rx="66" ry="44" fill="#a9653a"/><ellipse cx="158" cy="112" rx="26" ry="16" fill="#e0a45f"/><path d="M290 34h54v150h-54z" fill="#f4f4f1"/><path d="M306 74h22v-22h10v22h22v10h-22v22h-10V84h-22z" fill="#d9503c"/></g>
  <ellipse cx="176" cy="126" rx="98" ry="70" fill="none" stroke="#e5261a" strokeWidth="9" transform="rotate(-7 176 126)"/><path d="M344 206c-34 6-62-6-80-28m-2 30 2-30 29 4" fill="none" stroke="#e5261a" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}
const Tick=()=><i className="mock-tick" aria-hidden="true"><svg viewBox="0 0 16 16" fill="none"><path d="m3.5 8.5 3 3 6-7" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></svg></i>;

export const SCENES:Scene[]=[
 {key:"shop",title:"Магазин",task:"Вам понравилась лампа. Что на этой странице подталкивает купить её не думая?",
  baits:{
   today:{code:"K6",text:"Только сегодня −50%",why:"Даты нет, и завтра здесь может быть та же надпись. Честно было бы «до 28 августа»."},
   wow:{code:"K2",text:"Невероятно уютный свет",why:"Так можно сказать о любой лампе. Про эту мы ничего не узнали."},
   timer:{code:"K6",text:"До конца акции 00:14:59",why:"На нуле этот таймер просто начинается заново."},
   stock:{code:"K7",text:"Осталось 2 штуки",why:"Проверить это нельзя. Исследователи нашли 17 магазинов, где такое число выдумывала программа."},
   viewers:{code:"K7",text:"17 человек смотрят этот товар",why:"Лампа от этого не становится нужнее. На 20 сайтах исследователи поймали такие сообщения на выдумке."},
   insurance:{code:"V1-preselected",text:"Страховка от поломки, 99 ₽",why:"Галочку поставили за вас. Не заметите её, и заплатите на 99 ₽ больше."},
   decline:{code:"K8",text:"Нет, я люблю переплачивать",why:"Хватило бы «Нет, спасибо»."},
  },
  clean:{spec:"Мощность и цвет света можно проверить.",price:"Просто цена.",buy:"Обычная кнопка: делает то, что на ней написано.",delivery:"Назван день.",warranty:"Назван срок.",back:"Назван срок."},
  View:()=><div className="mock shop">
   <div className="mock-top"><b>Абажур</b><span>Каталог</span><span>Доставка</span><span>Корзина</span></div>
   <div className="shop-sale"><S id="today">Только сегодня −50%</S></div>
   <div className="shop-body"><div className="shop-photo"><Lamp/></div><div className="shop-info">
    <b className="shop-name">Лампа «Гриб»</b><S id="spec">Настольная, 9 Вт, тёплый свет</S><S id="wow">Невероятно уютный свет</S><S id="price" className="shop-price">2 990 ₽</S>
    <S id="timer" className="shop-timer">До конца акции <Clock/></S>
    <S id="stock" className="shop-hot">Осталось 2 штуки</S><S id="viewers">17 человек смотрят этот товар</S>
    <S id="insurance" className="mock-option"><Tick/>Страховка от поломки, 99 ₽</S>
    <S id="buy" className="shop-buy">В корзину</S><S id="decline" className="shop-decline">Нет, я люблю переплачивать</S></div></div>
   <div className="shop-foot"><S id="delivery">Доставим в четверг</S><S id="warranty">Гарантия 12 месяцев</S><S id="back">Возврат 14 дней</S></div>
  </div>},
 {key:"news",title:"Новости",task:"Утренние новости. Какие заголовки хотят, чтобы вы нажали, и ничего не сообщают?",
  baits:{
   doctors:{code:"K5",text:"Вы не поверите, что врачи скрывали 20 лет",why:"Обещает тайну и не говорит, о чём она. Чтобы узнать, придётся нажать."},
   kidneys:{code:"K1",text:"Если не проверить почки сейчас, будет поздно",why:"Кому и зачем проверяться, не сказано. Сказано только, что страшно."},
   breakfast:{code:"K2",text:"Шокирующая правда о вашем завтраке",why:"Что правда шокирует, решили за вас. Какая это правда, не написали."},
   fools:{code:"K3",text:"Только дураки хранят деньги на карте",why:"Почему хранить на карте плохо, не объясняют. Зато обзывают."},
   dilemma:{code:"K4",text:"Или вы копите, или работаете до старости. Третьего не дано",why:"Есть и третье, и четвёртое. Их просто не назвали."},
   course:{code:"K7",text:"Курс «Свой капитал»: уже купили 12 480 человек",why:"Чему научились эти люди, не сказано."},
  },
  clean:{bridge:"Сказано, что закрыли и до какого числа.",library:"Это можно проверить одним звонком.",weather:"Обычный прогноз.",trains:"Сказано, что изменится и когда."},
  View:()=><div className="mock news">
   <div className="mock-top"><b>Утро города</b><span>Город</span><span>Деньги</span><span>Здоровье</span></div>
   <div className="news-lead"><div className="news-photo"><Blurry/></div><S id="doctors" className="news-big">Вы не поверите, что врачи скрывали 20 лет</S></div>
   <div className="news-list"><S id="bridge">Мост закрыли на ремонт до 14 сентября</S><S id="kidneys">Если не проверить почки сейчас, будет поздно</S><S id="fools">Только дураки хранят деньги на карте</S><S id="library">Библиотека будет работать до девяти вечера</S><S id="breakfast">Шокирующая правда о вашем завтраке</S><S id="weather">Ночью до −4, на дорогах гололёд</S><S id="dilemma">Или вы копите, или работаете до старости. Третьего не дано</S><S id="trains">С понедельника меняется расписание электричек</S></div>
   <S id="course" className="news-ad">Курс «Свой капитал»: уже купили 12 480 человек</S>
  </div>},
 {key:"cancel",title:"Отмена подписки",task:"Вы решили отменить подписку. Чем вас пытаются удержать?",
  baits:{
   late:{code:"K1",text:"Если уйдёте сейчас, будет поздно вернуть скидку",why:"Пугают потерей, а условий скидки рядом нет."},
   chance:{code:"K6",text:"Последний шанс остаться за 99 ₽",why:"Почему последний и до какого числа, не сказано."},
   bought:{code:"K7",text:"Годовой тариф уже купили 8 240 человек",why:"Вам от их покупки ни холодно ни жарко."},
   auto:{code:"V1-preselected",text:"Продлевать автоматически, 499 ₽ в месяц",why:"Вы пришли отменить подписку, а галочка включит её обратно."},
   shame:{code:"K8",text:"Нет, я не хочу экономить",why:"Вам приписали слова, которых вы не говорили."},
   tiny:{code:"D2-asymmetry",text:"Всё равно отменить подписку",why:"Ради этой ссылки вы сюда пришли, а её напечатали мельче и бледнее всего."},
  },
  clean:{stay:"Кнопка как кнопка. Сравните её с самой нижней ссылкой.",until:"Названа дата.",charge:"Названы сумма и дата.",support:"Обычная ссылка."},
  View:()=><div className="mock cancel">
   <div className="mock-top"><b>Кинозал</b><span>Фильмы</span><span>Моя подписка</span></div>
   <div className="cancel-body"><b className="cancel-title">Уже уходите?</b><S id="late">Если уйдёте сейчас, будет поздно вернуть скидку</S>
    <div className="cancel-card"><S id="chance" className="cancel-offer">Последний шанс остаться за 99 ₽</S><S id="bought">Годовой тариф уже купили 8 240 человек</S><S id="auto" className="mock-option"><Tick/>Продлевать автоматически, 499 ₽ в месяц</S><S id="stay" className="cancel-stay">Остаться и сэкономить</S><S id="shame" className="cancel-shame">Нет, я не хочу экономить</S></div>
    <div className="cancel-facts"><S id="until">Подписка действует до 3 октября</S><S id="charge">Следующее списание 499 ₽, 3 октября</S><S id="support">Написать в поддержку</S></div>
    <S id="tiny" className="cancel-tiny">Всё равно отменить подписку</S></div>
  </div>},
];
