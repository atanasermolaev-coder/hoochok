"use strict";
(() => {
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
    ["V1-recurring", "\u0420\u0435\u0433\u0443\u043B\u044F\u0440\u043D\u043E\u0435 \u0441\u043F\u0438\u0441\u0430\u043D\u0438\u0435", /ежемесячн[\p{L}\p{N}_]*\s*(?:списан|плат|оплат)|каждый месяц|billed monthly|recurring payment/iu, "\u0423\u0442\u043E\u0447\u043D\u0438\u0442\u0435 \u0441\u0443\u043C\u043C\u0443 \u0438 \u043F\u0435\u0440\u0438\u043E\u0434\u0438\u0447\u043D\u043E\u0441\u0442\u044C."],
    ["V1-extra", "\u0414\u043E\u043F\u043E\u043B\u043D\u0438\u0442\u0435\u043B\u044C\u043D\u0430\u044F \u043F\u043B\u0430\u0442\u0430", /дополнительн[\p{L}\p{N}_]* (?:плат[\p{L}\p{N}_]*|комисси[\p{L}\p{N}_]*|услуг[\p{L}\p{N}_]*|сбор[\p{L}\p{N}_]*)|платн[\p{L}\p{N}_]* опци|service fee|additional fee|paid add[- ]on/iu, "\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435, \u0432\u043A\u043B\u044E\u0447\u0435\u043D\u0430 \u043B\u0438 \u0441\u0443\u043C\u043C\u0430 \u0432 \u0446\u0435\u043D\u0443."],
    ["V1-trial", "\u041F\u0440\u043E\u0431\u043D\u044B\u0439 \u043F\u0435\u0440\u0438\u043E\u0434", /пробн[\p{L}\p{N}_]* период|бесплатн[\p{L}\p{N}_]* период|free trial/iu, "\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435, \u0447\u0442\u043E \u043F\u0440\u043E\u0438\u0441\u0445\u043E\u0434\u0438\u0442 \u043F\u043E\u0441\u043B\u0435 \u043F\u0440\u043E\u0431\u043D\u043E\u0433\u043E \u043F\u0435\u0440\u0438\u043E\u0434\u0430."],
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

  // src/content.ts
  if (!window.__kruchokReady) {
    let clear = function() {
      for (const [el, p] of old) {
        el.style.outline = p.outline;
        el.style.outlineOffset = p.offset;
        if (p.title === null) el.removeAttribute("title");
        else el.setAttribute("title", p.title);
      }
      old.clear();
      targets.clear();
    }, mark = function(el, f) {
      if (!old.has(el)) old.set(el, { outline: el.style.outline, offset: el.style.outlineOffset, title: el.getAttribute("title") });
      el.style.outline = "2px solid #e97836";
      el.style.outlineOffset = "2px";
      el.title = "\u041A\u0440\u044E\u0447\u043E\u043A: " + f.title + ". " + f.reason;
    }, scan = function(mode, highlight) {
      clear();
      const url = location.origin + location.pathname;
      if (restricted(location.href) || document.querySelector('input[type="password"], [contenteditable="true"], input[autocomplete*="cc-number"]')) {
        last = { url, findings: [], mode, skipped: "\u0421\u0442\u0440\u0430\u043D\u0438\u0446\u0430 \u043C\u043E\u0436\u0435\u0442 \u0441\u043E\u0434\u0435\u0440\u0436\u0430\u0442\u044C \u0447\u0430\u0441\u0442\u043D\u044B\u0435 \u0438\u043B\u0438 \u043F\u043B\u0430\u0442\u0451\u0436\u043D\u044B\u0435 \u0434\u0430\u043D\u043D\u044B\u0435; \u0430\u043D\u0430\u043B\u0438\u0437 \u043E\u0442\u043A\u043B\u044E\u0447\u0451\u043D." };
        return last;
      }
      const findings = [];
      const seen = /* @__PURE__ */ new Set();
      const add = (el, code, title, quote, reason, level = "rule") => {
        const key = code + ":" + quote;
        if (seen.has(key) || findings.length >= 100) return;
        seen.add(key);
        const id = "f" + (findings.length + 1);
        const f = { id, code, title, quote: quote.slice(0, 320), reason, level, href: el.id ? url + "#" + encodeURIComponent(el.id) : url };
        findings.push(f);
        targets.set(id, el);
        if (highlight) mark(el, f);
      };
      const nodes = Array.from(document.querySelectorAll("h1,h2,h3,h4,p,button,a,label,li,span,div[role='button'],[aria-label]")).slice(0, 5e3);
      for (const el of nodes) {
        if (!visible(el) || el.closest("input,textarea,select,script,style,[contenteditable], [aria-hidden=true]")) continue;
        if (el.children.length > 0 && Array.from(el.children).some((c) => c.textContent?.trim() === el.textContent?.trim())) continue;
        const text = (el.innerText || el.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim();
        if (text.length < 3 || text.length > 500) continue;
        for (const f of detect(text, mode)) add(el, f.code, f.title, text, f.reason);
      }
      if (mode === "purchase") {
        for (const el of Array.from(document.querySelectorAll("input[type=checkbox]:checked")).slice(0, 100)) {
          if (!visible(el)) continue;
          const label = el.labels?.[0] || el.closest("label");
          const text = label?.textContent?.trim() || "";
          if (/дополнительн|страхов|подписк|платн|₽|руб\b|insurance|extra|paid|subscription|\$|fee/i.test(text)) add(label || el, "V1-preselected", "\u0417\u0430\u0440\u0430\u043D\u0435\u0435 \u0432\u044B\u0431\u0440\u0430\u043D\u0430 \u043F\u043B\u0430\u0442\u043D\u0430\u044F \u043E\u043F\u0446\u0438\u044F", text, "\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435, \u043D\u0443\u0436\u043D\u0430 \u043B\u0438 \u0434\u043E\u043F\u043E\u043B\u043D\u0438\u0442\u0435\u043B\u044C\u043D\u0430\u044F \u0443\u0441\u043B\u0443\u0433\u0430.", "structure");
        }
      }
      if (mode === "signals") {
        for (const el of nodes.filter((x) => x instanceof HTMLButtonElement || x.getAttribute("role") === "button")) {
          const txt = (el.innerText || "").trim();
          if (!/^(?:нет[, ]*спасибо|отказаться|отклонить|reject all|decline|no thanks)$/i.test(txt) || !visible(el)) continue;
          const group = el.parentElement;
          if (!group || group.children.length > 8) continue;
          const accept = Array.from(group.querySelectorAll("button,[role=button]")).find((x) => /принять|согласен|разрешить|accept|agree/i.test(x.innerText) && visible(x));
          if (accept) {
            const a = accept.getBoundingClientRect(), b = el.getBoundingClientRect();
            if (a.width * a.height > b.width * b.height * 1.6) add(el, "D2-asymmetry", "\u041C\u0435\u043D\u0435\u0435 \u0437\u0430\u043C\u0435\u0442\u043D\u044B\u0439 \u043E\u0442\u043A\u0430\u0437", txt, "\u041A\u043D\u043E\u043F\u043A\u0430 \u043E\u0442\u043A\u0430\u0437\u0430 \u0441\u0443\u0449\u0435\u0441\u0442\u0432\u0435\u043D\u043D\u043E \u043C\u0435\u043D\u044C\u0448\u0435 \u043A\u043D\u043E\u043F\u043A\u0438 \u0441\u043E\u0433\u043B\u0430\u0441\u0438\u044F; \u044D\u0442\u043E \u0441\u0438\u0433\u043D\u0430\u043B, \u043D\u0435 \u0434\u043E\u043A\u0430\u0437\u0430\u0442\u0435\u043B\u044C\u0441\u0442\u0432\u043E.", "structure");
          }
        }
      }
      last = { url, findings, mode };
      return last;
    };
    clear2 = clear, mark2 = mark, scan2 = scan;
    window.__kruchokReady = true;
    const targets = /* @__PURE__ */ new Map();
    const old = /* @__PURE__ */ new Map();
    let last = { url: "", findings: [], mode: "signals" };
    const visible = (el) => {
      const s = getComputedStyle(el), b = el.getBoundingClientRect();
      return s.visibility !== "hidden" && s.display !== "none" && b.width > 0 && b.height > 0;
    };
    chrome.runtime.onMessage.addListener((message, _sender, send) => {
      if (message?.type === "SCAN_PAGE") {
        try {
          send(scan(message.mode || "signals", Boolean(message.highlight)));
        } catch {
          send({ error: "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043F\u0440\u043E\u0430\u043D\u0430\u043B\u0438\u0437\u0438\u0440\u043E\u0432\u0430\u0442\u044C \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0443." });
        }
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
      if (message?.type === "CLEAR") {
        clear();
        last = { ...last, findings: [] };
        send({ ok: true });
        return;
      }
      if (message?.type === "GET_LAST") {
        send(last);
        return;
      }
    });
  }
  var clear2;
  var mark2;
  var scan2;
})();
