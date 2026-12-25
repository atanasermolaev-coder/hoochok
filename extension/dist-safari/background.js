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
  function trustedExtensionSender(sender) {
    if (sender.id && extensionApi.runtime.id) return sender.id === extensionApi.runtime.id;
    try {
      const actual = new URL(sender.url || "");
      const own = new URL(extensionApi.runtime.getURL("/"));
      return actual.protocol === own.protocol && actual.host === own.host && ["chrome-extension:", "safari-web-extension:", "moz-extension:"].includes(own.protocol);
    } catch {
      return false;
    }
  }
  var localTickets = /* @__PURE__ */ new Map();
  function isTicket(value) {
    return !!value && typeof value === "object" && "text" in value && typeof value.text === "string" && "expires" in value && typeof value.expires === "number" && "tabId" in value && typeof value.tabId === "number";
  }
  async function saveTicket(ticket, value) {
    const key = "pending:" + ticket;
    if (extensionApi.storage?.session) {
      try {
        const all = await extensionApi.storage.session.get(null);
        const expired = Object.keys(all).filter((k) => k.startsWith("pending:") && (!isTicket(all[k]) || all[k].expires <= Date.now()));
        if (expired.length) await extensionApi.storage.session.remove(expired);
        await extensionApi.storage.session.set({ [key]: value });
        return;
      } catch {
      }
    }
    for (const [k, v] of localTickets) if (v.expires <= Date.now()) localTickets.delete(k);
    localTickets.set(key, value);
  }
  async function consumeTicket(ticket) {
    if (typeof ticket !== "string" || !/^[a-f0-9-]{36}$/i.test(ticket)) return null;
    const key = "pending:" + ticket;
    if (extensionApi.storage?.session) {
      try {
        const data = await extensionApi.storage.session.get(key);
        const value2 = data[key];
        await extensionApi.storage.session.remove(key);
        if (isTicket(value2)) return value2.expires > Date.now() ? value2 : null;
      } catch {
      }
    }
    const value = localTickets.get(key);
    localTickets.delete(key);
    return value && value.expires > Date.now() ? value : null;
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
  var restricted = (url) => {
    try {
      const u = new URL(url);
      return !["http:", "https:"].includes(u.protocol) || /(?:^|[.\/-])(?:chat|messages|messenger|mail|webmail|account|signin|sign-in|login|auth|oauth|password|wallet|banking)(?:[.\/-]|$)/iu.test(u.hostname + u.pathname);
    } catch {
      return true;
    }
  };

  // ../shared/network.ts
  async function fetchWithTimeout(input, init = {}, timeoutMs = 45e3) {
    if (typeof AbortSignal.timeout === "function") return fetch(input, { ...init, signal: AbortSignal.timeout(timeoutMs) });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(input, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  // src/api-client.ts
  var ApiClient = class {
    async request(path, body, raw = false) {
      const stored = await extensionApi.storage.local.get("settings");
      const settings = { ...defaults, ...stored.settings };
      const base = normalizeApiBase(settings.apiBase || BASE);
      if (browserFamily() === "safari" || base !== BASE && base !== "http://localhost:8000") {
        if (!await extensionApi.permissions.contains({ origins: [permissionPattern(base)] })) throw Error("\u0420\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u0438\u0435 \u0434\u043B\u044F \u0432\u044B\u0431\u0440\u0430\u043D\u043D\u043E\u0433\u043E \u0441\u0435\u0440\u0432\u0435\u0440\u0430 \u043E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u0435\u0442. \u041E\u0442\u043A\u0440\u043E\u0439\u0442\u0435 \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 \u0440\u0430\u0441\u0448\u0438\u0440\u0435\u043D\u0438\u044F.");
      }
      const response = await fetchWithTimeout(base + "/api/v1/" + path, { method: "POST", headers: { "Content-Type": raw ? "image/png" : "application/json" }, body: raw ? body : JSON.stringify(body) }, path === "check" ? 6e4 : 45e3);
      const data = await response.json().catch(() => ({ detail: "\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0439 \u043E\u0442\u0432\u0435\u0442 \u0441\u0435\u0440\u0432\u0435\u0440\u0430" }));
      if (!response.ok) throw Error(typeof data.detail === "string" ? data.detail : "\u041E\u0448\u0438\u0431\u043A\u0430 \u0441\u0435\u0440\u0432\u0435\u0440\u0430 " + response.status);
      return data;
    }
  };

  // src/background.ts
  var apiClient = new ApiClient();
  var MENU = "kruchok-check";
  extensionApi.runtime.onInstalled.addListener(() => {
    void (async () => {
      if (extensionApi.contextMenus) {
        await extensionApi.contextMenus.removeAll();
        extensionApi.contextMenus.create({ id: MENU, title: "\u041F\u0440\u043E\u0432\u0435\u0440\u0438\u0442\u044C \u0432 \xAB\u041A\u0440\u044E\u0447\u043A\u0435\xBB", contexts: ["selection"] });
      }
      const x = await extensionApi.storage.local.get("settings");
      if (!x.settings) await extensionApi.storage.local.set({ settings: defaults });
    })().catch(() => {
    });
  });
  extensionApi.contextMenus?.onClicked?.addListener(async (info, tab) => {
    if (info.menuItemId !== MENU || !info.selectionText) return;
    const pageUrl = info.frameUrl || info.pageUrl || tab?.url || "";
    let origin = {};
    if (!pageUrl || restricted(pageUrl) || tab?.id === void 0 || !tab.url || restricted(tab.url) || info.pageUrl && restricted(info.pageUrl)) return;
    try {
      const ids = info.frameId && info.frameId !== 0 ? [0, info.frameId] : [0];
      const guard = await extensionApi.scripting.executeScript({ target: { tabId: tab.id, frameIds: ids }, func: () => !!document.querySelector('input[type="password"], [contenteditable="true"], input[autocomplete*="cc-"]') });
      if (guard.length !== ids.length || guard.some((r) => r.result !== false)) return;
    } catch {
      return;
    }
    if (pageUrl && !restricted(pageUrl)) {
      const u = new URL(pageUrl);
      origin = { url: u.origin + u.pathname, title: (tab?.title || "").slice(0, 300) };
      if (tab?.id !== void 0) {
        try {
          const res = await extensionApi.scripting.executeScript({ target: { tabId: tab.id, frameIds: [info.frameId ?? 0] }, func: () => {
            const selection = window.getSelection(), anchor = selection?.anchorNode;
            const parent = anchor instanceof Element ? anchor : anchor?.parentElement;
            const paragraph = parent?.closest("p,blockquote,article,main");
            const context = paragraph && paragraph.matches("p,blockquote") ? paragraph.textContent?.replace(/\s+/g, " ").trim().slice(0, 180) || "" : "";
            const safeContext = /(?:[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\d[ -]?){13,19}|(?:пароль|password|cvv)\s*[:=])/i.test(context) ? "" : context;
            const origins = paragraph && paragraph.matches("p,blockquote") ? Array.from(paragraph.querySelectorAll("a[href]")).slice(0, 5).map((a) => {
              try {
                const u2 = new URL(a.href);
                return ["https:", "http:"].includes(u2.protocol) && !u2.username && !u2.password ? u2.origin + u2.pathname : "";
              } catch {
                return "";
              }
            }).filter(Boolean) : [];
            return { author: document.querySelector('meta[name="author"],meta[property="article:author"]')?.content || "", date: document.querySelector('meta[property="article:published_time"],meta[name="date"]')?.content || "", fragments: safeContext ? [safeContext] : [], origins };
          } });
          origin = { ...origin, author: res[0]?.result?.author.slice(0, 160) || "", date: res[0]?.result?.date.slice(0, 50) || "", fragments: res[0]?.result?.fragments || [], origins: res[0]?.result?.origins || [] };
        } catch {
        }
      }
    }
    const ticket = crypto.randomUUID();
    await saveTicket(ticket, { text: info.selectionText.slice(0, 2e3), origin, tabId: tab.id, expires: Date.now() + 12e4 });
    await extensionApi.tabs.create({ url: extensionApi.runtime.getURL("popup.html?panel=1&mode=fact&ticket=" + encodeURIComponent(ticket)) });
  });
  async function scanTab(id, mode, highlight, auto = false) {
    const tab = await extensionApi.tabs.get(id);
    if (!tab.url || restricted(tab.url)) return { url: "", findings: [], mode, skipped: "\u041D\u0430 \u044D\u0442\u043E\u0439 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0435 \u0430\u043D\u0430\u043B\u0438\u0437 \u0432\u044B\u043A\u043B\u044E\u0447\u0435\u043D." };
    try {
      if (typeof extensionApi.scripting.insertCSS === "function") await extensionApi.scripting.insertCSS({ target: { tabId: id }, css: ".kruchok-highlight-v12 {outline:2px solid #e97836 !important;outline-offset:2px !important;}" }).catch(() => {
      });
      await extensionApi.scripting.executeScript({ target: { tabId: id }, files: ["content.js"] });
      const result = await extensionApi.tabs.sendMessage(id, { type: "SCAN_PAGE", mode, highlight, auto });
      if (result.error) throw new Error(result.error);
      await extensionApi.action.setBadgeText({ tabId: id, text: result.skipped ? "\u2014" : String(result.findings.length) });
      await extensionApi.action.setBadgeBackgroundColor({ tabId: id, color: "#b9572b" });
      return result;
    } catch {
      return { url: "", findings: [], mode, skipped: "\u041D\u0435\u0442 \u0434\u043E\u0441\u0442\u0443\u043F\u0430 \u043A \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0435. \u041E\u0442\u043A\u0440\u043E\u0439\u0442\u0435 \u043E\u0431\u044B\u0447\u043D\u044B\u0439 \u0441\u0430\u0439\u0442 \u0438 \u043D\u0430\u0436\u043C\u0438\u0442\u0435 \u043D\u0430 \u0437\u043D\u0430\u0447\u043E\u043A \u0440\u0430\u0441\u0448\u0438\u0440\u0435\u043D\u0438\u044F." };
    }
  }
  extensionApi.tabs.onUpdated.addListener(async (id, change, tab) => {
    if (change.status !== "complete") return;
    extensionApi.action.setBadgeText({ tabId: id, text: "" }).catch(() => {
    });
    const r = await extensionApi.storage.local.get("settings");
    const s = { ...defaults, ...r.settings };
    if (s.auto && tab.url && !restricted(tab.url)) await scanTab(id, "signals", s.highlight, true);
  });
  extensionApi.runtime.onMessage.addListener((msg, sender, send) => {
    if (!trustedExtensionSender(sender)) return;
    const allowed = ["START_SCAN", "JUMP", "CLEAR", "CHECK", "CAPTURE", "GET_SELECTION", "GET_LAST", "PAGE_UPDATE", "STOP_AUTO", "READ_SOURCE", "READ_SELECTED_TEXT"];
    if (!allowed.includes(msg?.type)) return;
    (async () => {
      if (msg.type === "PAGE_UPDATE") {
        const id = sender.tab?.id;
        if (id === void 0 || !Number.isInteger(msg.count) || msg.count < 0 || msg.count > 100) return { ok: false };
        const { settings } = await extensionApi.storage.local.get("settings");
        if (!settings?.auto) return { ok: false };
        await extensionApi.action.setBadgeText({ tabId: id, text: msg.status === "unavailable" ? "\u2014" : String(msg.count) });
        return { ok: true };
      }
      if (msg.type === "STOP_AUTO") {
        for (const tab of await extensionApi.tabs.query({})) {
          if (tab.id !== void 0) {
            await extensionApi.tabs.sendMessage(tab.id, { type: "STOP_AUTO" }).catch(() => {
            });
            await extensionApi.action.setBadgeText({ tabId: tab.id, text: "" }).catch(() => {
            });
          }
        }
        return { ok: true };
      }
      if (msg.type === "START_SCAN") {
        const { settings } = await extensionApi.storage.local.get("settings");
        return scanTab(msg.tabId, msg.mode || "signals", Boolean(msg.highlight), Boolean(settings?.auto));
      }
      if (msg.type === "JUMP" || msg.type === "CLEAR" || msg.type === "GET_LAST") return extensionApi.tabs.sendMessage(msg.tabId, { type: msg.type, id: msg.id });
      if (msg.type === "CHECK") return apiClient.request("check", msg.data);
      if (msg.type === "READ_SOURCE") return apiClient.request("source", msg.data);
      if (msg.type === "READ_SELECTED_TEXT") {
        const tab = await extensionApi.tabs.get(msg.tabId);
        if (!tab.active || !tab.url || restricted(tab.url)) throw Error("\u0412\u044B\u0434\u0435\u043B\u0435\u043D\u0438\u0435 \u043D\u0430 \u044D\u0442\u043E\u0439 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0435 \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u043E. \u0412\u0441\u0442\u0430\u0432\u044C\u0442\u0435 \u043F\u0443\u0431\u043B\u0438\u0447\u043D\u044B\u0439 \u0442\u0435\u0437\u0438\u0441 \u0432\u0440\u0443\u0447\u043D\u0443\u044E.");
        const rows = await extensionApi.scripting.executeScript({ target: { tabId: tab.id }, func: () => {
          if (document.querySelector('input[type="password"], [contenteditable="true"], input[autocomplete*="cc-"]')) return null;
          const text = window.getSelection()?.toString().trim() || "";
          if (!text || /(?:[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\d[ -]?){13,19}|(?:пароль|password|cvv)\s*[:=])/i.test(text)) return null;
          return { text: text.slice(0, 2e3), origin: { url: location.origin + location.pathname, title: document.title.slice(0, 300), author: document.querySelector('meta[name="author"]')?.content?.slice(0, 160) || "", date: document.querySelector('meta[property="article:published_time"]')?.content?.slice(0, 50) || "" } };
        } });
        if (!rows[0]?.result) throw Error("\u041D\u0435\u0442 \u0431\u0435\u0437\u043E\u043F\u0430\u0441\u043D\u043E\u0433\u043E \u0432\u044B\u0434\u0435\u043B\u0435\u043D\u043D\u043E\u0433\u043E \u0442\u0435\u043A\u0441\u0442\u0430. \u0412\u044B\u0434\u0435\u043B\u0438\u0442\u0435 \u0442\u0435\u043A\u0441\u0442 \u043D\u0430 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0435 \u0438\u043B\u0438 \u0432\u0441\u0442\u0430\u0432\u044C\u0442\u0435 \u0435\u0433\u043E \u0432\u0440\u0443\u0447\u043D\u0443\u044E.");
        return rows[0].result;
      }
      if (msg.type === "CAPTURE") {
        const tab = await extensionApi.tabs.get(msg.tabId);
        if (!tab.active || !tab.url || restricted(tab.url) || typeof extensionApi.tabs.captureVisibleTab !== "function") throw new Error("\u0421\u043D\u0438\u043C\u043E\u043A \u044D\u0442\u043E\u0439 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u044B \u0432 \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0435 \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D. \u0417\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u0435 \u0444\u0430\u0439\u043B \u0432 \u0432\u0435\u0431-\u0438\u043D\u0442\u0435\u0440\u0444\u0435\u0439\u0441\u0435.");
        const probe = await extensionApi.scripting.executeScript({ target: { tabId: tab.id }, func: () => !!document.querySelector('input[type="password"],[contenteditable="true"],input[autocomplete*="cc-number"]') });
        if (probe.length !== 1 || probe[0].result !== false) throw new Error("\u0421\u0442\u0440\u0430\u043D\u0438\u0446\u0430 \u043C\u043E\u0436\u0435\u0442 \u0441\u043E\u0434\u0435\u0440\u0436\u0430\u0442\u044C \u0447\u0430\u0441\u0442\u043D\u044B\u0435 \u0434\u0430\u043D\u043D\u044B\u0435.");
        const before = await extensionApi.tabs.query({ active: true, windowId: tab.windowId });
        if (before[0]?.id !== tab.id || before[0]?.url !== tab.url) throw new Error("\u0410\u043A\u0442\u0438\u0432\u043D\u0430\u044F \u0432\u043A\u043B\u0430\u0434\u043A\u0430 \u0438\u0437\u043C\u0435\u043D\u0438\u043B\u0430\u0441\u044C.");
        const d = await extensionApi.tabs.captureVisibleTab(tab.windowId, { format: "png" });
        const after = await extensionApi.tabs.query({ active: true, windowId: tab.windowId });
        if (after[0]?.id !== tab.id || after[0]?.url !== tab.url) throw new Error("\u0410\u043A\u0442\u0438\u0432\u043D\u0430\u044F \u0432\u043A\u043B\u0430\u0434\u043A\u0430 \u0438\u0437\u043C\u0435\u043D\u0438\u043B\u0430\u0441\u044C.");
        const blob = await (await fetch(d)).blob();
        if (blob.size > 8 * 1024 * 1024) throw new Error("\u0421\u043D\u0438\u043C\u043E\u043A \u0431\u043E\u043B\u044C\u0448\u0435 8 \u041C\u0411.");
        return { scan: await apiClient.request("analyze", blob, true), image: d };
      }
      if (msg.type === "GET_SELECTION") return consumeTicket(msg.ticket);
    })().then(send, (e) => send({ error: e instanceof Error ? e.message : "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0432\u044B\u043F\u043E\u043B\u043D\u0438\u0442\u044C \u043E\u043F\u0435\u0440\u0430\u0446\u0438\u044E." }));
    return true;
  });
})();
