"use strict";
(() => {
  // src/shared.ts
  var defaults = { auto: false, highlight: true };
  var BASE = "http://127.0.0.1:8000";
  var restricted = (url) => {
    try {
      const u = new URL(url);
      return !["http:", "https:"].includes(u.protocol) || /(?:^|[.\/-])(?:chat|messages|messenger|mail|webmail|account|signin|sign-in|login|auth|oauth|password|wallet|banking)(?:[.\/-]|$)/iu.test(u.hostname + u.pathname);
    } catch {
      return true;
    }
  };

  // src/background.ts
  var MENU = "kruchok-check";
  chrome.runtime.onInstalled.addListener(() => {
    chrome.contextMenus.removeAll(() => {
      chrome.contextMenus.create({ id: MENU, title: "\u041F\u0440\u043E\u0432\u0435\u0440\u0438\u0442\u044C \u0432 \xAB\u041A\u0440\u044E\u0447\u043A\u0435\xBB", contexts: ["selection"] });
    });
    chrome.storage.local.get("settings").then((x) => {
      if (!x.settings) chrome.storage.local.set({ settings: defaults });
    });
  });
  chrome.contextMenus.onClicked.addListener(async (info, tab) => {
    if (info.menuItemId !== MENU || !info.selectionText) return;
    const pageUrl = info.pageUrl || tab?.url || "";
    let origin = {};
    if (pageUrl && !restricted(pageUrl)) {
      const u = new URL(pageUrl);
      origin = { url: u.origin + u.pathname, title: (tab?.title || "").slice(0, 300) };
      if (tab?.id !== void 0) {
        try {
          const res = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => ({ author: document.querySelector('meta[name="author"],meta[property="article:author"]')?.content || "", date: document.querySelector('meta[property="article:published_time"],meta[name="date"]')?.content || "" }) });
          origin = { ...origin, author: res[0]?.result?.author.slice(0, 160) || "", date: res[0]?.result?.date.slice(0, 50) || "" };
        } catch {
        }
      }
    }
    await chrome.storage.session.set({ pending: { text: info.selectionText.slice(0, 2e3), origin, tabId: tab?.id } });
    await chrome.tabs.create({ url: chrome.runtime.getURL("popup.html?panel=1&mode=fact") });
  });
  async function scanTab(id, mode, highlight) {
    const tab = await chrome.tabs.get(id);
    if (!tab.url || restricted(tab.url)) return { url: "", findings: [], mode, skipped: "\u041D\u0430 \u044D\u0442\u043E\u0439 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0435 \u0430\u043D\u0430\u043B\u0438\u0437 \u0432\u044B\u043A\u043B\u044E\u0447\u0435\u043D." };
    try {
      await chrome.scripting.executeScript({ target: { tabId: id }, files: ["content.js"] });
      const result = await chrome.tabs.sendMessage(id, { type: "SCAN_PAGE", mode, highlight });
      if (result.error) throw new Error(result.error);
      await chrome.action.setBadgeText({ tabId: id, text: result.findings.length ? String(result.findings.length) : "" });
      await chrome.action.setBadgeBackgroundColor({ tabId: id, color: "#b9572b" });
      return result;
    } catch {
      return { url: "", findings: [], mode, skipped: "\u041D\u0435\u0442 \u0434\u043E\u0441\u0442\u0443\u043F\u0430 \u043A \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0435. \u041E\u0442\u043A\u0440\u043E\u0439\u0442\u0435 \u043E\u0431\u044B\u0447\u043D\u044B\u0439 \u0441\u0430\u0439\u0442 \u0438 \u043D\u0430\u0436\u043C\u0438\u0442\u0435 \u043D\u0430 \u0437\u043D\u0430\u0447\u043E\u043A \u0440\u0430\u0441\u0448\u0438\u0440\u0435\u043D\u0438\u044F." };
    }
  }
  chrome.tabs.onUpdated.addListener(async (id, change, tab) => {
    if (change.status !== "complete") return;
    chrome.action.setBadgeText({ tabId: id, text: "" }).catch(() => {
    });
    const r = await chrome.storage.local.get("settings");
    const s = { ...defaults, ...r.settings };
    if (s.auto && tab.url && !restricted(tab.url)) await scanTab(id, "signals", s.highlight);
  });
  async function request(path, body, raw = false) {
    const r = await fetch(BASE + "/api/v1/" + path, { method: "POST", headers: { "Content-Type": raw ? "image/png" : "application/json" }, body: raw ? body : JSON.stringify(body), signal: AbortSignal.timeout(6e4) });
    const data = await r.json();
    if (!r.ok) throw new Error(typeof data.detail === "string" ? data.detail : "\u041E\u0448\u0438\u0431\u043A\u0430 \u0441\u0435\u0440\u0432\u0435\u0440\u0430 " + r.status);
    return data;
  }
  chrome.runtime.onMessage.addListener((msg, sender, send) => {
    if (sender.id !== chrome.runtime.id) return;
    const allowed = ["START_SCAN", "JUMP", "CLEAR", "CHECK", "CAPTURE", "GET_SELECTION", "GET_LAST"];
    if (!allowed.includes(msg?.type)) return;
    (async () => {
      if (msg.type === "START_SCAN") return scanTab(msg.tabId, msg.mode || "signals", Boolean(msg.highlight));
      if (msg.type === "JUMP" || msg.type === "CLEAR" || msg.type === "GET_LAST") return chrome.tabs.sendMessage(msg.tabId, { type: msg.type, id: msg.id });
      if (msg.type === "CHECK") return request("check", msg.data);
      if (msg.type === "CAPTURE") {
        const tab = await chrome.tabs.get(msg.tabId);
        if (!tab.active || !tab.url || restricted(tab.url)) throw new Error("\u0421\u043D\u0438\u043C\u043E\u043A \u044D\u0442\u043E\u0439 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u044B \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D.");
        const probe = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => !!document.querySelector('input[type="password"],[contenteditable="true"],input[autocomplete*="cc-number"]') });
        if (probe[0].result) throw new Error("\u0421\u0442\u0440\u0430\u043D\u0438\u0446\u0430 \u043C\u043E\u0436\u0435\u0442 \u0441\u043E\u0434\u0435\u0440\u0436\u0430\u0442\u044C \u0447\u0430\u0441\u0442\u043D\u044B\u0435 \u0434\u0430\u043D\u043D\u044B\u0435.");
        const d = await chrome.tabs.captureVisibleTab(tab.windowId, { format: "png" });
        const blob = await (await fetch(d)).blob();
        if (blob.size > 8 * 1024 * 1024) throw new Error("\u0421\u043D\u0438\u043C\u043E\u043A \u0431\u043E\u043B\u044C\u0448\u0435 8 \u041C\u0411.");
        return { scan: await request("analyze", blob, true), image: d };
      }
      if (msg.type === "GET_SELECTION") {
        const data = await chrome.storage.session.get("pending");
        await chrome.storage.session.remove("pending");
        return data.pending || null;
      }
    })().then(send, (e) => send({ error: e instanceof Error ? e.message : "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0432\u044B\u043F\u043E\u043B\u043D\u0438\u0442\u044C \u043E\u043F\u0435\u0440\u0430\u0446\u0438\u044E." }));
    return true;
  });
})();
