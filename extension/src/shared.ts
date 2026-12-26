import {TRICKS} from "../../shared/tricks";
import {CONDITIONS,RULES} from "./rules";
import type {Sure} from "./sureness";
export type Finding={id:string;code:string;title:string;/** Предложение, в котором нашлись слова. */quote:string;/** Сами слова: их подчёркиваем на странице. */phrase?:string;reason:string;advice?:string;color:string;level:"rule"|"structure";href?:string;/** Документ, на который ведёт ссылка: политика, условия. */link?:string;/** Что Крючок заметил, сравнив с прошлым разом. */note?:string;/** Насколько Крючок уверен, в процентах. В старых записях истории этого нет или записан только уровень. */sure?:number|Sure;selected?:boolean|null;/** Сколько раз то же самое встретилось на странице. */count?:number}
export type Mode="signals"|"purchase"|"privacy";
export type ScanPage={url:string;findings:Finding[];skipped?:string;/** Человек сам просил не проверять этот сайт. */paused?:boolean;mode:string;/** Сколько всего нашлось по каждому разделу. */counts?:Partial<Record<Mode,number>>;optionsRead?:boolean|null;warnings?:string[];status?:"complete"|"unavailable"|"partial";checkedAt?:string;completedAt?:string}
export const BASE="http://127.0.0.1:8000";
export type Settings={auto:boolean;highlight:boolean;apiBase:string;/** Сайты, которые просили не проверять. */skip:string[]}
export const defaults:Settings={auto:false,highlight:true,apiBase:BASE,skip:[]}
export function normalizeApiBase(value:string):string {const u=new URL(value);const local=["127.0.0.1","localhost"].includes(u.hostname);if((u.protocol!=="https:"&&!(local&&u.protocol==="http:"))||u.username||u.password||u.pathname!=="/"||u.search||u.hash)throw Error("Адрес должен начинаться с https:// и не содержать ничего после имени сайта. Для своего компьютера подойдёт http://127.0.0.1:8000");return u.origin;}
/** Имя сайта без www: так его и называют. */
export const siteOf=(url="")=>url.match(/^https?:\/\/([^/:?#]+)/)?.[1]?.replace(/^www\./,"").toLowerCase()||"";
/** Доступ ко всем сайтам: нужен, только если человек просит проверять каждую страницу. */
export const EVERYWHERE={origins:["http://*/*","https://*/*"]};
const PRIVATE=/^(?:my-?)?(?:chats?|messages?|messenger|im|mail|webmail|inbox|outlook|accounts?|sign-?in|log-?in|auth|oauth2?|passport|password|wallet|banking)$/i;
const POST=/^(?:e|m|id|touch|light|octavius)\.mail\.ru$|^web\.(?:telegram\.org|whatsapp\.com)$|^discord\.com$/i;
/**
 * Почта, переписка, вход и банк: такие страницы не читаем. Смотрим на слова адреса целиком:
 * новости на news.mail.ru и статья /kak-pridumat-login-i-parol сюда не относятся.
 */
export function restricted(url:string){
 try{
  const u=new URL(url);if(!["http:","https:"].includes(u.protocol))return true;
  const host=u.hostname.replace(/^www\./i,""),names=host.split("."),words=(part:string)=>{const list=part.split(/[-_]/);return PRIVATE.test(part)||list.length<=2&&list.some(w=>PRIVATE.test(w))};
  return POST.test(host)||names.slice(0,names.length>2?-2:-1).some(words)||u.pathname.split("/").some(part=>words(part.replace(/\.\w{2,5}$/,"")));
 }catch{return true}
}
/** Условия оплаты и работы с данными: это не уловки, поэтому у них один спокойный цвет. */
export const PLAIN="#e4e4e8";
export type Rule={code:string;title:string;tests:RegExp[];reason:string;advice?:string;color:string};
// Короткие формы, которые на странице встречаются без начала фразы.
const MORE:Record<string,RegExp[]>={K1:[/потеряете вс[её]|lose everything/giu],K8:[/предпочитаю переплачивать/giu]};
const tricks:Rule[]=TRICKS.map(t=>({code:t.code,title:t.name,reason:t.why,advice:t.advice,color:t.color,tests:[...(RULES[t.code]||[]).map(p=>new RegExp(p,"giu")),...(MORE[t.code]||[])]}));
export const purchase:[string,string,string][]=[
 ["V1-renewal","Автопродление","Подписка продлится, даже если вы о ней забудете."],
 ["V1-recurring","Регулярные списания","Деньги будут снимать снова и снова. Посмотрите сумму и день."],
 ["V1-extra","Дополнительная плата","Проверьте, входит ли она в цену."],
 ["V1-trial","Пробный период","Посмотрите, что будет, когда он кончится."],
 ["V1-trial-convert","После пробного придётся платить","Запомните сумму и день первого списания."],
 ["V1-cancel-channel","Отменить можно не на сайте","Придётся звонить или писать. Сохраните контакты заранее."],
 ["V1-refund","Возврат денег","Посмотрите, за что и в какой срок вернут."],
 ["V1-cancel","Отмена подписки","До оплаты проверьте, легко ли отменить."],
 ["V1-credit","Рассрочка или кредит","Посмотрите, сколько выйдет всего и что будет, если опоздать с платежом."]
];
export const privacy:[string,string,string][]=[
 ["V2-consent","Что считают согласием","Согласием могут считать нажатие кнопки или то, что вы остались на сайте."],
 ["V2-data","Какие данные собирают","Подумайте, зачем они этому сайту."],
 ["V2-purpose","Зачем собирают","Проверьте, названы ли цели прямо."],
 ["V2-sharing","Кому передают","Посмотрите, названы ли компании."],
 ["V2-retention","Сколько хранят","Проверьте, назван ли срок."],
 ["V2-ads","Реклама по вашим данным","Поищите, как от неё отказаться."],
 ["V2-delete","Как удалить данные","Запомните, куда писать."]
];
const plain=(list:[string,string,string][]):Rule[]=>list.map(([code,title,reason])=>({code,title,tests:[new RegExp(CONDITIONS[code],"giu")],reason,color:PLAIN}));
const MODES:Record<string,Rule[]>={signals:tricks,purchase:plain(purchase),privacy:plain(privacy)};
export type Hit={code:string;title:string;reason:string;advice?:string;color:string;phrase:string;at:number};
/** Что нашлось в тексте: по каждому правилу все непересекающиеся места, но не больше трёх. */
export function detect(text:string,mode:string):Hit[]{
 const hits:Hit[]=[];
 for(const {code,title,reason,advice,color,tests} of MODES[mode]||tricks){
  const spans:{at:number;end:number}[]=[];
  // «До конца акции» и цифры таймера рядом: для человека это одна фраза.
  for(const m of tests.flatMap(t=>Array.from(text.matchAll(t),m=>({at:m.index,end:m.index+m[0].length}))).sort((x,y)=>x.at-y.at)){
   const last=spans[spans.length-1];if(last&&m.at<=last.end+3)last.end=Math.max(last.end,m.end);else spans.push(m);
  }
  for(const s of spans.slice(0,3))hits.push({code,title,reason,advice,color,phrase:text.slice(s.at,s.end).trim(),at:s.at});
 }
 return hits;
}
/** Предложение вокруг найденных слов: длинный абзац в списке никто читать не станет. */
export function sentence(text:string,at:number,length:number,limit=180){
 const before=text.slice(0,at),after=text.slice(at+length);
 let from=Math.max(0,...Array.from(before.matchAll(/[.!?…;]\s+/gu),m=>m.index+m[0].length)),to=at+length+(after.match(/^.*?[.!?…](?=\s|$)/u)?.[0].length??after.length);
 if(to-from>limit){from=Math.max(from,at-Math.floor((limit-length)/2));to=Math.min(to,from+Math.max(limit,length))}
 return (from>0&&!/[.!?…;]\s$/u.test(text.slice(0,from))?"…":"")+text.slice(from,to).trim()+(to<text.length&&!/[.!?…]$/u.test(text.slice(from,to).trim())?"…":"");
}
