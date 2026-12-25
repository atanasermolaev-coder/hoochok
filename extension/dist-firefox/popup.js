"use strict";
(() => {
  // src/compat.ts
  var global = globalThis;
  var extensionApi = global.browser || global.chrome;
  function browserFamily() {
    try {
      const scheme = new URL(extensionApi.runtime.getURL("/")).protocol;
      if (scheme === "chrome-extension:") return "chromium";
      if (scheme === "safari-web-extension:") return "safari";
      if (scheme === "moz-extension:") return "firefox";
    } catch {
    }
    return "unknown";
  }
  function permissionPattern(base) {
    const u = new URL(base);
    return browserFamily() === "chromium" ? u.origin + "/*" : u.protocol + "//" + u.hostname + "/*";
  }

  // src/shared.ts
  var BASE = "http://127.0.0.1:8000";
  var defaults = { auto: false, highlight: true, apiBase: BASE };
  function normalizeApiBase(value) {
    const u = new URL(value);
    const local = ["127.0.0.1", "localhost"].includes(u.hostname);
    if (u.protocol !== "https:" && !(local && u.protocol === "http:") || u.username || u.password || u.pathname !== "/" || u.search || u.hash) throw Error("\u0423\u043A\u0430\u0436\u0438\u0442\u0435 HTTPS-\u0430\u0434\u0440\u0435\u0441 \u0441\u0435\u0440\u0432\u0435\u0440\u0430 \u0431\u0435\u0437 \u043F\u0443\u0442\u0438 \u0438\u043B\u0438 \u043B\u043E\u043A\u0430\u043B\u044C\u043D\u044B\u0439 http://127.0.0.1:8000");
    return u.origin;
  }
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

  // ../shared/history-contract.ts
  function record(value) {
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  }
  function nonempty(value) {
    return typeof value === "string" ? value : "";
  }
  function safeUrl(value) {
    try {
      if (typeof value !== "string") return;
      const u = new URL(value);
      if (!["https:", "http:"].includes(u.protocol) || u.username || u.password) return;
      return u.href;
    } catch {
      return;
    }
  }
  function validTimestamp(value) {
    return typeof value === "string" && !Number.isNaN(Date.parse(value)) ? value : void 0;
  }
  function makeEntry(mode, title, result) {
    const r = record(result);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const checkedAt = validTimestamp(r.completedAt) || validTimestamp(r.checkedAt) || now;
    const sources = Array.isArray(r.sources) ? r.sources : [];
    const findings = Array.isArray(r.findings) ? r.findings : [];
    const evidence = Array.isArray(r.evidence) ? r.evidence : [];
    const urls = [r.url, record(r.origin).url, ...sources.map((s) => record(s).url), ...findings.map((s) => record(s).href), ...evidence.map((e) => record(e).url)];
    const links = [...new Set(urls.map(safeUrl).filter((url) => Boolean(url)))].slice(0, 100);
    const { heatmap, image, screenshot, ...rest } = r;
    const outcome = nonempty(r.verdict) || nonempty(r.summary) || (typeof r.awmi === "number" ? `AWMI ${r.awmi.toFixed(3)}` : `\u041D\u0430\u0439\u0434\u0435\u043D\u043E: ${findings.length}`);
    return { id: crypto.randomUUID(), date: checkedAt, checkedAt, savedAt: now, mode: nonempty(r.mode) || mode, title: title.slice(0, 250), subject: nonempty(r.claim) || title.slice(0, 2e3), outcome, links, result: rest };
  }
  function migrateEntry(value) {
    const item = record(value);
    if (typeof item.id !== "string" || typeof item.title !== "string") return;
    const ts = validTimestamp(item.checkedAt) || validTimestamp(record(item.result).completedAt) || validTimestamp(item.date) || (/* @__PURE__ */ new Date()).toISOString();
    const derived = makeEntry(nonempty(item.mode) || "\u0418\u0441\u0442\u043E\u0440\u0438\u044F", item.title, item.result);
    return {
      ...derived,
      id: item.id,
      date: ts,
      checkedAt: ts,
      savedAt: validTimestamp(item.savedAt) || validTimestamp(item.date) || ts,
      subject: nonempty(item.subject) || derived.subject,
      outcome: nonempty(item.outcome) || derived.outcome,
      links: Array.isArray(item.links) ? item.links.map(safeUrl).filter((u) => Boolean(u)) : derived.links
    };
  }

  // src/history.ts
  var KEY = "kruchokHistory";
  var LocalHistory = class {
    async list() {
      const result = await extensionApi.storage.local.get(KEY);
      return Array.isArray(result[KEY]) ? result[KEY].map(migrateEntry).filter((x) => Boolean(x)) : [];
    }
    async add(mode, title, result) {
      const item = makeEntry(mode, title, result);
      await extensionApi.storage.local.set({ [KEY]: [item, ...await this.list()].slice(0, 50) });
      return item;
    }
    async remove(id) {
      await extensionApi.storage.local.set({ [KEY]: (await this.list()).filter((e) => e.id !== id) });
    }
    async clear() {
      await extensionApi.storage.local.remove(KEY);
    }
  };
  var store = new LocalHistory();
  var list = () => store.list();
  var add = (mode, title, result) => store.add(mode, title, result);
  var remove = (id) => store.remove(id);
  var clear = () => store.clear();

  // src/scan-view.ts
  function element(tag, text2, cls) {
    const el = document.createElement(tag);
    if (text2 !== void 0) el.textContent = text2;
    if (cls) el.className = cls;
    return el;
  }
  function append(p, tag, text2, cls) {
    const e = element(tag, text2, cls);
    p.append(e);
    return e;
  }
  function markText(p, block, tech) {
    let last = 0;
    for (const cue of tech.evidence.slice().sort((a, b) => a.start - b.start)) {
      if (cue.start < last || cue.end > block.text.length || cue.start >= cue.end) continue;
      p.append(document.createTextNode(block.text.slice(last, cue.start)), element("mark", block.text.slice(cue.start, cue.end)));
      last = cue.end;
    }
    p.append(document.createTextNode(block.text.slice(last)));
  }
  var ScanView = class {
    constructor(root, scan, screenshot, save) {
      this.root = root;
      this.scan = scan;
      this.screenshot = screenshot;
      this.save = save;
    }
    render() {
      const { root, scan } = this;
      root.replaceChildren();
      append(root, "div", `${scan.awmi.toFixed(3)} / 1`, "score");
      append(root, "p", "AWMI \u2014 \u044D\u0432\u0440\u0438\u0441\u0442\u0438\u0447\u0435\u0441\u043A\u0438\u0439 \u0438\u043D\u0434\u0435\u043A\u0441, \u043D\u0435 \u0432\u0435\u0440\u043E\u044F\u0442\u043D\u043E\u0441\u0442\u044C \u043B\u0436\u0438.", "note");
      const wrap = append(root, "div", void 0, "shot-wrap");
      const img = append(wrap, "img");
      img.src = this.screenshot;
      img.alt = "\u0421\u043D\u0438\u043C\u043E\u043A \u0432\u043A\u043B\u0430\u0434\u043A\u0438";
      const heat = append(wrap, "img", void 0, "heat");
      heat.src = scan.heatmap;
      heat.alt = "\u041A\u0430\u0440\u0442\u0430 \u0432\u043D\u0438\u043C\u0430\u043D\u0438\u044F";
      const controls = append(root, "div", void 0, "row");
      const toggle = append(controls, "button", "\u041A\u0430\u0440\u0442\u0430 \u0432\u043A\u043B/\u0432\u044B\u043A\u043B", "secondary");
      toggle.onclick = () => {
        heat.hidden = !heat.hidden;
      };
      const detail = append(root, "div", void 0, "item");
      const markers = /* @__PURE__ */ new Map();
      const select2 = (block) => {
        for (const [id, button2] of markers) button2.setAttribute("aria-pressed", String(id === block.id));
        detail.replaceChildren();
        append(detail, "h3", block.text);
        append(detail, "p", `\u0414\u043E\u043B\u044F \u0432\u043D\u0438\u043C\u0430\u043D\u0438\u044F: ${Math.round(block.attention * 100)}%; \u0432\u043A\u043B\u0430\u0434 ${block.contribution.toFixed(3)}; OCR ${Math.round(block.ocr_confidence * 100)}%`, "small");
        if (!block.techniques.length) append(detail, "p", "\u042F\u0432\u043D\u044B\u0435 \u043F\u0440\u0438\u0437\u043D\u0430\u043A\u0438 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u044B; \u044D\u0442\u043E \u043D\u0435 \u0433\u0430\u0440\u0430\u043D\u0442\u0438\u044F \u0431\u0435\u0437\u043E\u043F\u0430\u0441\u043D\u043E\u0441\u0442\u0438.", "note");
        for (const tech of block.techniques) {
          append(detail, "h3", `${tech.code} \xB7 ${tech.name}`);
          append(detail, "p", `${tech.confidence} \xB7 \u0441\u0438\u043B\u0430 \u0441\u0438\u0433\u043D\u0430\u043B\u0430 ${(tech.score * 100).toFixed(0)}% (\u043D\u0435 \u043A\u0430\u043B\u0438\u0431\u0440\u043E\u0432\u0430\u043D\u043D\u0430\u044F \u0432\u0435\u0440\u043E\u044F\u0442\u043D\u043E\u0441\u0442\u044C)`, "small");
          const cues = append(detail, "p", void 0, "quote");
          markText(cues, block, tech);
          append(detail, "p", tech.explanation + " " + tech.advice, "small");
        }
      };
      for (const block of scan.blocks) {
        const button2 = append(wrap, "button", void 0, "box scan-marker");
        button2.type = "button";
        button2.setAttribute("aria-label", "\u041E\u0431\u044A\u044F\u0441\u043D\u0438\u0442\u044C \u0431\u043B\u043E\u043A: " + block.text.slice(0, 100));
        button2.style.borderColor = block.techniques.length ? "#e97836" : "#64748b";
        const [x, y, x2, y2] = block.bbox;
        Object.assign(button2.style, { left: 100 * x / scan.width + "%", top: 100 * y / scan.height + "%", width: 100 * (x2 - x) / scan.width + "%", height: 100 * (y2 - y) / scan.height + "%" });
        button2.onclick = () => select2(block);
        markers.set(block.id, button2);
      }
      const top = append(root, "div", void 0, "item");
      append(top, "h3", "\u0422\u0440\u0438 \u0432\u0435\u0434\u0443\u0449\u0438\u0445 \u0441\u0438\u0433\u043D\u0430\u043B\u0430");
      if (!scan.top_blocks.length) append(top, "p", "\u0412\u044B\u0440\u0430\u0436\u0435\u043D\u043D\u044B\u0445 \u0441\u0438\u0433\u043D\u0430\u043B\u043E\u0432 \u043D\u0435\u0442.", "small");
      for (const id of scan.top_blocks) {
        const block = scan.blocks.find((b) => b.id === id);
        if (!block) continue;
        const button2 = append(top, "button", `${block.text.slice(0, 110)} \xB7 ${block.contribution.toFixed(3)}`, "secondary");
        button2.onclick = () => select2(block);
      }
      const all = append(root, "details");
      append(all, "summary", "\u0412\u0441\u0435 \u0442\u0435\u043A\u0441\u0442\u043E\u0432\u044B\u0435 \u0431\u043B\u043E\u043A\u0438");
      for (const b of scan.blocks) {
        const btn = append(all, "button", b.text.slice(0, 130), "secondary");
        btn.onclick = () => select2(b);
      }
      const first = scan.blocks.find((b) => b.id === scan.top_blocks[0]) || scan.blocks[0];
      if (first) select2(first);
      for (const warning of scan.warnings) append(root, "p", warning, "small muted");
      const save = append(root, "button", "\u0421\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C \u0442\u0435\u043A\u0441\u0442 \u0438 \u0438\u0442\u043E\u0433", "secondary");
      save.onclick = () => {
        const { heatmap, ...result } = scan;
        this.save(result);
      };
    }
  };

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
    const r = await extensionApi.runtime.sendMessage(msg);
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
    button("save-page").hidden = !!r.skipped || !r.findings.length;
    if (r.skipped) {
      add2(div, "p", r.skipped, "note");
      return;
    }
    add2(div, "h2", "\u041D\u0430\u0439\u0434\u0435\u043D\u043E: " + r.findings.length);
    for (const w of r.warnings || []) add2(div, "p", w, "note");
    if (r.optionsRead === false) add2(div, "p", "\u0421\u043E\u0441\u0442\u043E\u044F\u043D\u0438\u0435 \u0447\u0430\u0441\u0442\u0438 \u043F\u0435\u0440\u0435\u043A\u043B\u044E\u0447\u0430\u0442\u0435\u043B\u0435\u0439 \u043D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u043E.", "warning");
    for (const link of r.policyLinks || []) {
      const d = add2(div, "div", void 0, "item");
      d.append(safeLink(link.url, link.title));
      add2(d, "p", "\u041E\u0442\u043A\u0440\u043E\u0439\u0442\u0435 \u043F\u043E\u043B\u0438\u0442\u0438\u043A\u0443 \u0438 \u043F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u043E\u0442\u0434\u0435\u043B\u044C\u043D\u0443\u044E \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0443.", "small");
    }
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
      add2(card, "span", f.code + " \xB7 " + (f.confidence || f.level), "tag");
      add2(card, "h3", f.title);
      add2(card, "p", f.quote, "quote");
      add2(card, "p", f.reason, "small");
      if (f.selected === null && f.code === "V1-option-unknown") add2(card, "p", "\u0412\u044B\u0431\u043E\u0440: \u043D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u043E", "small");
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
    button("save-fact").hidden = r.mode === "verify" && r.verdict === "unverified";
    const names = { supported: "\u0424\u0430\u043A\u0442\u0447\u0435\u043A: \u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043D\u043E", contradicted: "\u0424\u0430\u043A\u0442\u0447\u0435\u043A: \u043E\u043F\u0440\u043E\u0432\u0435\u0440\u0433\u043D\u0443\u0442\u043E", partially_supported: "\u0424\u0430\u043A\u0442\u0447\u0435\u043A: \u0447\u0430\u0441\u0442\u0438\u0447\u043D\u043E \u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043D\u043E", unverified: "\u041D\u0435\u0434\u043E\u0441\u0442\u0430\u0442\u043E\u0447\u043D\u043E \u0434\u0430\u043D\u043D\u044B\u0445" };
    add2(d, "h2", names[r.verdict] || r.verdict);
    add2(d, "p", r.explanation, "note");
    if (r.origin?.url) {
      const box = add2(d, "div", void 0, "item");
      box.append(safeLink(r.origin.url, r.origin.title || r.origin.url));
      add2(box, "p", (r.origin.author || "\u0410\u0432\u0442\u043E\u0440 \u043D\u0435 \u0443\u043A\u0430\u0437\u0430\u043D") + " \xB7 " + (r.origin.date || "\u0414\u0430\u0442\u0430 \u043D\u0435 \u0443\u043A\u0430\u0437\u0430\u043D\u0430"), "muted small");
      add2(box, "p", r.origin.note, "small");
      for (const ref of r.origin.origins || []) box.append(safeLink(ref, "\u0421\u0441\u044B\u043B\u043A\u0430 \u0438\u0437 \u0438\u0441\u0445\u043E\u0434\u043D\u043E\u0439 \u043F\u0443\u0431\u043B\u0438\u043A\u0430\u0446\u0438\u0438"));
      for (const q of r.origin.fragments || []) add2(box, "p", q, "quote");
    }
    r.advertising_review?.forEach((a) => {
      const box = add2(d, "div", void 0, "item");
      add2(box, "h3", a.kind);
      add2(box, "p", a.quote, "quote");
      add2(box, "p", a.question + " " + a.requirements);
      add2(box, "p", a.provided_hint ? "\u0415\u0441\u0442\u044C \u0443\u043F\u043E\u043C\u0438\u043D\u0430\u043D\u0438\u0435 \u043C\u0435\u0442\u043E\u0434\u0438\u043A\u0438/\u0443\u0441\u043B\u043E\u0432\u0438\u044F; \u043F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u0441\u043E\u0434\u0435\u0440\u0436\u0430\u043D\u0438\u0435." : "\u041C\u0435\u0442\u043E\u0434\u0438\u043A\u0430 \u0438\u043B\u0438 \u0443\u0441\u043B\u043E\u0432\u0438\u0435 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u044B.", "small");
      for (const c of a.evidence_candidates || []) box.append(safeLink(c.url, c.title + " (\u043A\u0430\u043D\u0434\u0438\u0434\u0430\u0442)"));
    });
    if (r.provider_errors?.length) add2(d, "p", "\u041D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u044B: " + r.provider_errors.join(", "), "warning");
    r.sources?.forEach((s, i) => {
      const card = add2(d, "div", void 0, "item");
      add2(card, "span", "#" + (i + 1) + " " + (s.provider || ""), "tag");
      card.append(safeLink(s.url, s.title || s.url));
      add2(card, "p", [s.author, s.date, s.source_type].filter(Boolean).join(" \xB7 "), "muted small");
      if (s.review) {
        add2(card, "p", s.review.claim, "quote");
        add2(card, "p", s.review.publisher + ": " + s.review.rating + " \xB7 " + (s.review.match === "exact" ? "\u0421\u043E\u0432\u043F\u0430\u0434\u0430\u0435\u0442 \u0444\u043E\u0440\u043C\u0443\u043B\u0438\u0440\u043E\u0432\u043A\u0430" : "\u0421\u0432\u044F\u0437\u0430\u043D\u043D\u044B\u0439 \u0442\u0435\u0437\u0438\u0441; \u043D\u0435 \u0438\u0442\u043E\u0433 \u0432\u0430\u0448\u0435\u0439 \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u0438"), "small");
      } else add2(card, "p", s.snippet || "\u041E\u0442\u043A\u0440\u043E\u0439\u0442\u0435 \u043E\u0440\u0438\u0433\u0438\u043D\u0430\u043B \u0434\u043B\u044F \u043F\u043E\u0434\u0440\u043E\u0431\u043D\u043E\u0441\u0442\u0435\u0439.", "quote");
      for (const d2 of s.evidence?.differences || []) add2(card, "p", d2.note + (d2.unit ? " " + d2.claim_values.join(", ") + " / " + d2.source_values.join(", ") + " (" + d2.unit + ")" : ""), "small");
      if (s.evidence?.semantic_similarity != null) {
        add2(card, "p", "\u0421\u043C\u044B\u0441\u043B\u043E\u0432\u0430\u044F \u0431\u043B\u0438\u0437\u043E\u0441\u0442\u044C: " + s.evidence.semantic_similarity.toFixed(2) + " \xB7 \u043D\u0435 \u0432\u0435\u0440\u0434\u0438\u043A\u0442", "small");
        if (s.evidence.semantic_excerpt && s.evidence.semantic_excerpt !== s.snippet) add2(card, "p", s.evidence.semantic_excerpt, "quote");
      }
      for (const ref of s.origins || []) card.append(safeLink(ref, "\u0421\u0432\u044F\u0437\u0430\u043D\u043D\u044B\u0439 \u043F\u0435\u0440\u0432\u043E\u0438\u0441\u0442\u043E\u0447\u043D\u0438\u043A (\u043A\u0430\u043D\u0434\u0438\u0434\u0430\u0442)"));
      for (const q of (s.fragments || []).filter((q2) => q2 !== s.snippet)) add2(card, "p", q, "quote");
    });
    if (r.sources?.length > 1 && r.mode !== "compare") d.append(act("\u0421\u0440\u0430\u0432\u043D\u0438\u0442\u044C \u043D\u0430\u0439\u0434\u0435\u043D\u043D\u044B\u0435", () => {
      select("fact-mode").value = "compare";
      manual = r.sources.slice(0, 8).map((s) => ({ title: s.title, url: s.url, snippet: s.review?.claim || s.snippet, author: s.author, date: s.date, origins: s.origins, fragments: s.fragments }));
      renderManual();
      button("check").click();
    }));
    r.warnings?.forEach((w) => add2(d, "p", w, "muted small"));
    r.comparison?.forEach((c) => {
      const x = add2(d, "div", void 0, "item");
      add2(x, "h3", "#" + (c.a + 1) + " \u0438 #" + (c.b + 1));
      add2(x, "p", c.relation);
      for (const d2 of c.differences || []) add2(x, "p", d2.note + (d2.unit ? " " + d2.claim_values.join(", ") + " / " + d2.source_values.join(", ") + " (" + d2.unit + ")" : ""), "small");
      if (c.semantic_similarity != null) add2(x, "p", "\u0421\u043C\u044B\u0441\u043B\u043E\u0432\u0430\u044F \u0431\u043B\u0438\u0437\u043E\u0441\u0442\u044C: " + c.semantic_similarity.toFixed(2), "small");
      add2(x, "p", c.quote_a, "quote");
      add2(x, "p", c.quote_b, "quote");
      add2(x, "p", "\u0427\u0438\u0441\u043B\u0430: " + (c.numbers_a.join(", ") || "\u2014") + " / " + (c.numbers_b.join(", ") || "\u2014"), "small");
      for (const common of c.common_origins || []) x.append(safeLink(common, "\u041E\u0431\u0449\u0430\u044F \u0441\u0441\u044B\u043B\u043A\u0430"));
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
      for (const url of r.links) det.append(safeLink(url, "\u0418\u0441\u0442\u043E\u0447\u043D\u0438\u043A"));
      x.append(act("\u0423\u0434\u0430\u043B\u0438\u0442\u044C", () => {
        void remove(r.id).then(renderHistory);
      }));
    });
  }
  async function init() {
    if (new URLSearchParams(location.search).has("panel")) document.body.classList.add("panel");
    const tabs = await extensionApi.tabs.query({ active: true, currentWindow: true });
    tabId = tabs[0]?.id;
    const x = await extensionApi.storage.local.get("settings");
    settings = { ...defaults, ...x.settings };
    input("auto").checked = settings.auto;
    input("highlight").checked = settings.highlight;
    input("api-base").value = settings.apiBase;
    for (const b of document.querySelectorAll("[data-tab]")) b.onclick = () => switchTab(b.dataset.tab);
    if (new URLSearchParams(location.search).get("mode") === "fact") {
      const pending = await rpc({ type: "GET_SELECTION", ticket: new URLSearchParams(location.search).get("ticket") });
      if (pending) {
        text("claim").value = pending.text;
        tabId = pending.tabId ?? tabId;
        origin = pending.origin || {};
        if (origin.title || origin.url) add2($("fact"), "p", "\u0418\u0441\u0445\u043E\u0434\u043D\u0430\u044F \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0430: " + (origin.title || origin.url), "muted small");
      } else status("\u0412\u044B\u0434\u0435\u043B\u0435\u043D\u0438\u0435 \u0438\u0441\u0442\u0435\u043A\u043B\u043E \u0438\u043B\u0438 \u0444\u043E\u043D \u0432\u044B\u0433\u0440\u0443\u0437\u0438\u043B\u0441\u044F. \u0412\u0441\u0442\u0430\u0432\u044C\u0442\u0435 \u043F\u0443\u0431\u043B\u0438\u0447\u043D\u044B\u0439 \u0442\u0435\u0437\u0438\u0441 \u0432\u0440\u0443\u0447\u043D\u0443\u044E.", true);
      switchTab("fact");
    } else if (tabId !== void 0) {
      try {
        const prev = await rpc({ type: "GET_LAST", tabId });
        if (prev && prev.status !== "unavailable") {
          select("page-mode").value = prev.mode;
          renderPage(prev);
        }
      } catch {
      }
    }
    button("grant-server").onclick = () => {
      try {
        const base = normalizeApiBase(input("api-base").value || defaults.apiBase);
        void extensionApi.permissions.request({ origins: [permissionPattern(base)] }).then((ok) => status(ok ? "\u0414\u043E\u0441\u0442\u0443\u043F \u043A \u0441\u0435\u0440\u0432\u0435\u0440\u0443 \u0440\u0430\u0437\u0440\u0435\u0448\u0451\u043D. \u0421\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u0435 \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438." : "\u0420\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u0438\u0435 \u043D\u0435 \u043F\u0440\u0435\u0434\u043E\u0441\u0442\u0430\u0432\u043B\u0435\u043D\u043E.", !ok), () => status("\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0437\u0430\u043F\u0440\u043E\u0441\u0438\u0442\u044C \u0440\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u0438\u0435. \u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 \u0441\u0430\u0439\u0442\u043E\u0432 \u0440\u0430\u0441\u0448\u0438\u0440\u0435\u043D\u0438\u044F \u0432 \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0435.", true));
      } catch (e) {
        status(String(e), true);
      }
    };
    button("read-selection").onclick = () => void busy("read-selection", async () => {
      if (tabId === void 0) throw Error("\u041D\u0435\u0442 \u0430\u043A\u0442\u0438\u0432\u043D\u043E\u0439 \u0432\u043A\u043B\u0430\u0434\u043A\u0438");
      const r = await rpc({ type: "READ_SELECTED_TEXT", tabId });
      text("claim").value = r.text;
      origin = r.origin;
      fact = void 0;
      button("save-fact").hidden = true;
      $("fact-result").replaceChildren();
    });
    button("scan").onclick = () => void busy("scan", async () => {
      if (tabId === void 0) throw Error("\u041D\u0435\u0442 \u0430\u043A\u0442\u0438\u0432\u043D\u043E\u0439 \u0432\u043A\u043B\u0430\u0434\u043A\u0438");
      page = void 0;
      button("save-page").hidden = true;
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
    button("read-source").onclick = () => void busy("read-source", async () => {
      if (manual.length >= 8) throw Error("\u041D\u0435 \u0431\u043E\u043B\u0435\u0435 8 \u043C\u0430\u0442\u0435\u0440\u0438\u0430\u043B\u043E\u0432");
      const source = await rpc({ type: "READ_SOURCE", data: { url: input("manual-url").value, claim: text("claim").value, allow_read: true } });
      manual.push(source);
      renderManual();
      input("manual-url").value = "";
      input("manual-title").value = "";
      text("manual-snippet").value = "";
    });
    button("check").onclick = () => void busy("check", async () => {
      const claim = text("claim").value.trim();
      if (!claim) throw Error("\u0412\u0432\u0435\u0434\u0438\u0442\u0435 \u0443\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043D\u0438\u0435");
      const consent = input("consent").checked, readConsent = input("source-consent").checked;
      input("consent").checked = false;
      input("source-consent").checked = false;
      fact = void 0;
      button("save-fact").hidden = true;
      $("fact-result").replaceChildren();
      renderFact(await rpc({ type: "CHECK", data: { claim, mode: select("fact-mode").value, allow_search: consent, allow_source_read: readConsent, sources: manual, origin } }));
    });
    button("save-fact").onclick = () => void busy("save-fact", async () => {
      if (fact && !(fact.mode === "verify" && fact.verdict === "unverified")) {
        await add(fact.mode, fact.claim || text("claim").value, fact);
        status("\u0421\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u043E \u043B\u043E\u043A\u0430\u043B\u044C\u043D\u043E");
      }
    });
    button("capture").onclick = () => void busy("capture", async () => {
      if (tabId === void 0) throw Error("\u041D\u0435\u0442 \u0430\u043A\u0442\u0438\u0432\u043D\u043E\u0439 \u0432\u043A\u043B\u0430\u0434\u043A\u0438");
      $("shot-result").replaceChildren();
      const r = await rpc({ type: "CAPTURE", tabId });
      new ScanView($("shot-result"), r.scan, r.image, (result) => {
        void add("\u0421\u043D\u0438\u043C\u043E\u043A", "\u0421\u043D\u0438\u043C\u043E\u043A \u0432\u043A\u043B\u0430\u0434\u043A\u0438", result).then(() => status("\u0421\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u043E \u043B\u043E\u043A\u0430\u043B\u044C\u043D\u043E")).catch((e) => status(String(e), true));
      }).render();
    });
    button("save-settings").onclick = () => void busy("save-settings", async () => {
      let auto = input("auto").checked;
      if (auto && !settings.auto) {
        auto = await extensionApi.permissions.request({ origins: ["http://*/*", "https://*/*"] });
        input("auto").checked = auto;
        if (!auto) status("\u0420\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u0438\u0435 \u043D\u0435 \u043F\u0440\u0435\u0434\u043E\u0441\u0442\u0430\u0432\u043B\u0435\u043D\u043E; \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0447\u0435\u0441\u043A\u0438\u0439 \u0430\u043D\u0430\u043B\u0438\u0437 \u0432\u044B\u043A\u043B\u044E\u0447\u0435\u043D.", true);
      }
      if (!auto && settings.auto) {
        await rpc({ type: "STOP_AUTO" });
        await extensionApi.permissions.remove({ origins: ["http://*/*", "https://*/*"] });
      }
      const apiBase = normalizeApiBase(input("api-base").value || defaults.apiBase);
      if (apiBase !== settings.apiBase && apiBase !== defaults.apiBase && apiBase !== "http://localhost:8000") {
        if (!confirm("\u041E\u0442\u043F\u0440\u0430\u0432\u043B\u044F\u0442\u044C \u0442\u043E\u043B\u044C\u043A\u043E \u0437\u0430\u043F\u0440\u043E\u0448\u0435\u043D\u043D\u044B\u0435 \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u0438 \u043D\u0430 \u0441\u0435\u0440\u0432\u0435\u0440 " + apiBase + "?")) throw Error("\u0410\u0434\u0440\u0435\u0441 \u043D\u0435 \u0438\u0437\u043C\u0435\u043D\u0451\u043D.");
        if (!await extensionApi.permissions.request({ origins: [permissionPattern(apiBase)] })) throw Error("\u0420\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u0438\u0435 \u043D\u0435 \u043F\u0440\u0435\u0434\u043E\u0441\u0442\u0430\u0432\u043B\u0435\u043D\u043E.");
      }
      settings = { auto, highlight: input("highlight").checked, apiBase };
      await extensionApi.storage.local.set({ settings });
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
