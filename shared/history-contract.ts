/** Local history: preserve the timestamp of the check, not the save click. */
export type HistoryEntry = {
    id: string; date: string; checkedAt: string; savedAt: string; mode: string;
    title: string; subject: string; outcome: string; links: string[]; result: unknown;
};
function record(value: unknown): Record<string,unknown>{return value && typeof value==="object"&&!Array.isArray(value)?value as Record<string,unknown>:{};}
function nonempty(value: unknown):string{return typeof value==="string"?value:"";}
function safeUrl(value:unknown):string|undefined{
    try{if(typeof value!=="string")return;const u=new URL(value);if(!["https:","http:"].includes(u.protocol)||u.username||u.password)return;return u.href;}catch{return}
}
function validTimestamp(value:unknown):string|undefined{return typeof value==="string"&&!Number.isNaN(Date.parse(value))?value:undefined;}
export function makeEntry(mode:string,title:string,result:unknown):HistoryEntry{
    const r=record(result); const now=new Date().toISOString();
    const checkedAt=validTimestamp(r.completedAt)||validTimestamp(r.checkedAt)||now;
    const sources=Array.isArray(r.sources)?r.sources:[];const findings=Array.isArray(r.findings)?r.findings:[];const evidence=Array.isArray(r.evidence)?r.evidence:[];
    const urls=[r.url,record(r.origin).url,...sources.map(s=>record(s).url),...findings.map(s=>record(s).href),...evidence.map(e=>record(e).url)];
    const links=[...new Set(urls.map(safeUrl).filter((url):url is string=>Boolean(url)))].slice(0,100);
    // Screenshot and heatmap are transient; prevent accidentally persisting them as a whole result.
    const {heatmap,image,screenshot,...rest}=r;
    const outcome=nonempty(r.verdict)||nonempty(r.summary)||(typeof r.awmi==="number"?`AWMI ${r.awmi.toFixed(3)}`:`Найдено: ${findings.length}`);
    return {id:crypto.randomUUID(),date:checkedAt,checkedAt,savedAt:now,mode:nonempty(r.mode)||mode,title:title.slice(0,250),subject:nonempty(r.claim)||title.slice(0,2000),outcome,links,result:rest};
}
/** Legacy v1.0/1.1 entries are read without data loss and migrated lazily. */
export function migrateEntry(value:unknown):HistoryEntry|undefined{
    const item=record(value);if(typeof item.id!=="string"||typeof item.title!=="string")return;
    // Old entries had only the save timestamp. Do not invent a separate check time.
    const ts=validTimestamp(item.checkedAt)||validTimestamp(record(item.result).completedAt)||validTimestamp(item.date)||new Date().toISOString();
    const derived=makeEntry(nonempty(item.mode)||"История",item.title,item.result);
    return {...derived,id:item.id,date:ts,checkedAt:ts,savedAt:validTimestamp(item.savedAt)||validTimestamp(item.date)||ts,
        subject:nonempty(item.subject)||derived.subject,outcome:nonempty(item.outcome)||derived.outcome,links:Array.isArray(item.links)?item.links.map(safeUrl).filter((u):u is string=>Boolean(u)):derived.links};
}
