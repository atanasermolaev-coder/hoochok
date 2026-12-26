import {extensionApi,permissionPattern} from "../compat";
import {defaults,normalizeApiBase,Settings} from "../shared";
import {$,ask,busy,button,input,status} from "../ui";
/* Настройки сохраняются сразу, как только их переключили. */
const EVERYWHERE={origins:["http://*/*","https://*/*"]};
let settings:Settings={...defaults},allowed=true;
export const current=()=>settings;
const save=async(next:Partial<Settings>)=>{settings={...settings,...next};await extensionApi.storage.local.set({settings})};
/** Есть ли у расширения доступ к серверу. Спросить нужно заранее: Firefox показывает запрос только сразу после нажатия. */
const check=async()=>{try{allowed=await extensionApi.permissions.contains({origins:[permissionPattern(settings.apiBase)]})}catch{allowed=true}};
export async function allowServer(){
 if(allowed)return;
 allowed=await extensionApi.permissions.request({origins:[permissionPattern(settings.apiBase)]});
 if(!allowed)throw Error("Без доступа к серверу Крючка это не проверить. Нажмите ещё раз и разрешите доступ.");
}
export async function setupSettings(){
 const stored=(await extensionApi.storage.local.get("settings")).settings as Partial<Settings>|undefined;settings={...defaults,...stored};await check();
 const auto=input("auto"),highlight=input("highlight"),address=input("api-base"),site=$<HTMLAnchorElement>("open-web");
 const refresh=()=>{auto.checked=settings.auto;highlight.checked=settings.highlight;address.value=settings.apiBase;site.href=settings.apiBase+"/"};refresh();
 highlight.onchange=()=>void save({highlight:highlight.checked});
 auto.onchange=()=>{
  if(auto.checked)void extensionApi.permissions.request(EVERYWHERE).then(async ok=>{auto.checked=ok;await save({auto:ok});status(ok?"":"Без разрешения читать сайты проверять их заранее не получится.",!ok)}).catch(()=>{auto.checked=false;status("Браузер не дал запросить разрешение. Включите доступ ко всем сайтам в настройках расширений.",true)});
  else void (async()=>{await save({auto:false});await ask({type:"STOP_AUTO"}).catch(()=>{});await extensionApi.permissions.remove(EVERYWHERE).catch(()=>{})})();
 };
 button("save-settings").onclick=()=>{
  let base:string;try{base=normalizeApiBase(address.value.trim()||defaults.apiBase)}catch(e){status((e as Error).message,true);return}
  // Запрос разрешения идёт первым делом: в Firefox он работает только сразу после нажатия.
  void busy("save-settings",async()=>{
   if(!await extensionApi.permissions.request({origins:[permissionPattern(base)]}))throw Error("Без доступа к этому адресу расширение с ним работать не сможет.");
   await save({apiBase:base});allowed=true;refresh();status("Адрес сохранён.");
  });
 };
}
