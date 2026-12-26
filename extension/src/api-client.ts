import {extensionApi} from "./compat";
import {BASE,defaults,normalizeApiBase} from "./shared";
import {fetchWithTimeout} from "../../shared/network";
import {browserFamily,permissionPattern} from "./compat";
export type ApiPath="check"|"analyze"|"source"|"text";
export interface IRestApi {request<T=unknown>(path:ApiPath,body:unknown,raw?:boolean):Promise<T>}
export class ApiClient implements IRestApi {
    async request<T=unknown>(path:ApiPath,body:unknown,raw=false):Promise<T>{
        const stored=await extensionApi.storage.local.get("settings");
        const settings={...defaults,...stored.settings as Partial<typeof defaults>|undefined};
        const base=normalizeApiBase(settings.apiBase||BASE);
        if(browserFamily()==="safari"||base!==BASE&&base!=="http://localhost:8000"){
            if(!await extensionApi.permissions.contains({origins:[permissionPattern(base)]}))throw Error("Браузер не пускает расширение на сервер Крючка. Нажмите кнопку ещё раз и разрешите доступ.");
        }
        const response=await fetchWithTimeout(base+"/api/v1/"+path,{method:"POST",headers:{"Content-Type":raw?"image/png":"application/json"},body:raw?body as BodyInit:JSON.stringify(body)},path==="check"?95000:45000).catch(()=>{throw Error("Сервер Крючка не отвечает. Проверка самой страницы работает и без него.")});
        const data=await response.json().catch(()=>({detail:"Сервер ответил непонятно. Попробуйте ещё раз."}));
        if(!response.ok)throw Error(typeof data.detail==="string"?data.detail:"Сервер не справился с запросом ("+response.status+").");
        return data as T;
    }
}
