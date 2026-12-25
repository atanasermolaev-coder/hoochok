export type Finding={id:string;code:string;title:string;quote:string;reason:string;level:"rule"|"structure";href?:string;selected?:boolean|null;confidence?:string}
export type PolicyLink={url:string;title:string}
export type ScanPage={url:string;findings:Finding[];skipped?:string;mode:string;optionsRead?:boolean|null;policyLinks?:PolicyLink[];warnings?:string[];status?:"complete"|"unavailable"|"partial";checkedAt?:string;completedAt?:string}
export const BASE="http://127.0.0.1:8000";
export type Settings={auto:boolean;highlight:boolean;apiBase:string}
export const defaults:Settings={auto:false,highlight:true,apiBase:BASE}
export function normalizeApiBase(value:string):string {const u=new URL(value);const local=["127.0.0.1","localhost"].includes(u.hostname);if((u.protocol!=="https:"&&!(local&&u.protocol==="http:"))||u.username||u.password||u.pathname!=="/"||u.search||u.hash)throw Error("Укажите HTTPS-адрес сервера без пути или локальный http://127.0.0.1:8000");return u.origin;}
export const restricted=(url:string)=>{try{const u=new URL(url);return !["http:","https:"].includes(u.protocol)||/(?:^|[.\/-])(?:chat|messages|messenger|mail|webmail|account|signin|sign-in|login|auth|oauth|password|wallet|banking)(?:[.\/-]|$)/iu.test(u.hostname+u.pathname)}catch{return true}};
export const rules:[string,string,RegExp,string][]=[
 ["K1","Страх и угроза",/потеряете всё|ужасные последствия|жизнь под угрозой|lose everything|devastating consequences/iu,"Давление страхом; проверьте фактический риск."],
 ["K2","Эмоциональная лексика",/шокирующ[\p{L}\p{N}_]*|сенсационн[\p{L}\p{N}_]*|невероятн[\p{L}\p{N}_]*|miraculous|unbelievable/iu,"Сильная оценочная формулировка."],
 ["K3","Навешивание ярлыков",/только (?:дураки|идиоты|неудачники)|only (?:idiots|fools|losers)/iu,"Оценка личности вместо довода."],
 ["K4","Ложная дилемма",/третьего не дано|только два варианта|there is no other choice/iu,"Возможно, существуют другие варианты."],
 ["K5","Кликбейт",/вы не поверите|что произошло дальше|you won.t believe|what happened next/iu,"Заголовок создаёт информационный пробел."],
 ["K6","Давящая срочность",/осталось\s*\d+\s*(?:секунд[\p{L}\p{N}_]*|минут[\p{L}\p{N}_]*|час[\p{L}\p{N}_]*)|только сегодня|последний шанс|успейте? куп|до конца акции|\b\d{1,2}:\d{2}:\d{2}\b|offer ends|limited time|today only|act now|\d+\s*minutes? left|(?:offer|sale|deal|discount) (?:ends|expires)|(?:reserved|held) for .{0,30}\d+\s*(?:minutes?|mins?|hours?|seconds?)|order within\s+\d+|(?:time left|time remaining|ends in|expires in)\s*[:\d]/iu,"Признак срочности. Настоящий ли таймер, не установлено."],
 ["K7","Дефицит и социальное давление",/остал(?:ось|ась)\s*(?:всего\s*)?(?:\d+|последн[\p{L}\p{N}_]*)\s*(?:шт[\p{L}\p{N}_]*|мест[\p{L}\p{N}_]*|товар[\p{L}\p{N}_]*)|уже купили\s*\d|сейчас смотрят\s*\d|only\s+\d+\s+(?:items?|rooms?|seats?)\s+left|selling fast|only\s+\d+\s*(?:left|in stock|available)|\b\d+\s*(?:items? |pieces? |units? )?left(?: in stock)?\b|low stock|limited stock|last one|high demand|(?:someone|\d+ people|a customer).{0,75}(?:purchased|bought|ordered)|(?:purchased|bought|ordered) .{0,50}(?:minutes?|hours?|days?) ago/iu,"Количество или популярность используются как довод."],
 ["K8","Стыдящий отказ",/нет[,!]?\s*(?:спасибо[,!]?\s*)?я\s+не\s+хочу\s+(?:экономить|выгод[\p{L}\p{N}_]*)|предпочитаю переплачивать|no[,!]?\s*(?:thanks[,!]?\s*)?i\s+(?:don.t want to save|prefer paying more)|no[,! ]*thanks.{0,35}(?:(?:pay|paying|spend|spending) (?:the )?full price|pay more|feel lucky|hate saving|don.t want (?:a |the )?(?:discount|deal|free|savings))|i(?:.d| would) rather (?:pay|spend) (?:more|full price)/iu,"Отказ представлен как неразумность."]
];
export const purchase:[string,string,RegExp,string][]=[
 ["V1-renewal","Автопродление",/автоматическ[\p{L}\p{N}_]* продлен|автопродлен|auto(?:matic(?:ally)?)?[- ]renew/iu,"Проверьте условия продления."],
 ["V1-recurring","Регулярное списание",/ежемесячн[\p{L}\p{N}_]*\s*(?:списан|плат|оплат)|каждый месяц|(?:\d[\d\s.,]*\s*(?:руб(?:л[её]й|ля|ь)?\.?|₽|€|\$|тенге|₸|доллар[\p{L}]*|евро))\s*(?:[\/]|в\s+|за\s+)\s*(?:мес(?:яц[\p{L}]*)?\.?|недел[\p{L}]*|год[\p{L}]*)|(?:[$€£]\s*\d[\d.,]*|\d[\d.,]*\s*(?:usd|eur|gbp))\s*(?:\/|per\s+|a\s+|every\s+)\s*(?:month|year|week)\b|billed (?:monthly|annually|weekly)|recurring (?:payment|charge|billing)/iu,"Уточните сумму и периодичность."],
 ["V1-extra","Дополнительная плата",/дополнительн[\p{L}\p{N}_]* (?:плат[\p{L}\p{N}_]*|комисси[\p{L}\p{N}_]*|услуг[\p{L}\p{N}_]*|сбор[\p{L}\p{N}_]*)|платн[\p{L}\p{N}_]* опци|service fee|additional fee|paid add[- ]on/iu,"Проверьте, включена ли сумма в цену."],
 ["V1-trial","Пробный период",/пробн[\p{L}\p{N}_]* период|бесплатн[\p{L}\p{N}_]* период|free trial/iu,"Проверьте, что происходит после пробного периода."],
 ["V1-trial-convert","Платный период после пробного",/(?:бесплатн[\p{L}]* период|пробн[\p{L}]* период|free trial|\d+\s+days? free).{0,110}(?:затем|далее|после|then|after).{0,75}(?:\d[\d.,]*\s*(?:₽|руб[\p{L}]*|USD|EUR|€|\$)|[$€£]\s*\d|списан[\p{L}]*|charged|billed)/iu,"Проверьте сумму, дату первого списания и условия отмены."],
 ["V1-cancel-channel","Способ отмены вне интерфейса",/(?:отмен[\p{L}]* подпис[\p{L}]*|отказ[\p{L}]* от подпис[\p{L}]*).{0,80}(?:по телефону|позвон|по электронной почте|обратиться в поддержку)|(?:cancel|cancellation).{0,45}(?:by phone|call us|contact support|by email)/iu,"Указан дополнительный канал отмены; проверьте доступность и срок."],
 ["V1-refund","Возврат",/возврат[\p{L}\p{N}_]* (?:денег|средств|товар[\p{L}\p{N}_]*)|refund|return policy/iu,"Изучите ограничения возврата."],
 ["V1-cancel","Отмена",/отмен[\p{L}\p{N}_]* подпис[\p{L}\p{N}_]*|cancel(?:lation)? (?:the |your )?subscription/iu,"Найдите понятный способ отмены."]
];
export const privacy:[string,string,RegExp,string][]=[
 ["V2-data","Собираемые данные",/собира[\p{L}\p{N}_]* .{0,80}(?:данны[\p{L}\p{N}_]*|информаци[\p{L}\p{N}_]*)|collect .{0,80}(?:data|information)/iu,"Уточните категории данных."],
 ["V2-purpose","Цели обработки",/цел[яьи][\p{L}\p{N}_]* обработки|для (?:предоставления|улучшения|аналитики)|to provide|purpose of processing/iu,"Проверьте конкретность цели."],
 ["V2-sharing","Передача третьим лицам",/третьи[\p{L}\p{N}_]* лиц[\p{L}\p{N}_]*|переда[\p{L}\p{N}_]* .{0,50}(?:данны[\p{L}\p{N}_]*|партн[её]р[\p{L}\p{N}_]*)|third[- ]part(?:y|ies)|share .{0,40}data/iu,"Проверьте кому передают данные."],
 ["V2-retention","Срок хранения",/хран[\p{L}\p{N}_]* .{0,70}(?:дн[\p{L}\p{N}_]*|месяц[\p{L}\p{N}_]*|лет|год[\p{L}\p{N}_]*|срок[\p{L}\p{N}_]*|необходим[\p{L}\p{N}_]*)|retain .{0,60}(?:days|months|years|necessary)/iu,"Уточните срок хранения."],
 ["V2-ads","Реклама и профилирование",/персонализированн[\p{L}\p{N}_]* реклам[\p{L}\p{N}_]*|таргетированн[\p{L}\p{N}_]* реклам[\p{L}\p{N}_]*|профилировани[\p{L}\p{N}_]*|targeted advertising|profiling/iu,"Проверьте возможность отказа."],
 ["V2-delete","Удаление данных",/удал[\p{L}\p{N}_]* (?:персональн[\p{L}\p{N}_]* )?данны[\p{L}\p{N}_]*|delete .{0,30}data|right to erasure/iu,"Найдите способ запроса удаления."]
];
export function detect(text:string,mode:string){
 const src=mode==="purchase"?purchase:mode==="privacy"?privacy:rules;
 return src.filter(([, ,r])=>r.test(text)).map(([code,title,,reason])=>({code,title,reason}));
}
