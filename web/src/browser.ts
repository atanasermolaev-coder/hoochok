/* В каком браузере открыт сайт: от этого зависит, какой архив скачать и какие шаги показать. */
export type Browser={key:string;name:string;/** Для кого: «Скачать для Яндекс Браузера». */whom:string;/** Сборка расширения; у телефонов и Safari её нет. */build?:"chrome"|"firefox";/** Страница расширений: открыть её ссылкой браузер не разрешит, адрес копируют. */page?:string};
export const BROWSERS:Browser[]=[
 {key:"chrome",name:"Chrome",whom:"Chrome",build:"chrome",page:"chrome://extensions"},
 {key:"yandex",name:"Яндекс Браузер",whom:"Яндекс Браузера",build:"chrome",page:"browser://extensions"},
 {key:"edge",name:"Edge",whom:"Edge",build:"chrome",page:"edge://extensions"},
 {key:"opera",name:"Opera",whom:"Opera",build:"chrome",page:"opera://extensions"},
 {key:"firefox",name:"Firefox",whom:"Firefox",build:"firefox",page:"about:debugging#/runtime/this-firefox"},
];
const ua=navigator.userAgent;
export const phone=/Android|iPhone|iPad|iPod|Mobile/i.test(ua)||/Macintosh/.test(ua)&&navigator.maxTouchPoints>1;
export const system:"windows"|"mac"|"iphone"|"android"|"linux"=/iPhone|iPad|iPod/.test(ua)||phone&&/Macintosh/.test(ua)?"iphone":/Android/.test(ua)?"android":/Mac/.test(ua)?"mac":/Windows/.test(ua)?"windows":"linux";
const key=/YaBrowser/.test(ua)?"yandex":/Edg\//.test(ua)?"edge":/OPR\//.test(ua)?"opera":/Firefox\//.test(ua)?"firefox":/Chrome\//.test(ua)?"chrome":"safari";
/** Браузер посетителя. Для Safari предлагаем Chrome: готовой сборки под Safari нет. */
export const mine=BROWSERS.find(b=>b.key===key)||BROWSERS[0];
export const safari=key==="safari"&&!phone;
export const archive=(b:Browser)=>`/download/kruchok-${b.build}.zip`;
