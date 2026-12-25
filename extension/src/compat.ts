/** Promise-based WebExtension API. Safari supports browser.* and chrome.*;
 * Firefox prefers browser.*, Chromium uses chrome.*. Do not guess URL schemes.
 */
const global = globalThis as typeof globalThis & {browser?:typeof chrome;chrome?:typeof chrome};
export const extensionApi: typeof chrome = (global.browser || global.chrome) as typeof chrome;

export function browserFamily():"chromium"|"safari"|"firefox"|"unknown" {
    try {
        const scheme=new URL(extensionApi.runtime.getURL("/")).protocol;
        if(scheme==="chrome-extension:")return "chromium";
        if(scheme==="safari-web-extension:")return "safari";
        if(scheme==="moz-extension:")return "firefox";
    } catch { /* test adapter or inactive API */ }
    return "unknown";
}

export function trustedExtensionSender(sender:chrome.runtime.MessageSender):boolean {
    if(sender.id && extensionApi.runtime.id)return sender.id===extensionApi.runtime.id;
    // Some WebExtension APIs omit sender.id for extension-owned documents.
    // Trust only the actual generated extension origin, never an arbitrary web URL.
    try {const actual=new URL(sender.url||"");const own=new URL(extensionApi.runtime.getURL("/"));return actual.protocol===own.protocol&&actual.host===own.host&&["chrome-extension:","safari-web-extension:","moz-extension:"].includes(own.protocol);}
    catch{return false;}
}

export type SessionTicket={text:string;origin:unknown;tabId:number;expires:number};
const localTickets=new Map<string,SessionTicket>();
function isTicket(value:unknown):value is SessionTicket {return !!value&&typeof value==="object"&&"text" in value&&typeof value.text==="string"&&"expires" in value&&typeof value.expires==="number"&&"tabId" in value&&typeof value.tabId==="number";}
/** Safari/Firefox background pages may unload. Session storage is optional;
 * if absent, tickets remain in memory only, and the user may paste the claim.
 * Never fall back to persistent localStorage for a private selection.
 */
export async function saveTicket(ticket:string,value:SessionTicket):Promise<void>{
    const key="pending:"+ticket;
    if(extensionApi.storage?.session){
        try{const all=await extensionApi.storage.session.get(null);const expired=Object.keys(all).filter(k=>k.startsWith("pending:")&&(!isTicket(all[k])||(all[k] as SessionTicket).expires<=Date.now()));if(expired.length)await extensionApi.storage.session.remove(expired);await extensionApi.storage.session.set({[key]:value});return;}catch{/* session denied: memory only */}
    }
    for(const [k,v] of localTickets)if(v.expires<=Date.now())localTickets.delete(k);
    localTickets.set(key,value);
}
export async function consumeTicket(ticket:string):Promise<SessionTicket|null>{
    if(typeof ticket!=="string"||!/^[a-f0-9-]{36}$/i.test(ticket))return null;
    const key="pending:"+ticket;
    if(extensionApi.storage?.session){try{const data=await extensionApi.storage.session.get(key);const value=data[key];await extensionApi.storage.session.remove(key);if(isTicket(value))return value.expires>Date.now()?value:null;}catch{/* memory fallback */}}
    const value=localTickets.get(key);localTickets.delete(key);return value&&value.expires>Date.now()?value:null;
}

/** Firefox does not accept a port in host permission match patterns.
 * The actual request still uses the exact user-configured origin.
 */
export function permissionPattern(base:string):string {
    const u=new URL(base);return browserFamily()==="chromium"?u.origin+"/*":u.protocol+"//"+u.hostname+"/*";
}
