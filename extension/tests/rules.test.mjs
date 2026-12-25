import test from "node:test";
import assert from "node:assert/strict";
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
