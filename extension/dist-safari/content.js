"use strict";
(() => {
  // src/compat.ts
  var global = globalThis;
  var extensionApi = global.browser || global.chrome;

  // src/shared.ts
  var restricted = (url) => {
    try {
      const u = new URL(url);
      return !["http:", "https:"].includes(u.protocol) || /(?:^|[.\/-])(?:chat|messages|messenger|mail|webmail|account|signin|sign-in|login|auth|oauth|password|wallet|banking)(?:[.\/-]|$)/iu.test(u.hostname + u.pathname);
    } catch {
      return true;
    }
  };
  var rules = [
    ["K1", "\u0421\u0442\u0440\u0430\u0445 \u0438 \u0443\u0433\u0440\u043E\u0437\u0430", /потеряете всё|ужасные последствия|жизнь под угрозой|lose everything|devastating consequences/iu, "\u0414\u0430\u0432\u043B\u0435\u043D\u0438\u0435 \u0441\u0442\u0440\u0430\u0445\u043E\u043C; \u043F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u0444\u0430\u043A\u0442\u0438\u0447\u0435\u0441\u043A\u0438\u0439 \u0440\u0438\u0441\u043A."],
    ["K2", "\u042D\u043C\u043E\u0446\u0438\u043E\u043D\u0430\u043B\u044C\u043D\u0430\u044F \u043B\u0435\u043A\u0441\u0438\u043A\u0430", /шокирующ[\p{L}\p{N}_]*|сенсационн[\p{L}\p{N}_]*|невероятн[\p{L}\p{N}_]*|miraculous|unbelievable/iu, "\u0421\u0438\u043B\u044C\u043D\u0430\u044F \u043E\u0446\u0435\u043D\u043E\u0447\u043D\u0430\u044F \u0444\u043E\u0440\u043C\u0443\u043B\u0438\u0440\u043E\u0432\u043A\u0430."],
    ["K3", "\u041D\u0430\u0432\u0435\u0448\u0438\u0432\u0430\u043D\u0438\u0435 \u044F\u0440\u043B\u044B\u043A\u043E\u0432", /только (?:дураки|идиоты|неудачники)|only (?:idiots|fools|losers)/iu, "\u041E\u0446\u0435\u043D\u043A\u0430 \u043B\u0438\u0447\u043D\u043E\u0441\u0442\u0438 \u0432\u043C\u0435\u0441\u0442\u043E \u0434\u043E\u0432\u043E\u0434\u0430."],
    ["K4", "\u041B\u043E\u0436\u043D\u0430\u044F \u0434\u0438\u043B\u0435\u043C\u043C\u0430", /третьего не дано|только два варианта|there is no other choice/iu, "\u0412\u043E\u0437\u043C\u043E\u0436\u043D\u043E, \u0441\u0443\u0449\u0435\u0441\u0442\u0432\u0443\u044E\u0442 \u0434\u0440\u0443\u0433\u0438\u0435 \u0432\u0430\u0440\u0438\u0430\u043D\u0442\u044B."],
    ["K5", "\u041A\u043B\u0438\u043A\u0431\u0435\u0439\u0442", /вы не поверите|что произошло дальше|you won.t believe|what happened next/iu, "\u0417\u0430\u0433\u043E\u043B\u043E\u0432\u043E\u043A \u0441\u043E\u0437\u0434\u0430\u0451\u0442 \u0438\u043D\u0444\u043E\u0440\u043C\u0430\u0446\u0438\u043E\u043D\u043D\u044B\u0439 \u043F\u0440\u043E\u0431\u0435\u043B."],
    ["K6", "\u0414\u0430\u0432\u044F\u0449\u0430\u044F \u0441\u0440\u043E\u0447\u043D\u043E\u0441\u0442\u044C", /осталось\s*\d+\s*(?:секунд[\p{L}\p{N}_]*|минут[\p{L}\p{N}_]*|час[\p{L}\p{N}_]*)|только сегодня|последний шанс|успейте? куп|до конца акции|\b\d{1,2}:\d{2}:\d{2}\b|offer ends|limited time|today only|act now|\d+\s*minutes? left|(?:offer|sale|deal|discount) (?:ends|expires)|(?:reserved|held) for .{0,30}\d+\s*(?:minutes?|mins?|hours?|seconds?)|order within\s+\d+|(?:time left|time remaining|ends in|expires in)\s*[:\d]/iu, "\u041F\u0440\u0438\u0437\u043D\u0430\u043A \u0441\u0440\u043E\u0447\u043D\u043E\u0441\u0442\u0438. \u041D\u0430\u0441\u0442\u043E\u044F\u0449\u0438\u0439 \u043B\u0438 \u0442\u0430\u0439\u043C\u0435\u0440, \u043D\u0435 \u0443\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u043E."],
    ["K7", "\u0414\u0435\u0444\u0438\u0446\u0438\u0442 \u0438 \u0441\u043E\u0446\u0438\u0430\u043B\u044C\u043D\u043E\u0435 \u0434\u0430\u0432\u043B\u0435\u043D\u0438\u0435", /остал(?:ось|ась)\s*(?:всего\s*)?(?:\d+|последн[\p{L}\p{N}_]*)\s*(?:шт[\p{L}\p{N}_]*|мест[\p{L}\p{N}_]*|товар[\p{L}\p{N}_]*)|уже купили\s*\d|сейчас смотрят\s*\d|only\s+\d+\s+(?:items?|rooms?|seats?)\s+left|selling fast|only\s+\d+\s*(?:left|in stock|available)|\b\d+\s*(?:items? |pieces? |units? )?left(?: in stock)?\b|low stock|limited stock|last one|high demand|(?:someone|\d+ people|a customer).{0,75}(?:purchased|bought|ordered)|(?:purchased|bought|ordered) .{0,50}(?:minutes?|hours?|days?) ago/iu, "\u041A\u043E\u043B\u0438\u0447\u0435\u0441\u0442\u0432\u043E \u0438\u043B\u0438 \u043F\u043E\u043F\u0443\u043B\u044F\u0440\u043D\u043E\u0441\u0442\u044C \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u044E\u0442\u0441\u044F \u043A\u0430\u043A \u0434\u043E\u0432\u043E\u0434."],
    ["K8", "\u0421\u0442\u044B\u0434\u044F\u0449\u0438\u0439 \u043E\u0442\u043A\u0430\u0437", /нет[,!]?\s*(?:спасибо[,!]?\s*)?я\s+не\s+хочу\s+(?:экономить|выгод[\p{L}\p{N}_]*)|предпочитаю переплачивать|no[,!]?\s*(?:thanks[,!]?\s*)?i\s+(?:don.t want to save|prefer paying more)|no[,! ]*thanks.{0,35}(?:(?:pay|paying|spend|spending) (?:the )?full price|pay more|feel lucky|hate saving|don.t want (?:a |the )?(?:discount|deal|free|savings))|i(?:.d| would) rather (?:pay|spend) (?:more|full price)/iu, "\u041E\u0442\u043A\u0430\u0437 \u043F\u0440\u0435\u0434\u0441\u0442\u0430\u0432\u043B\u0435\u043D \u043A\u0430\u043A \u043D\u0435\u0440\u0430\u0437\u0443\u043C\u043D\u043E\u0441\u0442\u044C."]
  ];
  var purchase = [
    ["V1-renewal", "\u0410\u0432\u0442\u043E\u043F\u0440\u043E\u0434\u043B\u0435\u043D\u0438\u0435", /автоматическ[\p{L}\p{N}_]* продлен|автопродлен|auto(?:matic(?:ally)?)?[- ]renew/iu, "\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u0443\u0441\u043B\u043E\u0432\u0438\u044F \u043F\u0440\u043E\u0434\u043B\u0435\u043D\u0438\u044F."],
    ["V1-recurring", "\u0420\u0435\u0433\u0443\u043B\u044F\u0440\u043D\u043E\u0435 \u0441\u043F\u0438\u0441\u0430\u043D\u0438\u0435", /ежемесячн[\p{L}\p{N}_]*\s*(?:списан|плат|оплат)|каждый месяц|(?:\d[\d\s.,]*\s*(?:руб(?:л[её]й|ля|ь)?\.?|₽|€|\$|тенге|₸|доллар[\p{L}]*|евро))\s*(?:[\/]|в\s+|за\s+)\s*(?:мес(?:яц[\p{L}]*)?\.?|недел[\p{L}]*|год[\p{L}]*)|(?:[$€£]\s*\d[\d.,]*|\d[\d.,]*\s*(?:usd|eur|gbp))\s*(?:\/|per\s+|a\s+|every\s+)\s*(?:month|year|week)\b|billed (?:monthly|annually|weekly)|recurring (?:payment|charge|billing)/iu, "\u0423\u0442\u043E\u0447\u043D\u0438\u0442\u0435 \u0441\u0443\u043C\u043C\u0443 \u0438 \u043F\u0435\u0440\u0438\u043E\u0434\u0438\u0447\u043D\u043E\u0441\u0442\u044C."],
    ["V1-extra", "\u0414\u043E\u043F\u043E\u043B\u043D\u0438\u0442\u0435\u043B\u044C\u043D\u0430\u044F \u043F\u043B\u0430\u0442\u0430", /дополнительн[\p{L}\p{N}_]* (?:плат[\p{L}\p{N}_]*|комисси[\p{L}\p{N}_]*|услуг[\p{L}\p{N}_]*|сбор[\p{L}\p{N}_]*)|платн[\p{L}\p{N}_]* опци|service fee|additional fee|paid add[- ]on/iu, "\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435, \u0432\u043A\u043B\u044E\u0447\u0435\u043D\u0430 \u043B\u0438 \u0441\u0443\u043C\u043C\u0430 \u0432 \u0446\u0435\u043D\u0443."],
    ["V1-trial", "\u041F\u0440\u043E\u0431\u043D\u044B\u0439 \u043F\u0435\u0440\u0438\u043E\u0434", /пробн[\p{L}\p{N}_]* период|бесплатн[\p{L}\p{N}_]* период|free trial/iu, "\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435, \u0447\u0442\u043E \u043F\u0440\u043E\u0438\u0441\u0445\u043E\u0434\u0438\u0442 \u043F\u043E\u0441\u043B\u0435 \u043F\u0440\u043E\u0431\u043D\u043E\u0433\u043E \u043F\u0435\u0440\u0438\u043E\u0434\u0430."],
    ["V1-trial-convert", "\u041F\u043B\u0430\u0442\u043D\u044B\u0439 \u043F\u0435\u0440\u0438\u043E\u0434 \u043F\u043E\u0441\u043B\u0435 \u043F\u0440\u043E\u0431\u043D\u043E\u0433\u043E", /(?:бесплатн[\p{L}]* период|пробн[\p{L}]* период|free trial|\d+\s+days? free).{0,110}(?:затем|далее|после|then|after).{0,75}(?:\d[\d.,]*\s*(?:₽|руб[\p{L}]*|USD|EUR|€|\$)|[$€£]\s*\d|списан[\p{L}]*|charged|billed)/iu, "\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u0441\u0443\u043C\u043C\u0443, \u0434\u0430\u0442\u0443 \u043F\u0435\u0440\u0432\u043E\u0433\u043E \u0441\u043F\u0438\u0441\u0430\u043D\u0438\u044F \u0438 \u0443\u0441\u043B\u043E\u0432\u0438\u044F \u043E\u0442\u043C\u0435\u043D\u044B."],
    ["V1-cancel-channel", "\u0421\u043F\u043E\u0441\u043E\u0431 \u043E\u0442\u043C\u0435\u043D\u044B \u0432\u043D\u0435 \u0438\u043D\u0442\u0435\u0440\u0444\u0435\u0439\u0441\u0430", /(?:отмен[\p{L}]* подпис[\p{L}]*|отказ[\p{L}]* от подпис[\p{L}]*).{0,80}(?:по телефону|позвон|по электронной почте|обратиться в поддержку)|(?:cancel|cancellation).{0,45}(?:by phone|call us|contact support|by email)/iu, "\u0423\u043A\u0430\u0437\u0430\u043D \u0434\u043E\u043F\u043E\u043B\u043D\u0438\u0442\u0435\u043B\u044C\u043D\u044B\u0439 \u043A\u0430\u043D\u0430\u043B \u043E\u0442\u043C\u0435\u043D\u044B; \u043F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u0434\u043E\u0441\u0442\u0443\u043F\u043D\u043E\u0441\u0442\u044C \u0438 \u0441\u0440\u043E\u043A."],
    ["V1-refund", "\u0412\u043E\u0437\u0432\u0440\u0430\u0442", /возврат[\p{L}\p{N}_]* (?:денег|средств|товар[\p{L}\p{N}_]*)|refund|return policy/iu, "\u0418\u0437\u0443\u0447\u0438\u0442\u0435 \u043E\u0433\u0440\u0430\u043D\u0438\u0447\u0435\u043D\u0438\u044F \u0432\u043E\u0437\u0432\u0440\u0430\u0442\u0430."],
    ["V1-cancel", "\u041E\u0442\u043C\u0435\u043D\u0430", /отмен[\p{L}\p{N}_]* подпис[\p{L}\p{N}_]*|cancel(?:lation)? (?:the |your )?subscription/iu, "\u041D\u0430\u0439\u0434\u0438\u0442\u0435 \u043F\u043E\u043D\u044F\u0442\u043D\u044B\u0439 \u0441\u043F\u043E\u0441\u043E\u0431 \u043E\u0442\u043C\u0435\u043D\u044B."]
  ];
  var privacy = [
    ["V2-data", "\u0421\u043E\u0431\u0438\u0440\u0430\u0435\u043C\u044B\u0435 \u0434\u0430\u043D\u043D\u044B\u0435", /собира[\p{L}\p{N}_]* .{0,80}(?:данны[\p{L}\p{N}_]*|информаци[\p{L}\p{N}_]*)|collect .{0,80}(?:data|information)/iu, "\u0423\u0442\u043E\u0447\u043D\u0438\u0442\u0435 \u043A\u0430\u0442\u0435\u0433\u043E\u0440\u0438\u0438 \u0434\u0430\u043D\u043D\u044B\u0445."],
    ["V2-purpose", "\u0426\u0435\u043B\u0438 \u043E\u0431\u0440\u0430\u0431\u043E\u0442\u043A\u0438", /цел[яьи][\p{L}\p{N}_]* обработки|для (?:предоставления|улучшения|аналитики)|to provide|purpose of processing/iu, "\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u043A\u043E\u043D\u043A\u0440\u0435\u0442\u043D\u043E\u0441\u0442\u044C \u0446\u0435\u043B\u0438."],
    ["V2-sharing", "\u041F\u0435\u0440\u0435\u0434\u0430\u0447\u0430 \u0442\u0440\u0435\u0442\u044C\u0438\u043C \u043B\u0438\u0446\u0430\u043C", /третьи[\p{L}\p{N}_]* лиц[\p{L}\p{N}_]*|переда[\p{L}\p{N}_]* .{0,50}(?:данны[\p{L}\p{N}_]*|партн[её]р[\p{L}\p{N}_]*)|third[- ]part(?:y|ies)|share .{0,40}data/iu, "\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u043A\u043E\u043C\u0443 \u043F\u0435\u0440\u0435\u0434\u0430\u044E\u0442 \u0434\u0430\u043D\u043D\u044B\u0435."],
    ["V2-retention", "\u0421\u0440\u043E\u043A \u0445\u0440\u0430\u043D\u0435\u043D\u0438\u044F", /хран[\p{L}\p{N}_]* .{0,70}(?:дн[\p{L}\p{N}_]*|месяц[\p{L}\p{N}_]*|лет|год[\p{L}\p{N}_]*|срок[\p{L}\p{N}_]*|необходим[\p{L}\p{N}_]*)|retain .{0,60}(?:days|months|years|necessary)/iu, "\u0423\u0442\u043E\u0447\u043D\u0438\u0442\u0435 \u0441\u0440\u043E\u043A \u0445\u0440\u0430\u043D\u0435\u043D\u0438\u044F."],
    ["V2-ads", "\u0420\u0435\u043A\u043B\u0430\u043C\u0430 \u0438 \u043F\u0440\u043E\u0444\u0438\u043B\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435", /персонализированн[\p{L}\p{N}_]* реклам[\p{L}\p{N}_]*|таргетированн[\p{L}\p{N}_]* реклам[\p{L}\p{N}_]*|профилировани[\p{L}\p{N}_]*|targeted advertising|profiling/iu, "\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u0432\u043E\u0437\u043C\u043E\u0436\u043D\u043E\u0441\u0442\u044C \u043E\u0442\u043A\u0430\u0437\u0430."],
    ["V2-delete", "\u0423\u0434\u0430\u043B\u0435\u043D\u0438\u0435 \u0434\u0430\u043D\u043D\u044B\u0445", /удал[\p{L}\p{N}_]* (?:персональн[\p{L}\p{N}_]* )?данны[\p{L}\p{N}_]*|delete .{0,30}data|right to erasure/iu, "\u041D\u0430\u0439\u0434\u0438\u0442\u0435 \u0441\u043F\u043E\u0441\u043E\u0431 \u0437\u0430\u043F\u0440\u043E\u0441\u0430 \u0443\u0434\u0430\u043B\u0435\u043D\u0438\u044F."]
  ];
  function detect(text, mode) {
    const src = mode === "purchase" ? purchase : mode === "privacy" ? privacy : rules;
    return src.filter(([, , r]) => r.test(text)).map(([code, title, , reason]) => ({ code, title, reason }));
  }

  // src/dom.ts
  var PRIVATE_FORM = 'input[type="password"], [contenteditable="true"]';
  var PAYMENT_FIELD = 'input[autocomplete^="cc-" i], input[name*="cardnumber" i], input[name*="cvv" i], input[name*="cvc" i], input[name*="card_number" i]';
  var PERSONAL_FIELD = 'input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]),textarea,select,' + PRIVATE_FORM + "," + PAYMENT_FIELD;
  var PII = /(?:[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?<!\d)(?:\d[ -]?){13,19}(?!\d)|(?:пароль|password|cvv|cvc)\s*[:=])/i;
  function visible(el) {
    const style = getComputedStyle(el), box = el.getBoundingClientRect();
    if (style.visibility === "hidden" || style.visibility === "collapse" || style.display === "none" || box.width <= 0 || box.height <= 0) return false;
    for (let p = el; p; p = p.parentElement) {
      const ps = getComputedStyle(p);
      if (p.hidden || ps.display === "none" || Number(ps.opacity) === 0 || p.getAttribute("aria-hidden") === "true") return false;
    }
    return true;
  }
  function safeText(el) {
    if (!visible(el) || el.closest('input,textarea,select,script,style,[contenteditable],[aria-hidden="true"]')) return "";
    if (el.querySelector(PERSONAL_FIELD)) return "";
    const label = el.closest("label");
    if (label?.control?.matches(PERSONAL_FIELD)) return "";
    const value = (el.innerText || el.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim();
    return PII.test(value) ? "" : value;
  }
  function safeHref(href) {
    try {
      const u = new URL(href, location.href);
      if (!["http:", "https:"].includes(u.protocol) || u.username || u.password || restricted(u.href)) return;
      return u.origin + u.pathname;
    } catch {
      return;
    }
  }
  function policyLinks() {
    const links = [];
    const seen = /* @__PURE__ */ new Set();
    for (const a of Array.from(document.querySelectorAll("a[href]")).slice(0, 2e3)) {
      const title = safeText(a);
      if (!/политик[а-яё]*\s+(?:конфиденциальност|обработк[а-яё]*\s+персональн)|privacy policy|data protection policy/i.test(title) && !/privacy[-_/]policy|privacy-policy|politika-konfidencialnosti/i.test(a.pathname)) continue;
      const url = safeHref(a.href);
      if (!url || seen.has(url)) continue;
      seen.add(url);
      links.push({ url, title: title.slice(0, 140) || "\u041F\u043E\u043B\u0438\u0442\u0438\u043A\u0430 \u043A\u043E\u043D\u0444\u0438\u0434\u0435\u043D\u0446\u0438\u0430\u043B\u044C\u043D\u043E\u0441\u0442\u0438" });
      if (links.length >= 5) break;
    }
    return links;
  }
  function paidOptionText(el) {
    const native = el instanceof HTMLInputElement ? el.labels?.[0] || el.closest("label") : el;
    const aria = el.getAttribute("aria-labelledby")?.split(/\s+/).map((id) => document.getElementById(id)).filter(Boolean).map((x) => x instanceof HTMLElement ? safeText(x) : "").join(" ") || "";
    const label = (native && safeText(native) || el.getAttribute("aria-label") || aria || "").replace(/\s+/g, " ").trim();
    return label.length <= 500 && !PII.test(label) && /дополнительн|страхов|подписк|платн|₽|руб|insurance|extra|paid|subscription|\$|fee/i.test(label) ? label : "";
  }
  function selectedState(el) {
    if (el instanceof HTMLInputElement && ["checkbox", "radio"].includes(el.type)) return el.indeterminate ? null : el.checked;
    const value = el.getAttribute("aria-checked") ?? el.getAttribute("aria-pressed") ?? el.getAttribute("aria-selected");
    return value === "true" ? true : value === "false" ? false : null;
  }
  function selectionKind(el) {
    const state = selectedState(el);
    if (state === null) return "unknown";
    if (!state) return "off";
    return el instanceof HTMLInputElement && ["checkbox", "radio"].includes(el.type) && el.defaultChecked ? "default" : "current";
  }

  // src/content.ts
  if (!window.__kruchokReady) {
    let stopAuto = function() {
      observer?.disconnect();
      observer = void 0;
      if (timer !== void 0) clearTimeout(timer);
      timer = void 0;
    }, startAuto = function(highlight) {
      stopAuto();
      observer = new MutationObserver((changes) => {
        const meaningful = changes.some((change) => {
          if (change.type !== "attributes" || change.attributeName !== "class") return true;
          const target = change.target;
          const normalize = (v) => (v || "").split(/\s+/).filter((x) => x && x !== "kruchok-highlight-v12").sort().join(" ");
          return normalize(change.oldValue) !== normalize(target.getAttribute("class"));
        });
        if (!meaningful || timer !== void 0) return;
        timer = window.setTimeout(() => {
          timer = void 0;
          const result = scan("signals", highlight);
          if (result.skipped) stopAuto();
          void extensionApi.runtime.sendMessage({ type: "PAGE_UPDATE", count: result.findings.length, status: result.status }).catch(() => {
          });
        }, 700);
      });
      observer.observe(document.documentElement, { childList: true, characterData: true, attributes: true, attributeOldValue: true, attributeFilter: ["class", "style", "hidden", "aria-hidden", "aria-label", "aria-checked", "aria-pressed", "checked"], subtree: true });
    }, clear = function() {
      for (const el of marked) {
        el.classList.remove("kruchok-highlight-v12");
        const title = originalTitles.get(el);
        if (el.getAttribute("title")?.startsWith("\u041A\u0440\u044E\u0447\u043E\u043A: ")) {
          if (title === null || title === void 0) el.removeAttribute("title");
          else el.setAttribute("title", title);
        }
      }
      marked.clear();
      originalTitles.clear();
      targets.clear();
    }, mark = function(el, f) {
      if (!marked.has(el)) {
        originalTitles.set(el, el.getAttribute("title"));
        marked.add(el);
      }
      el.classList.add("kruchok-highlight-v12");
      el.title = "\u041A\u0440\u044E\u0447\u043E\u043A: " + f.title + ". " + f.reason;
    }, scan = function(mode, highlight) {
      const checkedAt = (/* @__PURE__ */ new Date()).toISOString();
      clear();
      const url = location.origin + location.pathname;
      const fail = (reason) => ({ url, findings: [], mode, skipped: reason, status: "unavailable", checkedAt, completedAt: (/* @__PURE__ */ new Date()).toISOString() });
      if (restricted(location.href) || document.querySelector(PRIVATE_FORM) || mode !== "purchase" && document.querySelector(PAYMENT_FIELD)) {
        last = fail("\u0421\u0442\u0440\u0430\u043D\u0438\u0446\u0430 \u043C\u043E\u0436\u0435\u0442 \u0441\u043E\u0434\u0435\u0440\u0436\u0430\u0442\u044C \u0447\u0430\u0441\u0442\u043D\u044B\u0435 \u0438\u043B\u0438 \u043F\u043B\u0430\u0442\u0451\u0436\u043D\u044B\u0435 \u0434\u0430\u043D\u043D\u044B\u0435; \u0430\u043D\u0430\u043B\u0438\u0437 \u043E\u0442\u043A\u043B\u044E\u0447\u0451\u043D.");
        return last;
      }
      const warnings = [];
      const findings = [];
      const seen = /* @__PURE__ */ new Set();
      let eligible = 0;
      let optionsRead = mode === "purchase" ? true : null;
      const add = (el, code, title, quote, reason, level = "rule", selected) => {
        const key = code + ":" + quote;
        if (seen.has(key) || findings.length >= 100) return;
        seen.add(key);
        const anchor = el.id ? url + "#" + encodeURIComponent(el.id) : url;
        const id = "f" + (findings.length + 1);
        const f = { id, code, title, quote: quote.slice(0, 320), reason, level, href: anchor, selected, confidence: level === "rule" ? "\u0421\u0438\u0433\u043D\u0430\u043B \u043F\u043E \u043F\u0440\u0430\u0432\u0438\u043B\u0443, \u043D\u0435 \u0432\u0435\u0440\u043E\u044F\u0442\u043D\u043E\u0441\u0442\u044C" : "\u0421\u0442\u0440\u0443\u043A\u0442\u0443\u0440\u043D\u044B\u0439 \u0441\u0438\u0433\u043D\u0430\u043B, \u0442\u0440\u0435\u0431\u0443\u0435\u0442 \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u0438" };
        findings.push(f);
        targets.set(id, el);
        if (highlight) mark(el, f);
      };
      const all = Array.from(document.querySelectorAll("h1,h2,h3,h4,h5,h6,p,button,a,label,li,span,summary,strong,small,div,[aria-label]"));
      const nodes = all.slice(0, 5e3);
      if (all.length > nodes.length) warnings.push("\u041F\u0440\u043E\u0441\u043C\u043E\u0442\u0440\u0435\u043D\u044B \u043D\u0435 \u0432\u0441\u0435 \u044D\u043B\u0435\u043C\u0435\u043D\u0442\u044B \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u044B (\u043B\u0438\u043C\u0438\u0442 5000).");
      if (mode === "purchase" && document.querySelector(PAYMENT_FIELD)) warnings.push("\u041E\u0431\u0440\u0430\u0431\u0430\u0442\u044B\u0432\u0430\u0435\u0442\u0441\u044F \u0442\u043E\u043B\u044C\u043A\u043E \u043F\u0443\u0431\u043B\u0438\u0447\u043D\u044B\u0439 \u0442\u0435\u043A\u0441\u0442 \u0443\u0441\u043B\u043E\u0432\u0438\u0439; \u043F\u043E\u043B\u044F \u043E\u043F\u043B\u0430\u0442\u044B \u0438 \u0441\u043E\u0434\u0435\u0440\u0436\u0430\u0449\u0438\u0435 \u0438\u0445 \u044D\u043B\u0435\u043C\u0435\u043D\u0442\u044B \u043F\u0440\u043E\u043F\u0443\u0449\u0435\u043D\u044B.");
      for (const el of nodes) {
        if (el.tagName === "DIV" && el.children.length && !el.hasAttribute("role") && !el.hasAttribute("aria-label")) continue;
        if (el.children.length > 0 && Array.from(el.children).some((c) => c.textContent?.trim() === el.textContent?.trim())) continue;
        const text = safeText(el);
        if (text.length < 3 || text.length > 500) continue;
        eligible++;
        for (const f of detect(text, mode)) add(el, f.code, f.title, text, f.reason);
        if (mode === "purchase" && /пробн|бесплатн|free trial|days? free/i.test(text)) {
          const next = el.nextElementSibling;
          if (next instanceof HTMLElement) {
            const neighbor = safeText(next);
            if (neighbor && text.length + neighbor.length <= 380) for (const f of detect(text + " " + neighbor, mode)) {
              if (f.code === "V1-trial-convert") add(el, f.code, f.title, text + " " + neighbor, f.reason);
            }
          }
        }
      }
      if (mode === "purchase") {
        const candidates = Array.from(document.querySelectorAll("input[type=checkbox],input[type=radio],[role=checkbox],[role=radio],[role=switch],[aria-pressed],[role=option][aria-selected]"));
        if (candidates.length > 100) optionsRead = false;
        for (const el of candidates.slice(0, 100)) {
          const label = el instanceof HTMLInputElement ? el.labels?.[0] || el.closest("label") : el;
          if (!visible(label || el)) continue;
          const text = paidOptionText(el);
          if (!text) continue;
          eligible++;
          const state = selectionKind(el);
          if (state === "unknown") {
            optionsRead = false;
            add(label || el, "V1-option-unknown", "\u0421\u043E\u0441\u0442\u043E\u044F\u043D\u0438\u0435 \u043F\u043B\u0430\u0442\u043D\u043E\u0439 \u043E\u043F\u0446\u0438\u0438 \u043D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u043E", text, "\u0418\u043D\u0442\u0435\u0440\u0444\u0435\u0439\u0441 \u043D\u0435 \u043F\u043E\u0437\u0432\u043E\u043B\u044F\u0435\u0442 \u043D\u0430\u0434\u0451\u0436\u043D\u043E \u043E\u043F\u0440\u0435\u0434\u0435\u043B\u0438\u0442\u044C \u0441\u043E\u0441\u0442\u043E\u044F\u043D\u0438\u0435 \u043F\u0435\u0440\u0435\u043A\u043B\u044E\u0447\u0430\u0442\u0435\u043B\u044F.", "structure", null);
          } else if (state === "default") add(label || el, "V1-preselected", "\u041F\u043B\u0430\u0442\u043D\u0430\u044F \u043E\u043F\u0446\u0438\u044F \u043E\u0442\u043C\u0435\u0447\u0435\u043D\u0430 \u043F\u043E \u0443\u043C\u043E\u043B\u0447\u0430\u043D\u0438\u044E \u0432 \u0440\u0430\u0437\u043C\u0435\u0442\u043A\u0435", text, "\u0418\u0441\u0445\u043E\u0434\u043D\u043E\u0435 \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435 \u044D\u043B\u0435\u043C\u0435\u043D\u0442\u0430 \u043E\u0442\u043C\u0435\u0447\u0435\u043D\u043E; \u043F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435, \u043D\u0443\u0436\u043D\u0430 \u043B\u0438 \u0443\u0441\u043B\u0443\u0433\u0430.", "structure", true);
          else if (state === "current") add(label || el, "V1-selected", "\u041F\u043B\u0430\u0442\u043D\u0430\u044F \u043E\u043F\u0446\u0438\u044F \u0441\u0435\u0439\u0447\u0430\u0441 \u0432\u044B\u0431\u0440\u0430\u043D\u0430", text, "\u041D\u0435\u043B\u044C\u0437\u044F \u043E\u043F\u0440\u0435\u0434\u0435\u043B\u0438\u0442\u044C, \u0432\u044B\u0431\u0440\u0430\u043B\u0438 \u043B\u0438 \u0435\u0451 \u0432\u044B \u0438\u043B\u0438 \u0441\u0430\u0439\u0442; \u043F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u0438\u0442\u043E\u0433\u043E\u0432\u0443\u044E \u0441\u0442\u043E\u0438\u043C\u043E\u0441\u0442\u044C.", "structure", true);
        }
        if (!optionsRead) warnings.push("\u041F\u0440\u043E\u0432\u0435\u0440\u043A\u0430 \u0437\u0430\u0440\u0430\u043D\u0435\u0435 \u0432\u044B\u0431\u0440\u0430\u043D\u043D\u044B\u0445 \u043E\u043F\u0446\u0438\u0439 \u043C\u043E\u0436\u0435\u0442 \u0431\u044B\u0442\u044C \u043D\u0435\u043F\u043E\u043B\u043D\u043E\u0439; \u043E\u0441\u0442\u0430\u043B\u044C\u043D\u044B\u0435 \u0443\u0441\u043B\u043E\u0432\u0438\u044F \u043F\u043E\u043A\u0430\u0437\u0430\u043D\u044B.");
      }
      if (mode === "signals") {
        for (const el of nodes.filter((x) => x instanceof HTMLButtonElement || x.getAttribute("role") === "button")) {
          const txt = safeText(el);
          if (!/^(?:нет[, ]*спасибо|отказаться|отклонить|reject all|decline|no thanks)$/i.test(txt)) continue;
          const group = el.parentElement;
          if (!group || group.children.length > 8) continue;
          const accept = Array.from(group.querySelectorAll("button,[role=button]")).find((x) => /принять|согласен|разрешить|accept|agree/i.test(safeText(x)));
          if (accept) {
            const a = accept.getBoundingClientRect(), b = el.getBoundingClientRect();
            if (a.width * a.height > b.width * b.height * 1.6) add(el, "D2-asymmetry", "\u041C\u0435\u043D\u0435\u0435 \u0437\u0430\u043C\u0435\u0442\u043D\u044B\u0439 \u043E\u0442\u043A\u0430\u0437", txt, "\u041A\u043D\u043E\u043F\u043A\u0430 \u043E\u0442\u043A\u0430\u0437\u0430 \u0441\u0443\u0449\u0435\u0441\u0442\u0432\u0435\u043D\u043D\u043E \u043C\u0435\u043D\u044C\u0448\u0435 \u043A\u043D\u043E\u043F\u043A\u0438 \u0441\u043E\u0433\u043B\u0430\u0441\u0438\u044F; \u044D\u0442\u043E \u0441\u0438\u0433\u043D\u0430\u043B, \u043D\u0435 \u0434\u043E\u043A\u0430\u0437\u0430\u0442\u0435\u043B\u044C\u0441\u0442\u0432\u043E.", "structure");
          }
        }
      }
      const links = mode === "privacy" ? policyLinks() : [];
      if (!eligible && !links.length) {
        last = fail("\u041D\u0430 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0435 \u043D\u0435\u0442 \u0434\u043E\u0441\u0442\u0443\u043F\u043D\u043E\u0433\u043E \u0442\u0435\u043A\u0441\u0442\u0430 \u0434\u043B\u044F \u0432\u044B\u0431\u0440\u0430\u043D\u043D\u043E\u0439 \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u0438. \u0420\u0435\u0437\u0443\u043B\u044C\u0442\u0430\u0442 \u043D\u0435 \u0441\u0444\u043E\u0440\u043C\u0438\u0440\u043E\u0432\u0430\u043D.");
        return last;
      }
      if (mode === "privacy" && links.length) warnings.push("\u041D\u0430\u0439\u0434\u0435\u043D\u044B \u0441\u0441\u044B\u043B\u043A\u0438 \u043D\u0430 \u043F\u043E\u043B\u0438\u0442\u0438\u043A\u0443. \u041E\u0442\u043A\u0440\u043E\u0439\u0442\u0435 \u043D\u0443\u0436\u043D\u044B\u0439 \u0434\u043E\u043A\u0443\u043C\u0435\u043D\u0442 \u0438 \u0437\u0430\u043F\u0443\u0441\u0442\u0438\u0442\u0435 \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u0443 \u043D\u0430 \u043D\u0451\u043C; \u0441\u0441\u044B\u043B\u043A\u0430 \u043D\u0435 \u043E\u0437\u043D\u0430\u0447\u0430\u0435\u0442, \u0447\u0442\u043E \u0432\u0435\u0441\u044C \u0434\u043E\u043A\u0443\u043C\u0435\u043D\u0442 \u0443\u0436\u0435 \u0438\u0437\u0443\u0447\u0435\u043D.");
      if (findings.length >= 100) warnings.push("\u0414\u043E\u0441\u0442\u0438\u0433\u043D\u0443\u0442 \u043B\u0438\u043C\u0438\u0442 \u043F\u0440\u0435\u0434\u0443\u043F\u0440\u0435\u0436\u0434\u0435\u043D\u0438\u0439; \u0440\u0435\u0437\u0443\u043B\u044C\u0442\u0430\u0442 \u043C\u043E\u0436\u0435\u0442 \u0431\u044B\u0442\u044C \u043D\u0435\u043F\u043E\u043B\u043D\u044B\u043C.");
      last = { url, findings, mode, optionsRead, policyLinks: links, warnings, status: warnings.length ? "partial" : "complete", checkedAt, completedAt: (/* @__PURE__ */ new Date()).toISOString() };
      return last;
    };
    stopAuto2 = stopAuto, startAuto2 = startAuto, clear2 = clear, mark2 = mark, scan2 = scan;
    window.__kruchokReady = true;
    const targets = /* @__PURE__ */ new Map();
    const marked = /* @__PURE__ */ new Set();
    const originalTitles = /* @__PURE__ */ new Map();
    const style = document.createElement("style");
    style.textContent = ".kruchok-highlight-v12 {outline:2px solid #e97836 !important;outline-offset:2px !important;}";
    document.head?.append(style);
    let last = { url: "", findings: [], mode: "signals", status: "unavailable" };
    let observer;
    let timer;
    extensionApi.runtime.onMessage.addListener((message, _sender, send) => {
      if (message?.type === "SCAN_PAGE") {
        try {
          stopAuto();
          const r = scan(message.mode || "signals", Boolean(message.highlight));
          if (message.auto && r.mode === "signals" && !r.skipped) startAuto(Boolean(message.highlight));
          send(r);
        } catch {
          send({ error: "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043F\u0440\u043E\u0430\u043D\u0430\u043B\u0438\u0437\u0438\u0440\u043E\u0432\u0430\u0442\u044C \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0443." });
        }
        return;
      }
      if (message?.type === "STOP_AUTO" || message?.type === "CLEAR") {
        stopAuto();
        clear();
        last = { ...last, findings: [], status: "unavailable" };
        send({ ok: true });
        return;
      }
      if (message?.type === "JUMP") {
        const el = targets.get(message.id);
        if (el) {
          el.scrollIntoView({ block: "center", behavior: "smooth" });
          el.focus({ preventScroll: true });
        }
        send({ ok: !!el });
        return;
      }
      if (message?.type === "GET_LAST") {
        send(last);
        return;
      }
    });
  }
  var stopAuto2;
  var startAuto2;
  var clear2;
  var mark2;
  var scan2;
})();
