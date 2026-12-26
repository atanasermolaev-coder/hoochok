import React,{useRef,useState} from "react";
import {archive,Browser,BROWSERS,mine,phone,safari,system} from "../browser";
import {href} from "../router";
import popup from "../demo/popup.webp";
import {REPO} from "../../../shared/project";

/** Адрес служебной страницы: ссылкой её не открыть, поэтому копируем. */
function Address({value}:{value:string}){
 const field=useRef<HTMLInputElement>(null),[done,setDone]=useState(false);
 async function copy(){
  const el=field.current!;el.select();
  try{await navigator.clipboard.writeText(value)}catch{document.execCommand("copy")}
  setDone(true);setTimeout(()=>setDone(false),2500);
 }
 return <div className="address"><input ref={field} readOnly value={value} aria-label="Адрес страницы расширений" onFocus={e=>e.target.select()}/><button className="secondary" onClick={()=>void copy()}>{done?"Скопировано":"Скопировать"}</button></div>;
}
const UNPACK={windows:"Нажмите на файл правой кнопкой мыши и выберите «Извлечь всё».",mac:"Дважды щёлкните по файлу.",linux:"Нажмите на файл правой кнопкой мыши и выберите «Распаковать».",iphone:"",android:""}[system];
const Puzzle=()=><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11h-1V7a2 2 0 0 0-2-2h-4V4a2 2 0 1 0-4 0v1H5a2 2 0 0 0-2 2v3.500h1a2.200 2.200 0 1 1 0 4.500H3V19a2 2 0 0 0 2 2h3.500v-1a2.200 2.200 0 1 1 4.500 0v1H17a2 2 0 0 0 2-2v-4h1a2 2 0 1 0 0-4z" fill="currentColor"/></svg>;
const Pin=()=><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 9V4h1a1 1 0 0 0 0-2H7a1 1 0 0 0 0 2h1v5a3 3 0 0 1-3 3v2h6v7l1 1 1-1v-7h6v-2a3 3 0 0 1-3-3z" fill="currentColor"/></svg>;

function steps(b:Browser,got:boolean,onGet:()=>void):[string,React.ReactNode][]{
 const get=<p><a className="primary" href={archive(b)} download onClick={onGet}>{got?"Скачать ещё раз":`Скачать для ${b.whom}`}</a></p>;
 if(b.key==="firefox")return [
  [got?"Дождитесь, пока скачается архив":"Скачайте архив",<>{get}<p>Распаковывать его не нужно.</p></>],
  ["Откройте страницу для разработчиков",<><Address value={b.page!}/><p>Скопируйте адрес, вставьте его в адресную строку и нажмите Enter.</p></>],
  ["Нажмите «Загрузить временное дополнение…»",<><p className="pic"><span className="pic-button">Загрузить временное дополнение…</span></p><p>Выберите скачанный файл kruchok-firefox.zip.</p></>],
  ["Закрепите Крючок рядом с адресом",<><p className="pic"><Puzzle/></p><p>Нажмите на пазл справа от адреса, потом на шестерёнку рядом с Крючком и выберите «Закрепить на панели инструментов».</p></>],
 ];
 return [
  [got?"Дождитесь архива и распакуйте его":"Скачайте архив и распакуйте его",<>{get}<p>{UNPACK} Папку потом не удаляйте: браузер берёт расширение прямо из неё.</p></>],
  ["Откройте страницу расширений",<><Address value={b.page!}/><p>Скопируйте адрес, вставьте его в адресную строку и нажмите Enter.</p></>],
  ["Включите режим разработчика",<><p className="pic"><span>Режим разработчика</span><i className="pic-switch"/></p><p>Переключатель справа вверху. Без него браузер ставит расширения только из своего магазина.</p></>],
  ["Нажмите «Загрузить распакованное расширение»",<><p className="pic"><span className="pic-button">Загрузить распакованное расширение</span></p><p>Выберите папку kruchok-chrome из первого шага.</p></>],
  ["Закрепите Крючок рядом с адресом",b.key==="chrome"?<><p className="pic"><Puzzle/><Pin/></p><p>Нажмите на пазл справа от адреса, потом на булавку рядом с Крючком.</p></>:<><p className="pic"><Puzzle/></p><p>Нажмите на значок расширений справа от адреса и закрепите там Крючок.</p></>],
 ];
}
const SKILLS:[string,string][]=[
 ["Отмечает уловки","Торопят, стыдят, прячут кнопку отказа или показывают «от 24 ₽ в месяц» вместо цены. Нажмите на ярлык, и он объяснит."],
 ["Помнит обещания","Таймер начался заново или «только сегодня» висит третий день? Он это заметит и скажет."],
 ["Читает условия","Покажет автопродление, доплаты, кому передадут ваши данные и где лежит сама политика."],
 ["Смотрит на картинки","Снимет то, что видно на экране, прочитает баннеры и покажет, куда люди посмотрят сначала."],
 ["Проверяет слова","Выделите фразу, нажмите правую кнопку мыши и выберите «Проверить, правда ли это»."],
 ["Работает сам, если разрешите","Тогда он проверит каждый открытый сайт, а число уловок появится на значке. Любой сайт можно пропускать."],
 ["Стоит сбоку","Окно можно закрепить рядом со страницей, и оно не закроется, пока вы ходите по сайту."],
];

export function Extension({got,onGet}:{got:boolean;onGet:()=>void}){
 const [b,setB]=useState(mine);
 return <div className="install">
  <header className="title"><h1>Расширение для браузера</h1><p>{phone?"Оно работает на компьютере. Откройте эту страницу там, а с телефона проверяйте снимки экрана.":"Отмечает уловки прямо на сайте, пока вы его читаете. В магазинах браузеров его нет, поэтому ставить нужно вручную."}</p>
   {phone&&<div className="row"><a className="primary" href={href("scan")}>Проверить снимок</a></div>}</header>
  <div className="install-row">
   <section>
    {safari&&<p className="advice">Для Safari готового файла нет: Apple требует собирать такие расширения на Mac. Проще всего поставить Chrome или Firefox.</p>}
    <fieldset className="switch"><legend className="hidden">Ваш браузер</legend>{BROWSERS.map(x=><label key={x.key}><input type="radio" name="browser" checked={b.key===x.key} onChange={()=>setB(x)}/>{x.name}</label>)}</fieldset>
    <ol className="steps">{steps(b,got,onGet).map(([title,body])=><li key={title}><h2>{title}</h2>{body}</li>)}</ol>
    <div className="ready"><h2>Готово</h2><p>Попробуйте на учебном магазине: откройте его и нажмите на крючок.</p><a className="secondary" href="/demo/shop.html" target="_blank" rel="noreferrer">Открыть учебный магазин</a>
     {b.key==="firefox"&&<p className="muted small">Когда вы закроете Firefox, расширение исчезнет, и третий шаг придётся повторить. Так он обходится со всеми дополнениями не из своего каталога.</p>}</div>
   </section>
   <aside><img src={popup} width="400" height="600" loading="lazy" alt="Окно расширения: найдено 8 уловок на странице магазина, рядом с каждой написано, что она делает"/>
    <h2>Что оно умеет</h2><dl>{SKILLS.map(([name,text])=><div key={name}><dt>{name}</dt><dd>{text}</dd></div>)}</dl><p className="muted small">Хотите знать, что ставите? <a href={REPO+"/tree/main/extension"} target="_blank" rel="noreferrer">Код расширения</a> открыт.</p></aside>
  </div>
 </div>;
}
