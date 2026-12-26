import { restricted } from "./shared";

// Read visible public text only; never inspect .value, form inputs or messages.
export const PRIVATE_FORM='input[type="password"], [contenteditable="true"]';
/**
 * Видно ли сейчас такое поле. Форма входа, спрятанная в меню магазина, чтению страницы не мешает: её содержимое Крючок всё равно не берёт.
 * Функция уходит и на страницу целиком, поэтому ни на что снаружи не опирается.
 */
export function fieldOpen(fields:string):boolean{
  return Array.from(document.querySelectorAll<HTMLElement>(fields)).some(el=>{
    const box=el.getBoundingClientRect();if(box.width<=0||box.height<=0||box.right<=0||box.left>=innerWidth)return false;
    for(let p:HTMLElement|null=el;p;p=p.parentElement){const s=getComputedStyle(p);if(s.display==="none"||Number(s.opacity)===0||p===el&&s.visibility!=="visible")return false}
    return true;
  });
}
export const PAYMENT_FIELD='input[autocomplete^="cc-" i], input[name*="cardnumber" i], input[name*="cvv" i], input[name*="cvc" i], input[name*="card_number" i]';
const PERSONAL_FIELD='input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]),textarea,select,'+PRIVATE_FORM+','+PAYMENT_FIELD;
const PII=/(?:[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?<!\d)(?:\d[ -]?){13,19}(?!\d)|(?:пароль|password|cvv|cvc)\s*[:=])/i;

export function visible(el: HTMLElement): boolean {
    const style=getComputedStyle(el), box=el.getBoundingClientRect();
    if(style.visibility==="hidden"||style.visibility==="collapse"||style.display==="none"||box.width<=0||box.height<=0)return false;
    // Visibility inherited through transparent or hidden containers matters.
    for(let p:HTMLElement|null=el;p;p=p.parentElement){
      const ps=getComputedStyle(p);if(p.hidden||ps.display==="none"||Number(ps.opacity)===0||p.getAttribute("aria-hidden")==="true")return false;
    }
    return true;
}
/** Можно ли читать этот элемент: он виден, это не поле ввода, и рядом нет личных данных. */
function open(el:HTMLElement):boolean {
    if(!visible(el)||el.closest('input,textarea,select,script,style,[contenteditable],[aria-hidden="true"]')||el.querySelector(PERSONAL_FIELD))return false;
    return !el.closest<HTMLLabelElement>("label")?.control?.matches(PERSONAL_FIELD);
}
const clean=(text:string)=>{const value=text.replace(/\s+/g," ").trim();return PII.test(value)?"":value};
export function safeText(el: HTMLElement): string {
    return open(el)?clean(el.innerText||el.getAttribute("aria-label")||""):"";
}
const SKIP=new Set(["SCRIPT","STYLE","NOSCRIPT","TEMPLATE","TEXTAREA","SELECT","OPTION","TITLE","KRUCHOK-MARKS","KRUCHOK-MAP"]);
export type TextBlock={el:HTMLElement;text:string};
/**
 * Куски текста так, как их видит человек: абзац, пункт списка, кнопка, подпись.
 * Идём от самого текста вверх до ближайшего блока, поэтому неважно, какими тегами свёрстана страница.
 * У вложенных блоков текст не повторяется: каждая фраза попадает в список один раз.
 */
