import { restricted, PolicyLink } from "./shared";

// Read visible public text only; never inspect .value, form inputs or messages.
export const PRIVATE_FORM='input[type="password"], [contenteditable="true"]';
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
export function safeText(el: HTMLElement): string {
    if(!visible(el)||el.closest('input,textarea,select,script,style,[contenteditable],[aria-hidden="true"]'))return "";
    if(el.querySelector(PERSONAL_FIELD))return "";
    const label=el.closest<HTMLLabelElement>("label");
    if(label?.control?.matches(PERSONAL_FIELD))return "";
    const value=(el.innerText||el.getAttribute("aria-label")||"").replace(/\s+/g," ").trim();
    return PII.test(value)?"":value;
}
export function safeHref(href: string): string|undefined {
    try{const u=new URL(href,location.href);if(!["http:","https:"].includes(u.protocol)||u.username||u.password||restricted(u.href))return;
      // Remove tracking/query parameters; never persist private URL parameters.
      return u.origin+u.pathname;
    }catch{return}
}
export function policyLinks():PolicyLink[]{
    const links:PolicyLink[]=[];const seen=new Set<string>();
    for(const a of Array.from(document.querySelectorAll<HTMLAnchorElement>("a[href]")).slice(0,2000)){
        const title=safeText(a);if(!/политик[а-яё]*\s+(?:конфиденциальност|обработк[а-яё]*\s+персональн)|privacy policy|data protection policy/i.test(title)&&!/privacy[-_/]policy|privacy-policy|politika-konfidencialnosti/i.test(a.pathname))continue;
        const url=safeHref(a.href);if(!url||seen.has(url))continue;seen.add(url);links.push({url,title:title.slice(0,140)||"Политика конфиденциальности"});if(links.length>=5)break;
    }return links;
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
