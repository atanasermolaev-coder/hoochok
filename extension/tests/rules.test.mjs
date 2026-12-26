import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {build} from "esbuild";
const result=await build({entryPoints:["src/shared.ts"],bundle:true,format:"esm",write:false,platform:"node"});
const shared=await import("data:text/javascript;base64,"+Buffer.from(result.outputFiles[0].text).toString("base64"));
const {detect,restricted,defaults}=shared;
for(const [phrase,code] of [["Только сегодня","K6"],["Осталось 2 минуты","K6"],["Осталось всего 2 штуки","K7"],["Нет, я не хочу экономить","K8"],["Вы не поверите","K5"],["Третьего не дано","K4"],["Только дураки","K3"],["Шокирующее открытие","K2"],["Ужасные последствия","K1"]])test(code+" "+phrase,()=>assert.ok(detect(phrase,"signals").some(x=>x.code===code)));
for(const phrase of ["Гарантия 12 месяцев","Открыть корзину","Стоимость 500 рублей","No thanks"])test("neutral "+phrase,()=>assert.equal(detect(phrase,"signals").length,0));
for(const [phrase,code] of [["Автоматическое продление","V1-renewal"],["Ежемесячное списание","V1-recurring"],["Дополнительная плата","V1-extra"],["Бесплатный пробный период","V1-trial"],["Возврат денег","V1-refund"],["Отмена подписки","V1-cancel"]])test(code,()=>assert.ok(detect(phrase,"purchase").some(x=>x.code===code)));
for(const [phrase,code] of [["Собираем персональные данные","V2-data"],["Для предоставления услуг","V2-purpose"],["Передача третьим лицам","V2-sharing"],["Храним данные 12 месяцев","V2-retention"],["Персонализированная реклама","V2-ads"],["Удаление данных","V2-delete"]])test(code,()=>assert.ok(detect(phrase,"privacy").some(x=>x.code===code)));
for(const url of ["https://mail.example.com/inbox","https://example.com/login","chrome://settings","https://chat.example.com","https://example.com/account"]){test("private page "+url,()=>assert.equal(restricted(url),true))}
test("public page",()=>assert.equal(restricted("https://example.com/shop"),false));
test("manual by default",()=>assert.equal(defaults.auto,false));

for(const phrase of ["Через 7 дней — 299 рублей в месяц", "Подписка стоит 499 ₽/мес.", "$9.99 per month", "15 USD per year"]){test("recurring "+phrase,()=>assert.ok(detect(phrase,"purchase").some(x=>x.code==="V1-recurring")))}
for(const phrase of ["Гарантия 12 месяцев", "Цена 499 рублей", "Доставка за 7 дней"]){test("no recurring "+phrase,()=>assert.ok(!detect(phrase,"purchase").some(x=>x.code==="V1-recurring")))}

test("remote API configuration requires HTTPS and no credentials/path",()=>{assert.equal(shared.normalizeApiBase('https://api.example.org'),'https://api.example.org');for(const u of ['http://api.example.org','https://user:pass@api.example.org','https://api.example.org/path','https://api.example.org/?secret=1'])assert.throws(()=>shared.normalizeApiBase(u));assert.equal(shared.normalizeApiBase('http://127.0.0.1:8000'),'http://127.0.0.1:8000')});
test("trial converts to explicit billed period",()=>assert.ok(detect("Free trial for 7 days. Then $9.99 per month","purchase").some(x=>x.code==="V1-trial-convert")));
test("free delivery is not a paid trial",()=>assert.ok(!detect("Free delivery in 7 days, then order again","purchase").some(x=>x.code==="V1-trial-convert")));
test("manual cancellation channel",()=>assert.ok(detect("Cancel your subscription by phone or call us","purchase").some(x=>x.code==="V1-cancel-channel")));

// Фразы с главной страницы сайта: расширение должно видеть то же, что обещает сайт.
const lures=await readFile(new URL("../../web/src/lures.ts",import.meta.url),"utf8");
const examples=[...lures.matchAll(/code:"(K\d)".*?bait:"([^"]+)",honest:"([^"]+)"/g)];
test("site examples are parsed",()=>assert.equal(examples.length,8));
for(const [,code,bait,honest] of examples)test("site example "+code,()=>{assert.ok(detect(bait,"signals").some(x=>x.code===code),bait);assert.equal(detect(honest,"signals").length,0,honest)});

// Условия, как их пишут на самом деле. Правила общие с сервером, см. tests/test_conditions_ru.py.
for(const [phrase,code] of [["По окончании подписка продлевается автоматически","V1-renewal"],["За выставление счёта взимается комиссия 49 рублей","V1-extra"],["Средства за неиспользованный период не возвращаются","V1-refund"]])test("real terms "+code,()=>assert.ok(detect(phrase,"purchase").some(x=>x.code===code),phrase));
for(const [phrase,code] of [["Срок хранения сведений не ограничен","V2-retention"],["Данные передаются в рекламных целях","V2-ads"]])test("real policy "+code,()=>assert.ok(detect(phrase,"privacy").some(x=>x.code===code),phrase));