export function textBlocks(limit:number):TextBlock[]{
    const found=new Map<HTMLElement,string>(),inline=new Map<HTMLElement,boolean>();let last:HTMLElement|undefined;
    const isInline=(el:HTMLElement)=>{let known=inline.get(el);if(known===undefined)inline.set(el,known=/^(?:inline|contents)/.test(getComputedStyle(el).display));return known};
    const walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);
    for(let n=walk.nextNode();n;n=walk.nextNode()){
        if(!(n instanceof Text)){
            if((n as Element).tagName==="BR"&&last)found.set(last,found.get(last)+" ");
            // Кнопка-картинка: текста внутри нет, но есть подпись.
            else if(n instanceof HTMLElement&&n.hasAttribute("aria-label")&&!n.textContent?.trim()&&found.size<limit)found.set(n,n.getAttribute("aria-label")!);
            continue;
        }
        let el=n.parentElement;if(!el||SKIP.has(el.tagName))continue;
        while(el.parentElement&&el!==document.body&&!/^(?:BUTTON|LABEL)$/.test(el.tagName)&&el.getAttribute("role")!=="button"&&isInline(el))el=el.parentElement;
        const text=found.get(el);if(text===undefined&&(found.size>=limit||!n.data.trim()))continue;
        found.set(el,(text||"")+n.data);last=el;
    }
    return Array.from(found,([el,text])=>({el,text:clean(text)})).filter(b=>b.text.length>=3&&/[\p{L}\d]/u.test(b.text)&&open(b.el));
}
export function safeHref(href: string): string|undefined {
    try{const u=new URL(href,location.href);if(!["http:","https:"].includes(u.protocol)||u.username||u.password||restricted(u.href))return;
      // Remove tracking/query parameters; never persist private URL parameters.
      return u.origin+u.pathname;
    }catch{return}
}
const DOCUMENT=/политик[а-яё]*\s+(?:конфиденциальност|обработк|приватност|в\s+(?:отношении|области|сфере))|(?:обработк|защит|положени|правил|услови|согласи)[а-яё]*\s+(?:[а-яё]+\s+){0,4}персональн[а-яё]*\s+данн|^(?:персональные данные|конфиденциальность)$|privacy (?:policy|notice|statement)|data protection|^privacy$/i;
export type PolicyLink={el:HTMLElement;/** Адрес документа. У кнопки, которая открывает его поверх страницы, адреса нет. */url?:string;title:string;/** Видно ли ссылку сейчас, или она спрятана в меню. */shown:boolean};
/** Ссылки и кнопки, за которыми лежит политика или согласие на обработку данных. */
export function policyLinks():PolicyLink[]{
    const links:PolicyLink[]=[],seen=new Set<string>();
    for(const el of Array.from(document.querySelectorAll<HTMLElement>("a[href],button,[role=button],[role=link]")).slice(0,4000)){
        const a=el instanceof HTMLAnchorElement?el:null,title=safeText(el);
        if(!(title.length<=160&&DOCUMENT.test(title))&&!(a&&/privacy|konfiden[ct]|personal[-_]?data|personaln/i.test(a.pathname)))continue;
        const url=a?safeHref(a.href):undefined;if(a&&!url)continue;
        const key=url||title.toLowerCase();if(seen.has(key))continue;seen.add(key);
        links.push({el,url,title:title.slice(0,140)||"Политика конфиденциальности",shown:Boolean(title)&&visible(el)});if(links.length>=8)break;
    }
    // Сначала то, что видно на странице.
    return links.sort((a,b)=>Number(b.shown)-Number(a.shown));
}
export function paidOptionText(el:HTMLElement):string{
    const native=el instanceof HTMLInputElement?el.labels?.[0]||el.closest<HTMLLabelElement>("label"):el;
    const aria=el.getAttribute("aria-labelledby")?.split(/\s+/).map(id=>document.getElementById(id)).filter(Boolean).map(x=>x instanceof HTMLElement?safeText(x):"").join(" ")||"";
    const label=((native&&safeText(native))||el.getAttribute("aria-label")||aria||"").replace(/\s+/g," ").trim();
    return label.length<=500&&!PII.test(label)&&/дополнительн|страхов|подписк|платн|₽|руб|insurance|extra|paid|subscription|\$|fee/i.test(label)?label:"";
}
export function selectedState(el:HTMLElement):boolean|null{
    if(el instanceof HTMLInputElement&&["checkbox","radio"].includes(el.type))return el.indeterminate?null:el.checked;
    const value=el.getAttribute("aria-checked")??el.getAttribute("aria-pressed")??el.getAttribute("aria-selected");return value==="true"?true:value==="false"?false:null;
}

/** Only markup-default selection is evidence of a default; current selections may be user choices. */
export function selectionKind(el:HTMLElement):"default"|"current"|"unknown"|"off" {
    const state=selectedState(el);
    if(state===null)return "unknown";
    if(!state)return "off";
    return el instanceof HTMLInputElement&&["checkbox","radio"].includes(el.type)&&el.defaultChecked?"default":"current";
}
