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
for(const url of ["https://e.mail.ru/inbox/","https://mail.yandex.ru/","https://mail.google.com/mail/u/0/","https://web.telegram.org/a/","https://www.messenger.com/t/1","https://vk.com/im","https://shop.example/my-account/","https://shop.example/user/login.php","https://passport.example.ru/","https://online-banking.example.com/"])test("private page "+url,()=>assert.equal(restricted(url),true));
// Раньше из-за слова в адресе Крючок молчал на целых сайтах.
for(const url of ["https://example.com/shop","https://news.mail.ru/politics/","https://shop.example/blog/kak-pridumat-login-i-parol/","https://shop.example/blog/e-mail-marketing-dlya-magazina","https://example.com/chatelet"])test("public page "+url,()=>assert.equal(restricted(url),false));
for(const text of ["2026-12-26 08:29:27 +0000","26.12.2026 08:29:27","Обновлено 26.12.2026, 08:29:27"])test("a date is not a countdown: "+text,()=>assert.equal(detect(text,"signals").length,0));
for(const text of ["00:14:59","До конца акции 00:14:59","Скидка −50% 23:59:59"])test("a countdown: "+text,()=>assert.ok(detect(text,"signals").some(x=>x.code==="K6")));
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
test("site examples are parsed",()=>assert.equal(examples.length,9));
for(const [,code,bait,honest] of examples)test("site example "+code,()=>{assert.ok(detect(bait,"signals").some(x=>x.code===code),bait);assert.equal(detect(honest,"signals").length,0,honest)});

// Дробление цены: платёж вместо полной суммы. Зарплаты, аренду и обычную подписку не трогаем.
for(const phrase of ["От 24 ₽ в мес","от 1 250 ₽/мес","4 платежа по 72 ₽","Всего 10 рублей в день","250 ₽ × 4 платежа","72 ₽ сейчас, остальное потом"])test("split price "+phrase,()=>assert.deepEqual(detect(phrase,"signals").map(x=>x.code),["K9"]));
for(const phrase of ["Подписка стоит 499 ₽ в месяц","Рассрочка на 12 месяцев без переплаты","Доставка от 99 ₽","Зарплата от 60 000 ₽ в месяц","Аренда от 1 500 ₽ в сутки","2 × 500 ₽"])test("ordinary price "+phrase,()=>assert.equal(detect(phrase,"signals").length,0));
test("consent and instalments are conditions",()=>{
 assert.deepEqual(detect("Нажимая кнопку, вы соглашаетесь на обработку персональных данных","privacy").map(x=>x.code),["V2-consent"]);
 assert.deepEqual(detect("Можно оформить в рассрочку на 12 месяцев","purchase").map(x=>x.code),["V1-credit"]);
});

// Условия, как их пишут на самом деле. Правила общие с сервером, см. tests/test_conditions_ru.py.
for(const [phrase,code] of [["По окончании подписка продлевается автоматически","V1-renewal"],["За выставление счёта взимается комиссия 49 рублей","V1-extra"],["Средства за неиспользованный период не возвращаются","V1-refund"]])test("real terms "+code,()=>assert.ok(detect(phrase,"purchase").some(x=>x.code===code),phrase));
for(const [phrase,code] of [["Срок хранения сведений не ограничен","V2-retention"],["Данные передаются в рекламных целях","V2-ads"]])test("real policy "+code,()=>assert.ok(detect(phrase,"privacy").some(x=>x.code===code),phrase));
