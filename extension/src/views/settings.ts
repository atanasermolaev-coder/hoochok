import {extensionApi,permissionPattern} from "../compat";
import {EVERYWHERE,defaults,normalizeApiBase,Settings} from "../shared";
import {$,ask,busy,button,el,input,press,status} from "../ui";
/* Настройки сохраняются сразу, как только их переключили. */
let settings:Settings={...defaults},allowed=true;
export const current=()=>settings;
export const save=async(next:Partial<Settings>)=>{settings={...settings,...next};await extensionApi.storage.local.set({settings})};
/** Перестать проверять сайт или вернуть проверку. */
export async function skip(site:string,on:boolean){if(!site)return;await save({skip:[...settings.skip.filter(s=>s!==site),...(on?[site]:[])].sort()});paused()}
function paused(){
 $("skipped").hidden=!settings.skip.length;
 $("skipped-list").replaceChildren(...settings.skip.map(site=>el("div","line",el("span","",site),press("Проверять снова","link",()=>void skip(site,false)))));
}
/** Есть ли у расширения доступ к серверу. Спросить нужно заранее: Firefox показывает запрос только сразу после нажатия. */
const check=async()=>{try{allowed=await extensionApi.permissions.contains({origins:[permissionPattern(settings.apiBase)]})}catch{allowed=true}};
export async function allowServer(){
 if(allowed)return;
 allowed=await extensionApi.permissions.request({origins:[permissionPattern(settings.apiBase)]});
 if(!allowed)throw Error("Без доступа к серверу Крючка это не проверить. Нажмите ещё раз и разрешите доступ.");
}
export async function setupSettings(){
 const stored=(await extensionApi.storage.local.get("settings")).settings as Partial<Settings>|undefined;settings={...defaults,...stored};await check();
 const auto=input("auto"),marks=input("marks"),address=input("api-base"),site=$<HTMLAnchorElement>("open-web");
 const refresh=()=>{auto.checked=settings.auto;$("auto-note").hidden=settings.auto;marks.checked=settings.highlight;address.value=settings.apiBase;site.href=settings.apiBase+"/";paused()};
 /** Включает и выключает фоновый скрипт: он работает, даже когда это окно закрыто. */
 const turn=async(on:boolean)=>{const r=await ask<{ok:boolean}>({type:"SET_AUTO",on});settings={...settings,auto:on&&r.ok,highlight:on||settings.highlight};refresh()};
 // Доступ ко всем сайтам могли дать, когда окно уже закрылось, или забрать в настройках браузера.
 const wanted=Boolean((await extensionApi.storage.local.get("wantAuto")).wantAuto),everywhere=await extensionApi.permissions.contains(EVERYWHERE).catch(()=>false);
 if(wanted&&!everywhere)void extensionApi.storage.local.remove("wantAuto");
 if(settings.auto?!everywhere:wanted&&everywhere)await turn(everywhere).catch(()=>{});
 refresh();
 auto.onchange=()=>{
  if(!auto.checked){void turn(false).catch(()=>{});return}
  // Вопрос браузера закроет это окно. Желание записываем заранее, а включит проверку фоновый скрипт, когда человек согласится.
  void extensionApi.storage.local.set({wantAuto:true});
  extensionApi.permissions.request(EVERYWHERE).then(async ok=>{
   if(ok)return turn(true);
   auto.checked=false;await extensionApi.storage.local.remove("wantAuto");status("Без доступа к сайтам Крючок не сможет проверять их сам. Открытую страницу он проверит, когда вы нажмёте на значок.",true);
  }).catch(()=>{auto.checked=false;status("Браузер не дал спросить разрешение. Откройте настройки расширений и дайте Крючку доступ ко всем сайтам.",true)});
 };
 button("forget").onclick=()=>void busy("forget",async()=>{await ask({type:"FORGET"});button("forget").textContent="Забыл"});
 button("save-settings").onclick=()=>{
  let base:string;try{base=normalizeApiBase(address.value.trim()||defaults.apiBase)}catch(e){status((e as Error).message,true);return}
  // Запрос разрешения идёт первым делом: в Firefox он работает только сразу после нажатия.
  void busy("save-settings",async()=>{
   if(!await extensionApi.permissions.request({origins:[permissionPattern(base)]}))throw Error("Без доступа к этому адресу расширение с ним работать не сможет.");
   await save({apiBase:base});allowed=true;refresh();status("Адрес сохранён.");
  });
 };
}
