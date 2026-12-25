/** Abort even on engines lacking AbortSignal.timeout; timers are always cleared. */
export async function fetchWithTimeout(input:RequestInfo|URL,init:RequestInit={},timeoutMs=45000):Promise<Response>{
    if(typeof AbortSignal.timeout==="function")return fetch(input,{...init,signal:AbortSignal.timeout(timeoutMs)});
    const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),timeoutMs);
    try{return await fetch(input,{...init,signal:controller.signal});}finally{clearTimeout(timer);}
}
