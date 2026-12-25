"use strict";
(() => {
  // src/shared.ts
  var defaults = { auto: false, highlight: true };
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

  // src/history.ts
  var KEY = "kruchokHistory";
  async function list() {
    const r = await chrome.storage.local.get(KEY);
    return Array.isArray(r[KEY]) ? r[KEY] : [];
  }
  async function add(mode, title, result) {
    const rows = await list();
    const item = { id: crypto.randomUUID(), date: (/* @__PURE__ */ new Date()).toISOString(), mode, title: title.slice(0, 250), result };
    await chrome.storage.local.set({ [KEY]: [item, ...rows].slice(0, 50) });
    return item;
  }
  async function remove(id) {
    await chrome.storage.local.set({ [KEY]: (await list()).filter((e) => e.id !== id) });
  }
  async function clear() {
    await chrome.storage.local.remove(KEY);
  }

  // src/popup.ts
  var $ = (id) => document.getElementById(id);
  var input = (id) => $(id);
  var text = (id) => $(id);
  var select = (id) => $(id);
  var button = (id) => $(id);
  var node = (tag, s, cls) => {
    const n = document.createElement(tag);
    if (s !== void 0) n.textContent = s;
    if (cls) n.className = cls;
    return n;
  };
  function add2(parent, tag, s, cls) {
    const el = node(tag, s, cls);
    parent.append(el);
    return el;
  }
  function status(s, error = false) {
    const el = $("status");
    el.hidden = !s;
    el.textContent = s;
    el.classList.toggle("error", error);
  }
  function safeLink(url, label) {
    const a = node("a", label);
    try {
      const u = new URL(url);
      if (["https:", "http:"].includes(u.protocol) && !u.username && !u.password) {
        a.href = u.href;
        a.target = "_blank";
        a.rel = "noreferrer";
      }
    } catch {
    }
    return a;
  }
  function act(label, fn) {
    const b = node("button", label, "secondary");
    b.onclick = fn;
    return b;
  }
  var tabId;
  var page;
  var fact;
  var manual = [];
  var origin = {};
  var settings = { ...defaults };
  var modeNames = { signals: "\u0421\u0438\u0433\u043D\u0430\u043B\u044B \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u044B", purchase: "\u0423\u0441\u043B\u043E\u0432\u0438\u044F \u043F\u043E\u043A\u0443\u043F\u043A\u0438", privacy: "\u041A\u043E\u043D\u0444\u0438\u0434\u0435\u043D\u0446\u0438\u0430\u043B\u044C\u043D\u043E\u0441\u0442\u044C" };
  function switchTab(name) {
    for (const b of document.querySelectorAll("[data-tab]")) b.classList.toggle("active", b.dataset.tab === name);
    for (const sec of document.querySelectorAll("main>section")) sec.hidden = sec.id !== name;
    if (name === "history") void renderHistory();
  }
  async function rpc(msg) {
    const r = await chrome.runtime.sendMessage(msg);
    if (r?.error) throw new Error(r.error);
    return r;
  }
  async function busy(id, fn) {
    const b = button(id);
    b.disabled = true;
    status("");
    try {
      await fn();
    } catch (e) {
      status(e instanceof Error ? e.message : "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0432\u044B\u043F\u043E\u043B\u043D\u0438\u0442\u044C \u043E\u043F\u0435\u0440\u0430\u0446\u0438\u044E", true);
    } finally {
      b.disabled = false;
    }
  }
  function renderPage(r) {
    page = r;
    const div = $("findings");
    div.replaceChildren();
    button("save-page").hidden = !!r.skipped;
    if (r.skipped) {
      add2(div, "p", r.skipped, "note");
      return;
    }
    add2(div, "h2", "\u041D\u0430\u0439\u0434\u0435\u043D\u043E: " + r.findings.length);
    if (!r.findings.length) add2(div, "p", "\u042F\u0432\u043D\u044B\u0435 \u043F\u0440\u0438\u0437\u043D\u0430\u043A\u0438 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u044B. \u042D\u0442\u043E \u043D\u0435 \u0433\u0430\u0440\u0430\u043D\u0442\u0438\u044F \u0431\u0435\u0437\u043E\u043F\u0430\u0441\u043D\u043E\u0441\u0442\u0438.", "note");
    const cats = {};
    for (const f of r.findings) cats[f.title] = (cats[f.title] || 0) + 1;
    const chips = add2(div, "div");
    for (const [k, v] of Object.entries(cats)) add2(chips, "span", k + " \xB7 " + v, "tag");
    if (r.mode === "privacy" || r.mode === "purchase") {
      for (const [, title, ,] of r.mode === "privacy" ? privacy : purchase) if (!cats[title]) add2(div, "p", title + ": \u0432\u044B\u0434\u0435\u0440\u0436\u043A\u0430 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u0430", "muted small");
    }
    for (const f of r.findings) {
      const card = add2(div, "div", void 0, "item");
      add2(card, "span", f.code + " \xB7 " + f.level, "tag");
      add2(card, "h3", f.title);
      add2(card, "p", f.quote, "quote");
      add2(card, "p", f.reason, "small");
      card.append(act("\u041D\u0430\u0439\u0442\u0438 \u043D\u0430 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0435", () => {
        if (tabId !== void 0) rpc({ type: "JUMP", tabId, id: f.id }).then((r2) => {
          if (!r2?.ok) status("\u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u0435 \u0430\u043D\u0430\u043B\u0438\u0437 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u044B.", true);
        }).catch((e) => status(e.message, true));
      }));
    }
  }
  function renderManual() {
    const d = $("manual-list");
    d.replaceChildren();
    manual.forEach((s, i) => {
      const x = add2(d, "div", void 0, "item");
      add2(x, "p", s.title);
      x.append(act("\u0423\u0434\u0430\u043B\u0438\u0442\u044C", () => {
        manual.splice(i, 1);
        renderManual();
      }));
    });
  }
  function renderFact(r) {
    fact = r;
    const d = $("fact-result");
    d.replaceChildren();
    button("save-fact").hidden = false;
    const names = { supported: "\u041F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0430\u0435\u0442\u0441\u044F \u0432 \u0438\u0441\u0442\u043E\u0447\u043D\u0438\u043A\u0435", contradicted: "\u0420\u0430\u0441\u0445\u043E\u0434\u0438\u0442\u0441\u044F \u0441 \u0438\u0441\u0442\u043E\u0447\u043D\u0438\u043A\u043E\u043C", partially_supported: "\u0427\u0430\u0441\u0442\u0438\u0447\u043D\u043E \u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0430\u0435\u0442\u0441\u044F", unverified: "\u041D\u0435\u0434\u043E\u0441\u0442\u0430\u0442\u043E\u0447\u043D\u043E \u0434\u0430\u043D\u043D\u044B\u0445" };
    add2(d, "h2", names[r.verdict] || r.verdict);
    add2(d, "p", r.explanation, "note");
    if (r.origin?.url) {
      const box = add2(d, "div", void 0, "item");
      box.append(safeLink(r.origin.url, r.origin.title || r.origin.url));
      add2(box, "p", (r.origin.author || "\u0410\u0432\u0442\u043E\u0440 \u043D\u0435 \u0443\u043A\u0430\u0437\u0430\u043D") + " \xB7 " + (r.origin.date || "\u0414\u0430\u0442\u0430 \u043D\u0435 \u0443\u043A\u0430\u0437\u0430\u043D\u0430"), "muted small");
      add2(box, "p", r.origin.note, "small");
    }
    r.advertising_review?.forEach((a) => {
      const box = add2(d, "div", void 0, "item");
      add2(box, "h3", a.kind);
      add2(box, "p", a.quote, "quote");
      add2(box, "p", a.question + " " + a.requirements);
      add2(box, "p", a.provided_hint ? "\u0415\u0441\u0442\u044C \u0443\u043F\u043E\u043C\u0438\u043D\u0430\u043D\u0438\u0435 \u043C\u0435\u0442\u043E\u0434\u0438\u043A\u0438/\u0443\u0441\u043B\u043E\u0432\u0438\u044F; \u043F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u0441\u043E\u0434\u0435\u0440\u0436\u0430\u043D\u0438\u0435." : "\u041C\u0435\u0442\u043E\u0434\u0438\u043A\u0430 \u0438\u043B\u0438 \u0443\u0441\u043B\u043E\u0432\u0438\u0435 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u044B.", "small");
    });
    if (r.provider_errors?.length) add2(d, "p", "\u041D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u044B: " + r.provider_errors.join(", "), "warning");
    r.sources?.forEach((s, i) => {
      const card = add2(d, "div", void 0, "item");
      add2(card, "span", "#" + (i + 1) + " " + (s.provider || ""), "tag");
      card.append(safeLink(s.url, s.title || s.url));
      add2(card, "p", [s.author, s.date, s.source_type].filter(Boolean).join(" \xB7 "), "muted small");
      add2(card, "p", s.snippet, "quote");
    });
    if (r.sources?.length > 1 && r.mode !== "compare") d.append(act("\u0421\u0440\u0430\u0432\u043D\u0438\u0442\u044C \u043D\u0430\u0439\u0434\u0435\u043D\u043D\u044B\u0435", () => {
      select("fact-mode").value = "compare";
      manual = r.sources.slice(0, 8).map((s) => ({ title: s.title, url: s.url, snippet: s.snippet, author: s.author, date: s.date }));
      renderManual();
      button("check").click();
    }));
    r.comparison?.forEach((c) => {
      const x = add2(d, "div", void 0, "item");
      add2(x, "h3", "#" + (c.a + 1) + " \u0438 #" + (c.b + 1));
      add2(x, "p", c.relation);
      add2(x, "p", c.quote_a, "quote");
      add2(x, "p", c.quote_b, "quote");
      add2(x, "p", "\u0427\u0438\u0441\u043B\u0430: " + (c.numbers_a.join(", ") || "\u2014") + " / " + (c.numbers_b.join(", ") || "\u2014"), "small");
    });
  }
  async function renderHistory() {
    const d = $("history-list");
    d.replaceChildren();
    const rows = await list();
    if (!rows.length) add2(d, "p", "\u0418\u0441\u0442\u043E\u0440\u0438\u044F \u043F\u0443\u0441\u0442\u0430.", "note");
    rows.forEach((r) => {
      const x = add2(d, "div", void 0, "item");
      add2(x, "span", r.mode + " \xB7 " + new Date(r.date).toLocaleString("ru-RU"), "tag");
      add2(x, "h3", r.title);
      const det = add2(x, "details");
      add2(det, "summary", "\u041F\u043E\u0434\u0440\u043E\u0431\u043D\u0435\u0435");
      add2(det, "pre", JSON.stringify(r.result, null, 2), "long");
      if (r.result?.url) det.append(safeLink(r.result.url, "\u0418\u0441\u0445\u043E\u0434\u043D\u0430\u044F \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0430"));
      x.append(act("\u0423\u0434\u0430\u043B\u0438\u0442\u044C", () => {
        void remove(r.id).then(renderHistory);
      }));
    });
  }
  async function init() {
    if (new URLSearchParams(location.search).has("panel")) document.body.classList.add("panel");
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    tabId = tabs[0]?.id;
    const x = await chrome.storage.local.get("settings");
    settings = { ...defaults, ...x.settings };
    input("auto").checked = settings.auto;
    input("highlight").checked = settings.highlight;
    for (const b of document.querySelectorAll("[data-tab]")) b.onclick = () => switchTab(b.dataset.tab);
    if (new URLSearchParams(location.search).get("mode") === "fact") {
      const pending = await rpc({ type: "GET_SELECTION" });
      if (pending) {
        text("claim").value = pending.text;
        tabId = pending.tabId ?? tabId;
        origin = pending.origin || {};
        if (origin.title || origin.url) add2($("fact"), "p", "\u0418\u0441\u0445\u043E\u0434\u043D\u0430\u044F \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0430: " + (origin.title || origin.url), "muted small");
      }
      switchTab("fact");
    } else if (tabId !== void 0) {
      try {
        const prev = await rpc({ type: "GET_LAST", tabId });
        if (prev?.findings?.length) {
          select("page-mode").value = prev.mode;
          renderPage(prev);
        }
      } catch {
      }
    }
    button("scan").onclick = () => void busy("scan", async () => {
      if (tabId === void 0) throw Error("\u041D\u0435\u0442 \u0430\u043A\u0442\u0438\u0432\u043D\u043E\u0439 \u0432\u043A\u043B\u0430\u0434\u043A\u0438");
      renderPage(await rpc({ type: "START_SCAN", tabId, mode: select("page-mode").value, highlight: settings.highlight }));
    });
    button("clear").onclick = () => void busy("clear", async () => {
      if (tabId !== void 0) await rpc({ type: "CLEAR", tabId });
      $("findings").replaceChildren();
      button("save-page").hidden = true;
      page = void 0;
      status("\u0420\u0430\u043C\u043A\u0438 \u0441\u043D\u044F\u0442\u044B");
    });
    button("save-page").onclick = () => void busy("save-page", async () => {
      if (page) {
        await add(modeNames[page.mode] || page.mode, page.url, page);
        status("\u0421\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u043E \u043B\u043E\u043A\u0430\u043B\u044C\u043D\u043E");
      }
    });
    button("add-source").onclick = () => {
      try {
        const url = new URL(input("manual-url").value);
        if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || !text("manual-snippet").value.trim() || manual.length >= 8) throw Error();
        manual.push({ title: input("manual-title").value || url.hostname, url: url.href, snippet: text("manual-snippet").value });
        input("manual-title").value = "";
        input("manual-url").value = "";
        text("manual-snippet").value = "";
        renderManual();
        status("");
      } catch {
        status("\u0423\u043A\u0430\u0436\u0438\u0442\u0435 \u0441\u0441\u044B\u043B\u043A\u0443, \u0432\u044B\u0434\u0435\u0440\u0436\u043A\u0443 \u0438 \u043D\u0435 \u0431\u043E\u043B\u0435\u0435 8 \u043C\u0430\u0442\u0435\u0440\u0438\u0430\u043B\u043E\u0432.", true);
      }
    };
    button("check").onclick = () => void busy("check", async () => {
      const claim = text("claim").value.trim();
      if (!claim) throw Error("\u0412\u0432\u0435\u0434\u0438\u0442\u0435 \u0443\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043D\u0438\u0435");
      const consent = input("consent").checked;
      input("consent").checked = false;
      renderFact(await rpc({ type: "CHECK", data: { claim, mode: select("fact-mode").value, allow_search: consent, sources: manual, origin } }));
    });
    button("save-fact").onclick = () => void busy("save-fact", async () => {
      if (fact) {
        await add("\u0418\u0441\u0442\u043E\u0447\u043D\u0438\u043A\u0438", fact.claim || text("claim").value, fact);
        status("\u0421\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u043E \u043B\u043E\u043A\u0430\u043B\u044C\u043D\u043E");
      }
    });
    button("capture").onclick = () => void busy("capture", async () => {
      if (tabId === void 0) throw Error("\u041D\u0435\u0442 \u0430\u043A\u0442\u0438\u0432\u043D\u043E\u0439 \u0432\u043A\u043B\u0430\u0434\u043A\u0438");
      const r = await rpc({ type: "CAPTURE", tabId });
      const d = $("shot-result");
      d.replaceChildren();
      add2(d, "div", r.scan.awmi.toFixed(3) + " / 1", "score");
      add2(d, "p", "AWMI \u2014 \u044D\u0432\u0440\u0438\u0441\u0442\u0438\u0447\u0435\u0441\u043A\u0438\u0439 \u0438\u043D\u0434\u0435\u043A\u0441, \u043D\u0435 \u0432\u0435\u0440\u043E\u044F\u0442\u043D\u043E\u0441\u0442\u044C \u043B\u0436\u0438.", "note");
      const wrap = add2(d, "div", void 0, "shot-wrap");
      const image = add2(wrap, "img");
      image.src = r.image;
      image.alt = "\u0421\u043D\u0438\u043C\u043E\u043A \u0432\u043A\u043B\u0430\u0434\u043A\u0438";
      const heat = add2(wrap, "img", void 0, "heat");
      heat.src = r.scan.heatmap;
      heat.alt = "\u041A\u0430\u0440\u0442\u0430 \u0432\u043D\u0438\u043C\u0430\u043D\u0438\u044F";
      for (const b of r.scan.blocks) {
        if (!b.techniques.length) continue;
        const box = add2(wrap, "span", void 0, "box");
        const [x2, y, x22, y2] = b.bbox;
        Object.assign(box.style, { left: 100 * x2 / r.scan.width + "%", top: 100 * y / r.scan.height + "%", width: 100 * (x22 - x2) / r.scan.width + "%", height: 100 * (y2 - y) / r.scan.height + "%" });
        const card = add2(d, "div", void 0, "item");
        add2(card, "h3", b.text);
        add2(card, "span", "\u0412\u043D\u0438\u043C\u0430\u043D\u0438\u0435: " + Math.round(b.attention * 100) + "%", "tag");
        for (const t of b.techniques) {
          add2(card, "p", t.code + " " + t.name);
          add2(card, "p", t.explanation + " " + t.advice, "small");
        }
      }
      d.append(act("\u0421\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C \u0442\u0435\u043A\u0441\u0442 \u0438 \u0438\u0442\u043E\u0433", () => {
        const { heatmap, ...result } = r.scan;
        void add("\u0421\u043D\u0438\u043C\u043E\u043A", "\u0421\u043D\u0438\u043C\u043E\u043A \u0432\u043A\u043B\u0430\u0434\u043A\u0438", result).then(() => status("\u0421\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u043E \u043B\u043E\u043A\u0430\u043B\u044C\u043D\u043E"));
      }));
    });
    button("save-settings").onclick = () => void busy("save-settings", async () => {
      let auto = input("auto").checked;
      if (auto && !settings.auto) {
        auto = await chrome.permissions.request({ origins: ["http://*/*", "https://*/*"] });
        input("auto").checked = auto;
        if (!auto) status("\u0420\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u0438\u0435 \u043D\u0435 \u043F\u0440\u0435\u0434\u043E\u0441\u0442\u0430\u0432\u043B\u0435\u043D\u043E; \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0447\u0435\u0441\u043A\u0438\u0439 \u0430\u043D\u0430\u043B\u0438\u0437 \u0432\u044B\u043A\u043B\u044E\u0447\u0435\u043D.", true);
      }
      if (!auto && settings.auto) {
        await chrome.permissions.remove({ origins: ["http://*/*", "https://*/*"] });
      }
      settings = { auto, highlight: input("highlight").checked };
      await chrome.storage.local.set({ settings });
      status("\u041D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u044B");
    });
    button("clear-history").onclick = () => void busy("clear-history", async () => {
      if (confirm("\u0423\u0434\u0430\u043B\u0438\u0442\u044C \u0432\u0441\u044E \u043B\u043E\u043A\u0430\u043B\u044C\u043D\u0443\u044E \u0438\u0441\u0442\u043E\u0440\u0438\u044E?")) {
        await clear();
        await renderHistory();
      }
    });
  }
  void init().catch((e) => status(e.message || "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043E\u0442\u043A\u0440\u044B\u0442\u044C \u043F\u0430\u043D\u0435\u043B\u044C.", true));
})();
