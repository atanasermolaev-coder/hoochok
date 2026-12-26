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

  // ../shared/tricks.ts
  var TRICKS = [
    { code: "K1", kind: "devil", name: "\u041F\u0443\u0433\u0430\u044E\u0442", term: "\u0421\u0442\u0440\u0430\u0445 \u0438 \u0443\u0433\u0440\u043E\u0437\u0430", color: "#ff6e5c", why: "\u0413\u043E\u0432\u043E\u0440\u044F\u0442, \u0447\u0442\u043E \u0431\u0443\u0434\u0435\u0442 \u043F\u043B\u043E\u0445\u043E, \u043D\u043E \u043D\u0435 \u0433\u043E\u0432\u043E\u0440\u044F\u0442, \u043E\u0442\u043A\u0443\u0434\u0430 \u044D\u0442\u043E \u0438\u0437\u0432\u0435\u0441\u0442\u043D\u043E.", advice: "\u041D\u0430\u0441\u0442\u043E\u044F\u0449\u0435\u0435 \u043F\u0440\u0435\u0434\u0443\u043F\u0440\u0435\u0436\u0434\u0435\u043D\u0438\u0435 \u043D\u0430\u0437\u044B\u0432\u0430\u0435\u0442 \u0441\u0440\u043E\u043A, \u0441\u0443\u043C\u043C\u0443 \u0438\u043B\u0438 \u0438\u0441\u0442\u043E\u0447\u043D\u0438\u043A. \u041F\u043E\u0438\u0449\u0438\u0442\u0435 \u0438\u0445 \u0432 \u0442\u0435\u043A\u0441\u0442\u0435." },
    { code: "K2", kind: "popper", name: "\u041F\u0440\u0435\u0443\u0432\u0435\u043B\u0438\u0447\u0438\u0432\u0430\u044E\u0442", term: "\u042D\u043C\u043E\u0446\u0438\u043E\u043D\u0430\u043B\u044C\u043D\u0430\u044F \u043B\u0435\u043A\u0441\u0438\u043A\u0430", color: "#ff86bd", why: "\u041C\u043D\u043E\u0433\u043E \u0432\u043E\u0441\u0442\u043E\u0440\u0433\u0430 \u0438 \u043D\u0438\u0447\u0435\u0433\u043E \u043A\u043E\u043D\u043A\u0440\u0435\u0442\u043D\u043E\u0433\u043E.", advice: "\u041F\u043E\u0438\u0449\u0438\u0442\u0435 \u0440\u044F\u0434\u043E\u043C \u0446\u0438\u0444\u0440\u044B: \u0440\u0430\u0437\u043C\u0435\u0440\u044B, \u0441\u043E\u0441\u0442\u0430\u0432, \u0440\u0435\u0437\u0443\u043B\u044C\u0442\u0430\u0442\u044B \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u0438." },
    { code: "K3", kind: "wobbler", name: "\u041E\u0431\u0437\u044B\u0432\u0430\u044E\u0442", term: "\u041D\u0430\u0432\u0435\u0448\u0438\u0432\u0430\u043D\u0438\u0435 \u044F\u0440\u043B\u044B\u043A\u043E\u0432", color: "#c9e649", why: "\u0412\u043C\u0435\u0441\u0442\u043E \u0434\u043E\u0432\u043E\u0434\u043E\u0432 \u0440\u0443\u0433\u0430\u044E\u0442 \u0442\u0435\u0445, \u043A\u0442\u043E \u0434\u0443\u043C\u0430\u0435\u0442 \u0438\u043D\u0430\u0447\u0435.", advice: "\u041F\u043E \u0441\u0443\u0449\u0435\u0441\u0442\u0432\u0443 \u0437\u0434\u0435\u0441\u044C \u043D\u0438\u0447\u0435\u0433\u043E \u043D\u0435 \u0441\u043A\u0430\u0437\u0430\u043D\u043E. \u041F\u043E\u0438\u0449\u0438\u0442\u0435, \u0447\u0435\u043C \u044D\u0442\u043E \u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0430\u044E\u0442." },
    { code: "K4", kind: "balance", name: "\u041D\u0435 \u043E\u0441\u0442\u0430\u0432\u043B\u044F\u044E\u0442 \u0432\u044B\u0431\u043E\u0440\u0430", term: "\u041B\u043E\u0436\u043D\u0430\u044F \u0434\u0438\u043B\u0435\u043C\u043C\u0430", color: "#74b7ff", why: "\u0413\u043E\u0432\u043E\u0440\u044F\u0442, \u0447\u0442\u043E \u0432\u0430\u0440\u0438\u0430\u043D\u0442\u043E\u0432 \u0432\u0441\u0435\u0433\u043E \u0434\u0432\u0430.", advice: "\u041E\u0431\u044B\u0447\u043D\u043E \u043C\u043E\u0436\u043D\u043E \u043E\u0442\u043B\u043E\u0436\u0438\u0442\u044C \u0440\u0435\u0448\u0435\u043D\u0438\u0435, \u043F\u043E\u0438\u0441\u043A\u0430\u0442\u044C \u0432 \u0434\u0440\u0443\u0433\u043E\u043C \u043C\u0435\u0441\u0442\u0435 \u0438\u043B\u0438 \u043E\u0442\u043A\u0430\u0437\u0430\u0442\u044C\u0441\u044F." },
    { code: "K5", kind: "spoon", name: "\u0418\u043D\u0442\u0440\u0438\u0433\u0443\u044E\u0442", term: "\u041A\u043B\u0438\u043A\u0431\u0435\u0439\u0442", color: "#ffc93f", why: "\u0417\u0430\u0433\u043E\u043B\u043E\u0432\u043E\u043A \u043E\u0431\u0435\u0449\u0430\u0435\u0442 \u0447\u0442\u043E-\u0442\u043E \u0443\u0434\u0438\u0432\u0438\u0442\u0435\u043B\u044C\u043D\u043E\u0435 \u0438 \u043D\u0435 \u0433\u043E\u0432\u043E\u0440\u0438\u0442, \u043E \u0447\u0451\u043C \u0440\u0435\u0447\u044C.", advice: "\u0415\u0441\u043B\u0438 \u043D\u043E\u0432\u043E\u0441\u0442\u044C \u0432\u0430\u0436\u043D\u0430\u044F, \u0435\u0451 \u0441\u0443\u0442\u044C \u043E\u0431\u044B\u0447\u043D\u043E \u0432\u0438\u0434\u043D\u0430 \u043F\u0440\u044F\u043C\u043E \u0432 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u0435." },
    { code: "K6", kind: "spinner", name: "\u0422\u043E\u0440\u043E\u043F\u044F\u0442", term: "\u0414\u0430\u0432\u044F\u0449\u0430\u044F \u0441\u0440\u043E\u0447\u043D\u043E\u0441\u0442\u044C", color: "#ff9a3d", why: "\u0414\u0435\u043B\u0430\u044E\u0442 \u0432\u0438\u0434, \u0447\u0442\u043E \u0432\u0440\u0435\u043C\u0435\u043D\u0438 \u043F\u043E\u0447\u0442\u0438 \u043D\u0435\u0442.", advice: "\u041F\u043E\u0438\u0449\u0438\u0442\u0435 \u0442\u043E\u0447\u043D\u0443\u044E \u0434\u0430\u0442\u0443. \u041E\u0431\u043D\u043E\u0432\u0438\u0442\u0435 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0443: \u0435\u0441\u043B\u0438 \u0442\u0430\u0439\u043C\u0435\u0440 \u043D\u0430\u0447\u0430\u043B\u0441\u044F \u0437\u0430\u043D\u043E\u0432\u043E, \u0441\u0440\u043E\u043A \u043D\u0435\u043D\u0430\u0441\u0442\u043E\u044F\u0449\u0438\u0439." },
    { code: "K7", kind: "jig", name: "\u0421\u043E\u0437\u0434\u0430\u044E\u0442 \u0430\u0436\u0438\u043E\u0442\u0430\u0436", term: "\u0414\u0435\u0444\u0438\u0446\u0438\u0442 \u0438 \u0441\u043E\u0446\u0438\u0430\u043B\u044C\u043D\u043E\u0435 \u0434\u0430\u0432\u043B\u0435\u043D\u0438\u0435", color: "#52dc9a", why: "\u0413\u043E\u0432\u043E\u0440\u044F\u0442, \u0447\u0442\u043E \u0442\u043E\u0432\u0430\u0440 \u0432\u043E\u0442-\u0432\u043E\u0442 \u0440\u0430\u0441\u043A\u0443\u043F\u044F\u0442 \u0438\u043B\u0438 \u0447\u0442\u043E \u0435\u0433\u043E \u0431\u0435\u0440\u0443\u0442 \u0432\u0441\u0435.", advice: "\u041F\u0440\u043E\u0432\u0435\u0440\u0438\u0442\u044C \u044D\u0442\u043E \u0447\u0438\u0441\u043B\u043E \u043D\u0435\u043B\u044C\u0437\u044F. \u041F\u043E\u0434\u0443\u043C\u0430\u0439\u0442\u0435, \u043D\u0443\u0436\u043D\u0430 \u043B\u0438 \u0432\u0430\u043C \u0432\u0435\u0449\u044C \u0441\u0430\u043C\u0430 \u043F\u043E \u0441\u0435\u0431\u0435." },
    { code: "K8", kind: "soft", name: "\u0421\u0442\u044B\u0434\u044F\u0442", term: "\u0421\u0442\u044B\u0434\u044F\u0449\u0438\u0439 \u043E\u0442\u043A\u0430\u0437", color: "#b995ff", why: "\u041E\u0442\u043A\u0430\u0437 \u043D\u0430\u043F\u0438\u0441\u0430\u043D \u0442\u0430\u043A, \u0447\u0442\u043E\u0431\u044B \u0432\u0430\u043C \u0441\u0442\u0430\u043B\u043E \u043D\u0435\u043B\u043E\u0432\u043A\u043E.", advice: "\u041E\u0442\u043A\u0430\u0437\u0430\u0442\u044C\u0441\u044F \u043D\u043E\u0440\u043C\u0430\u043B\u044C\u043D\u043E. \u041D\u0430\u0436\u0438\u043C\u0430\u0439\u0442\u0435 \u0441\u043F\u043E\u043A\u043E\u0439\u043D\u043E." }
  ];

  // src/rules.ts
  var RULES = {
    "K1": [
      "\u0435\u0441\u043B\u0438 .{0,70}(?:\u043F\u043E\u0442\u0435\u0440\u044F\u0435\u0442\u0435 \u0432\u0441\u0451|\u043B\u0438\u0448\u0438\u0442\u0435\u0441\u044C \u0432\u0441\u0435\u0433\u043E|\u0431\u0443\u0434\u0435\u0442 \u043F\u043E\u0437\u0434\u043D\u043E|\u0432\u0430\u0441 \u0436\u0434\u0451\u0442 \u043A\u0430\u0442\u0430\u0441\u0442\u0440\u043E\u0444\u0430)",
      "(?:\u0441\u0442\u0440\u0430\u0448\u043D\u044B\u0435|\u0443\u0436\u0430\u0441\u043D\u044B\u0435|\u043A\u0430\u0442\u0430\u0441\u0442\u0440\u043E\u0444\u0438\u0447\u0435\u0441\u043A\u0438\u0435) \u043F\u043E\u0441\u043B\u0435\u0434\u0441\u0442\u0432\u0438\u044F",
      "\u043D\u0435 \u0441\u0434\u0435\u043B\u0430(?:\u0435\u0442\u0435|\u0435\u0448\u044C).{0,60}(?:\u043F\u043E\u0442\u0435\u0440\u044F\u0435\u0442\u0435|\u043F\u043E\u0436\u0430\u043B\u0435\u0435\u0442\u0435|\u043F\u043E\u0433\u0438\u0431\u043D\u0435\u0442\u0435)",
      "you (?:will|could) lose everything",
      "before it is too late",
      "devastating consequences",
      "\u0436\u0438\u0437\u043D\u044C \u043F\u043E\u0434 \u0443\u0433\u0440\u043E\u0437\u043E\u0439",
      "(?:\u0430\u043A\u043A\u0430\u0443\u043D\u0442|\u0443\u0447[\u0435\u0451]\u0442\u043D[\\p{L}\\p{N}_]* \u0437\u0430\u043F\u0438\u0441[\\p{L}\\p{N}_]*|\u043F\u0440\u043E\u0444\u0438\u043B\u044C|\u043A\u0430\u0440\u0442\u0430|\u0441\u0447[\u0435\u0451]\u0442|\u0434\u043E\u0441\u0442\u0443\u043F|\u043D\u043E\u043C\u0435\u0440|\u043F\u043E\u0434\u043F\u0438\u0441\u043A\u0430)\\s+(?:[\\p{L}\\p{N}_]+\\s+){0,2}\u0431\u0443\u0434\u0435\u0442\\s+(?:[\\p{L}\\p{N}_]+\\s+)?(?:\u0437\u0430\u0431\u043B\u043E\u043A\u0438\u0440\u043E\u0432\u0430\u043D[\\p{L}\\p{N}_]*|\u0443\u0434\u0430\u043B[\u0435\u0451]\u043D[\\p{L}\\p{N}_]*|\u043F\u0440\u0438\u043E\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D[\\p{L}\\p{N}_]*|\u043E\u0442\u043A\u043B\u044E\u0447[\u0435\u0451]\u043D[\\p{L}\\p{N}_]*|\u0430\u043D\u043D\u0443\u043B\u0438\u0440\u043E\u0432\u0430\u043D[\\p{L}\\p{N}_]*|\u0437\u0430\u043A\u0440\u044B\u0442[\\p{L}\\p{N}_]*)"
    ],
    "K2": [
      "(?:\u043D\u0435\u0432\u0435\u0440\u043E\u044F\u0442\u043D|\u0448\u043E\u043A\u0438\u0440\u0443\u044E\u0449|\u0441\u043A\u0430\u043D\u0434\u0430\u043B\u044C\u043D|\u0441\u0435\u043D\u0441\u0430\u0446\u0438\u043E\u043D\u043D|\u0447\u0443\u0434\u043E\u0432\u0438\u0449\u043D|\u043F\u043E\u0442\u0440\u044F\u0441\u0430\u044E\u0449|\u0431\u0435\u0437\u0443\u043C\u043D|\u0440\u0435\u0432\u043E\u043B\u044E\u0446\u0438\u043E\u043D\u043D)[\\p{L}\\p{N}_]*",
      "\u0441\u0430\u043C\u044B\u0439 \u043B\u0443\u0447\u0448\u0438\u0439",
      "100\\s*%\\s*(?:\u0433\u0430\u0440\u0430\u043D\u0442\u0438\u0440\u043E\u0432\u0430\u043D\u043D|\u044D\u0444\u0444\u0435\u043A\u0442|\u0440\u0435\u0437\u0443\u043B\u044C\u0442\u0430\u0442)",
      "absolutely (?:amazing|incredible|shocking)",
      "unbelievable|mind[- ]blowing|miraculous",
      "\u0433\u0435\u043D\u0438\u0430\u043B\u044C\u043D[\\p{L}\\p{N}_]* \u043E\u0442\u043A\u0440\u044B\u0442\u0438\u0435"
    ],
    "K3": [
      "\u0442\u043E\u043B\u044C\u043A\u043E (?:\u0434\u0443\u0440\u0430\u043A\u0438|\u0438\u0434\u0438\u043E\u0442\u044B|\u043D\u0435\u0443\u0434\u0430\u0447\u043D\u0438\u043A\u0438|\u0433\u043B\u0443\u043F\u0446\u044B)",
      "\u0432\u0441\u0435 (?:\u0434\u0443\u0440\u0430\u043A\u0438|\u0438\u0434\u0438\u043E\u0442\u044B|\u043F\u0440\u0435\u0434\u0430\u0442\u0435\u043B\u0438)",
      "(?:\u0442\u044B|\u0432\u044B) (?:\u043F\u0440\u043E\u0441\u0442\u043E )?(?:\u0434\u0443\u0440\u0430\u043A|\u0438\u0434\u0438\u043E\u0442|\u043D\u0435\u0443\u0434\u0430\u0447\u043D\u0438\u043A)",
      "only (?:idiots|fools|losers)",
      "anyone who disagrees is (?:stupid|an idiot)",
      "\u0432\u0440\u0430\u0433\u0438 \u043D\u0430\u0440\u043E\u0434\u0430"
    ],
    "K4": [
      "(?:\u043B\u0438\u0431\u043E|\u0438\u043B\u0438) .{2,65}(?:\u043B\u0438\u0431\u043E|\u0438\u043B\u0438) .{2,70}(?:\u0442\u0440\u0435\u0442\u044C\u0435\u0433\u043E \u043D\u0435 \u0434\u0430\u043D\u043E|\u0434\u0440\u0443\u0433\u043E\u0433\u043E \u043D\u0435\u0442|\u043E\u0441\u0442\u0430\u043D\u0435\u0442\u0435\u0441\u044C \u043D\u0438 \u0441 \u0447\u0435\u043C)",
      "\u0442\u0440\u0435\u0442\u044C\u0435\u0433\u043E \u043D\u0435 \u0434\u0430\u043D\u043E",
      "(?:\u0442\u043E\u043B\u044C\u043A\u043E \u0434\u0432\u0430|\u0432\u0441\u0435\u0433\u043E \u0434\u0432\u0430) \u0432\u0430\u0440\u0438\u0430\u043D\u0442\u0430",
      "either .{2,70} or .{2,80}(?:no other|nothing|fail)",
      "there is no other choice",
      "\u0432\u044B\u0431\u043E\u0440 \u0442\u043E\u043B\u044C\u043A\u043E \u043E\u0434\u0438\u043D"
    ],
    "K5": [
      "\u0432\u044B \u043D\u0435 \u043F\u043E\u0432\u0435\u0440\u0438\u0442\u0435",
      "\u0432\u043E\u0442 \u0447\u0442\u043E \u0441\u043B\u0443\u0447\u0438\u043B\u043E\u0441\u044C",
      "\u043D\u0438\u043A\u0442\u043E \u043D\u0435 \u043E\u0436\u0438\u0434\u0430\u043B",
      "\u0441\u0435\u043A\u0440\u0435\u0442.{0,30}(?:\u0441\u043A\u0440\u044B\u0432\u0430\u044E\u0442|\u043D\u0435 \u0440\u0430\u0441\u0441\u043A\u0430\u0436\u0443\u0442)",
      "\u0447\u0442\u043E \u043F\u0440\u043E\u0438\u0437\u043E\u0448\u043B\u043E \u0434\u0430\u043B\u044C\u0448\u0435",
      "you won.t believe",
      "what happened next",
      "this one weird trick",
      "they don.t want you to know"
    ],
    "K6": [
      "\u043E\u0441\u0442\u0430\u043B\u043E\u0441\u044C\\s*\\d+\\s*(?:\u0441\u0435\u043A\u0443\u043D\u0434[\\p{L}\\p{N}_]*|\u043C\u0438\u043D\u0443\u0442[\\p{L}\\p{N}_]*|\u0447\u0430\u0441[\\p{L}\\p{N}_]*)",
      "(?:\u0442\u043E\u043B\u044C\u043A\u043E|\u043B\u0438\u0448\u044C) \u0441\u0435\u0433\u043E\u0434\u043D\u044F",
      "\u0434\u043E \u043A\u043E\u043D\u0446\u0430 \u0430\u043A\u0446\u0438\u0438",
      "\u0443\u0441\u043F\u0435\u0439\u0442\u0435? (?:\u043A\u0443\u043F\u0438\u0442\u044C|\u0437\u0430\u043A\u0430\u0437\u0430\u0442\u044C|\u0441\u0435\u0439\u0447\u0430\u0441)",
      "(?:\u043A\u0443\u043F\u0438\u0442\u0435|\u0437\u0430\u043A\u0430\u0436\u0438\u0442\u0435) (?:\u043F\u0440\u044F\u043C\u043E )?\u0441\u0435\u0439\u0447\u0430\u0441",
      "\u043F\u043E\u0441\u043B\u0435\u0434\u043D\u0438\u0439 \u0448\u0430\u043D\u0441",
      "\u043D\u0435 \u0443\u043F\u0443\u0441\u0442\u0438\u0442\u0435?",
      "(?:\u0442\u043E\u0440\u043E\u043F\u0438\u0442\u0435\u0441\u044C|\u043F\u043E\u0441\u043F\u0435\u0448\u0438\u0442\u0435|\u043F\u043E\u0442\u043E\u0440\u043E\u043F\u0438\u0442\u0435\u0441\u044C|\u0441\u043F\u0435\u0448\u0438\u0442\u0435)",
      "(?:\u0441\u043A\u0438\u0434\u043A|\u0431\u043E\u043D\u0443\u0441|\u0431\u0430\u043B\u043B|\u043A\u0443\u043F\u043E\u043D|\u043F\u0440\u043E\u043C\u043E\u043A\u043E\u0434|\u043F\u0440\u0435\u0434\u043B\u043E\u0436\u0435\u043D\u0438)[\\p{L}\\p{N}_]*\\s+(?:[\\p{L}\\p{N}_]+\\s+){0,2}(?:\u0441\u0433\u043E\u0440(?:\u0438\u0442|\u044F\u0442|\u0430\u044E\u0442)|\u043F\u0440\u043E\u043F\u0430\u0434[\u0435\u0451]\u0442|\u0438\u0441\u0447\u0435\u0437\u043D[\\p{L}\\p{N}_]*)",
      "(?<![\\p{L}\\p{N}_])\\d{1,2}:\\d{2}:\\d{2}(?![\\p{L}\\p{N}_])",
      "(?:offer ends|limited time|today only|act now|last chance)",
      "\\d+\\s*(?:minutes?|hours?|seconds?) left",
      "(?:offer|sale|deal|discount) (?:ends|expires)",
      "(?:reserved|held) for .{0,30}\\d+\\s*(?:minutes?|mins?|hours?|seconds?)",
      "order within\\s+\\d+",
      "(?:time left|time remaining|ends in|expires in)\\s*[:\\d]",
      "(?<![\\p{L}\\p{N}_])\\d+\\s*(?:mins?|hrs?|secs?|days?)\\s*(?:left|remaining)(?![\\p{L}\\p{N}_])"
    ],
    "K7": [
      "\u043E\u0441\u0442\u0430\u043B(?:\u043E\u0441\u044C|\u0430\u0441\u044C)\\s*(?:\u0432\u0441\u0435\u0433\u043E\\s*)?(?:\\d+|\u043F\u043E\u0441\u043B\u0435\u0434\u043D[\\p{L}\\p{N}_]*)\\s*(?:\u0448\u0442[\\p{L}\\p{N}_]*|\u043C\u0435\u0441\u0442[\\p{L}\\p{N}_]*|\u0435\u0434\u0438\u043D\u0438\u0446[\\p{L}\\p{N}_]*|\u0442\u043E\u0432\u0430\u0440[\\p{L}\\p{N}_]*)",
      "\u0443\u0436\u0435\\s+\\d[\\d\\s]*\\s*(?:\u0447\u0435\u043B\u043E\u0432\u0435\u043A|\u043F\u043E\u043A\u0443\u043F\u0430\u0442\u0435\u043B[\\p{L}\\p{N}_]*|\u043A\u043B\u0438\u0435\u043D\u0442[\\p{L}\\p{N}_]*)",
      "\u0432\u0441\u0435\\s+(?:[\\p{L}\\p{N}_]+\\s+){0,2}\u0443\u0436\u0435\\s+(?:\u043F\u0435\u0440\u0435\u0448\u043B\u0438|\u0432\u044B\u0431\u0440\u0430\u043B\u0438|\u043A\u0443\u043F\u0438\u043B\u0438|\u0437\u0430\u043A\u0430\u0437\u0430\u043B\u0438|\u043F\u043E\u0434\u043F\u0438\u0441\u0430\u043B\u0438\u0441\u044C)",
      "(?:\u0431\u044B\u0441\u0442\u0440\u043E|\u043F\u043E\u0447\u0442\u0438)\\s+(?:\u0440\u0430\u0441\u043A\u0443\u043F\u0430\u044E\u0442|\u0440\u0430\u0441\u043A\u0443\u043F\u0438\u043B\u0438|\u0440\u0430\u0437\u043E\u0431\u0440\u0430\u043B\u0438|\u0440\u0430\u0437\u0431\u0438\u0440\u0430\u044E\u0442|\u0437\u0430\u043A\u0430\u043D\u0447\u0438\u0432\u0430\u0435\u0442\u0441\u044F)",
      "\u043F\u043E\u0441\u043B\u0435\u0434\u043D[\\p{L}\\p{N}_]*\\s+(?:\u0448\u0442\u0443\u043A[\\p{L}\\p{N}_]*|\u0442\u043E\u0432\u0430\u0440[\\p{L}\\p{N}_]*|\u043C\u0435\u0441\u0442[\\p{L}\\p{N}_]*)",
      "(?:\u0443\u0436\u0435\\s+\u043A\u0443\u043F\u0438\u043B\u0438|\u0441\u0435\u0439\u0447\u0430\u0441 \u0441\u043C\u043E\u0442\u0440\u044F\u0442)\\s*\\d[\\d\\s]*",
      "\\d[\\d\\s]*\\s*\u0447\u0435\u043B\u043E\u0432\u0435\u043A\\s*(?:\u043A\u0443\u043F\u0438\u043B\u0438|\u0441\u043C\u043E\u0442\u0440\u044F\u0442)",
      "only\\s+\\d+\\s+(?:items?|rooms?|seats?)\\s+left",
      "\\d[\\d,]*\\s+people\\s+(?:bought|are viewing)",
      "selling fast|almost sold out",
      "only\\s+\\d+\\s*(?:left|in stock|available)",
      "(?<![\\p{L}\\p{N}_])\\d+\\s*(?:items? |pieces? |units? )?left(?: in stock)?(?![\\p{L}\\p{N}_])",
      "low stock|limited stock|last one|high demand|hurry.{0,25}stock",
      "(?:someone|\\d+ people|a customer).{0,75}(?:purchased|bought|ordered)",
      "(?:purchased|bought|ordered) .{0,50}(?:minutes?|hours?|days?) ago",
      "\\d+\\s+(?:items? )?(?:sold|purchased|bought)(?![\\p{L}\\p{N}_])",
      "\\d+\\s+people\\s+(?:viewing|looking|watching|have purchased)"
    ],
    "K8": [
      "\u043D\u0435\u0442[,!]?\\s*(?:\u0441\u043F\u0430\u0441\u0438\u0431\u043E[,!]?\\s*)?\u044F\\s+\u043D\u0435\\s+\u0445\u043E\u0447\u0443\\s+(?:\u044D\u043A\u043E\u043D\u043E\u043C\u0438\u0442\u044C|\u0432\u044B\u0433\u043E\u0434[\\p{L}\\p{N}_]*|\u0437\u0434\u043E\u0440\u043E\u0432[\\p{L}\\p{N}_]*|\u0443\u0441\u043F\u0435\u0445[\\p{L}\\p{N}_]*|\u0441\u0447\u0430\u0441\u0442[\\p{L}\\p{N}_]*)",
      "\u043D\u0435\u0442[,!]?\\s*\u043C\u043D\u0435\\s+\u043D\u0435\\s+\u043D\u0443\u0436\u043D[\\p{L}\\p{N}_]*\\s+(?:\u044D\u043A\u043E\u043D\u043E\u043C\u0438\u044F|\u0432\u044B\u0433\u043E\u0434[\\p{L}\\p{N}_]*|\u043F\u043E\u043C\u043E\u0449\u044C)",
      "\u044F\\s+(?:\u043B\u044E\u0431\u043B\u044E|\u043F\u0440\u0435\u0434\u043F\u043E\u0447\u0438\u0442\u0430\u044E)\\s+(?:\u043F\u0435\u0440\u0435\u043F\u043B\u0430\u0447\u0438\u0432\u0430\u0442\u044C|\u043F\u043B\u0430\u0442\u0438\u0442\u044C\\s+\u0431\u043E\u043B\u044C\u0448\u0435)",
      "no[,!]?\\s*(?:thanks[,!]?\\s*)?i\\s+(?:don.t want to save|prefer paying more|hate saving)",
      "\u043E\u0442\u043A\u0430\u0437\u044B\u0432\u0430\u044E\u0441\u044C \u043E\u0442 \u0432\u044B\u0433\u043E\u0434\u044B",
      "no[,! ]*thanks.{0,35}(?:(?:pay|paying|spend|spending) (?:the )?full price|pay more|feel lucky|hate saving|don.t want (?:a |the )?(?:discount|deal|free|savings))",
      "i(?:.d| would) rather (?:pay|spend) (?:more|full price)",
      "i (?:like|prefer) (?:paying|to pay) (?:the )?(?:full price|more)",
      "no thanks.{0,35}don.t like (?:saving|discounts|free)"
    ]
  };
  var CONDITIONS = {
    "V1-renewal": "\u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0447\u0435\u0441\u043A[\\p{L}\\p{N}_]*\\s+(?:[\\p{L}\\p{N}_]+\\s+){0,2}(?:\u043F\u0440\u043E\u0434\u043B|\u043F\u0440\u043E\u043B\u043E\u043D\u0433|\u0432\u043E\u0437\u043E\u0431\u043D\u043E\u0432\u043B)[\\p{L}\\p{N}_]*|(?:\u043F\u0440\u043E\u0434\u043B|\u043F\u0440\u043E\u043B\u043E\u043D\u0433|\u0432\u043E\u0437\u043E\u0431\u043D\u043E\u0432\u043B)[\\p{L}\\p{N}_]*\\s+(?:[\\p{L}\\p{N}_]+\\s+){0,3}\u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0447\u0435\u0441\u043A[\\p{L}\\p{N}_]*|\u0430\u0432\u0442\u043E\u043F\u0440\u043E\u0434\u043B\u0435\u043D[\\p{L}\\p{N}_]*|auto(?:matic(?:ally)?)?[- ]renew[\\p{L}\\p{N}_]*",
    "V1-recurring": "(?:\u0435\u0436\u0435\u043C\u0435\u0441\u044F\u0447\u043D[\\p{L}\\p{N}_]*|\u0435\u0436\u0435\u0433\u043E\u0434\u043D[\\p{L}\\p{N}_]*|\u043A\u0430\u0436\u0434[\\p{L}\\p{N}_]* (?:\u043C\u0435\u0441\u044F\u0446|\u0433\u043E\u0434|\u043D\u0435\u0434\u0435\u043B\u044E)).{0,55}(?:\u0441\u043F\u0438\u0441|\u043E\u043F\u043B\u0430\u0442|\u043F\u043B\u0430\u0442[\u0435\u0451]\u0436|\u0440\u0443\u0431|\u20BD)|(?:\u0441\u043F\u0438\u0441|\u043E\u043F\u043B\u0430\u0442|\u043F\u043B\u0430\u0442[\u0435\u0451]\u0436).{0,55}(?:\u0435\u0436\u0435\u043C\u0435\u0441\u044F\u0447\u043D|\u043A\u0430\u0436\u0434\u044B\u0439 \u043C\u0435\u0441\u044F\u0446)|(?:\\d[\\d\\s.,]*\\s*(?:\u0440\u0443\u0431(?:\u043B[\u0435\u0451]\u0439|\u043B\u044F|\u044C)?\\.?|\u20BD|\u20AC|\\$|\u0442\u0435\u043D\u0433\u0435|\u20B8|\u0434\u043E\u043B\u043B\u0430\u0440[\\p{L}\\p{N}_]*|\u0435\u0432\u0440\u043E))\\s*(?:[/]|\u0432\\s+|\u0437\u0430\\s+)\\s*(?:\u043C\u0435\u0441(?:\u044F\u0446[\\p{L}\\p{N}_]*)?\\.?|\u043D\u0435\u0434\u0435\u043B[\\p{L}\\p{N}_]*|\u0433\u043E\u0434[\\p{L}\\p{N}_]*)|(?:[$\u20AC\xA3]\\s*\\d[\\d.,]*|\\d[\\d.,]*\\s*(?:usd|eur|gbp))\\s*(?:/|per\\s+|a\\s+|every\\s+)\\s*(?:month|year|week)(?![\\p{L}\\p{N}_])|billed (?:monthly|annually|weekly)|recurring (?:payment|charge|billing)",
    "V1-extra": "\u0434\u043E\u043F\u043E\u043B\u043D\u0438\u0442\u0435\u043B\u044C\u043D[\\p{L}\\p{N}_]* (?:\u043F\u043B\u0430\u0442[\\p{L}\\p{N}_]*|\u0441\u0431\u043E\u0440[\\p{L}\\p{N}_]*|\u043A\u043E\u043C\u0438\u0441\u0441\u0438[\\p{L}\\p{N}_]*|\u0443\u0441\u043B\u0443\u0433[\\p{L}\\p{N}_]*)|\u043F\u043B\u0430\u0442\u043D[\\p{L}\\p{N}_]* \u043E\u043F\u0446\u0438[\\p{L}\\p{N}_]*|(?:\u0432\u0437\u0438\u043C\u0430|\u0443\u0434\u0435\u0440\u0436\u0438\u0432\u0430|\u043D\u0430\u0447\u0438\u0441\u043B\u044F)[\\p{L}\\p{N}_]*.{0,40}(?:\u043F\u043B\u0430\u0442[\\p{L}\\p{N}_]*|\u043A\u043E\u043C\u0438\u0441\u0441\u0438[\\p{L}\\p{N}_]*|\u0441\u0431\u043E\u0440[\\p{L}\\p{N}_]*)|(?:\u043A\u043E\u043C\u0438\u0441\u0441\u0438[\\p{L}\\p{N}_]*|\u0441\u0431\u043E\u0440[\\p{L}\\p{N}_]*).{0,40}(?:\u0432\u0437\u0438\u043C\u0430|\u0443\u0434\u0435\u0440\u0436\u0438\u0432\u0430|\u043D\u0430\u0447\u0438\u0441\u043B\u044F|\u0441\u043E\u0441\u0442\u0430\u0432\u043B\u044F)[\\p{L}\\p{N}_]*|(?:\u0441\u0435\u0440\u0432\u0438\u0441\u043D|\u0430\u0433\u0435\u043D\u0442\u0441\u043A)[\\p{L}\\p{N}_]* \u0441\u0431\u043E\u0440[\\p{L}\\p{N}_]*|\u0437\u0430 (?:\u043E\u0442\u0434\u0435\u043B\u044C\u043D\u0443\u044E|\u0434\u043E\u043F\u043E\u043B\u043D\u0438\u0442\u0435\u043B\u044C\u043D\u0443\u044E) \u043F\u043B\u0430\u0442\u0443|\u043E\u043F\u043B\u0430\u0447\u0438\u0432\u0430[\\p{L}\\p{N}_]* \u043E\u0442\u0434\u0435\u043B\u044C\u043D\u043E|service fee|additional (?:fee|charge)|paid add[- ]on",
    "V1-trial": "(?:\u043F\u0440\u043E\u0431\u043D|\u0442\u0435\u0441\u0442\u043E\u0432|\u0431\u0435\u0441\u043F\u043B\u0430\u0442\u043D|\u043E\u0437\u043D\u0430\u043A\u043E\u043C\u0438\u0442\u0435\u043B\u044C\u043D)[\\p{L}\\p{N}_]* \u043F\u0435\u0440\u0438\u043E\u0434[\\p{L}\\p{N}_]*|\u043F\u0435\u0440\u0432[\\p{L}\\p{N}_]* \\d+ (?:\u0434\u043D|\u043D\u0435\u0434\u0435\u043B|\u043C\u0435\u0441\u044F\u0446)[\\p{L}\\p{N}_]* \u0431\u0435\u0441\u043F\u043B\u0430\u0442\u043D\u043E|\\d+ (?:\u0434\u043D|\u043D\u0435\u0434\u0435\u043B|\u043C\u0435\u0441\u044F\u0446)[\\p{L}\\p{N}_]* \u0431\u0435\u0441\u043F\u043B\u0430\u0442\u043D\u043E|free trial|trial period",
    "V1-trial-convert": "(?:(?:\u0431\u0435\u0441\u043F\u043B\u0430\u0442\u043D|\u043F\u0440\u043E\u0431\u043D|\u0442\u0435\u0441\u0442\u043E\u0432|\u043E\u0437\u043D\u0430\u043A\u043E\u043C\u0438\u0442\u0435\u043B\u044C\u043D)[\\p{L}\\p{N}_]* \u043F\u0435\u0440\u0438\u043E\u0434|\\d+ (?:\u0434\u043D|\u043D\u0435\u0434\u0435\u043B|\u043C\u0435\u0441\u044F\u0446)[\\p{L}\\p{N}_]* \u0431\u0435\u0441\u043F\u043B\u0430\u0442\u043D\u043E|free trial|\\d+\\s+days? free).{0,110}(?:\u0437\u0430\u0442\u0435\u043C|\u0434\u0430\u043B\u0435\u0435|\u043F\u043E\u0441\u043B\u0435|\u043F\u043E\u0442\u043E\u043C|\u043E\u043A\u043E\u043D\u0447\u0430\u043D\u0438[\\p{L}\\p{N}_]*|\u0438\u0441\u0442\u0435\u0447\u0435\u043D\u0438[\\p{L}\\p{N}_]*|then|after).{0,90}(?:\\d[\\d.,]*\\s*(?:\u20BD|\u0440\u0443\u0431[\\p{L}\\p{N}_]*|USD|EUR|\u20AC|\\$)|[$\u20AC\xA3]\\s*\\d|\u0441\u043F\u0438\u0441\u0430\u043D[\\p{L}\\p{N}_]*|\u0441\u043F\u0438\u0441\u044B\u0432\u0430[\\p{L}\\p{N}_]*|\u043E\u043F\u043B\u0430\u0442[\\p{L}\\p{N}_]*|charged|billed)",
    "V1-cancel-channel": "(?:(?:\u043E\u0442\u043C\u0435\u043D|\u043E\u0442\u043A\u043B\u044E\u0447|\u043F\u0440\u0435\u043A\u0440\u0430\u0442)[\\p{L}\\p{N}_]* \u043F\u043E\u0434\u043F\u0438\u0441[\\p{L}\\p{N}_]*|\u043E\u0442\u043A\u0430\u0437[\\p{L}\\p{N}_]* \u043E\u0442 \u043F\u043E\u0434\u043F\u0438\u0441[\\p{L}\\p{N}_]*|\u043F\u043E\u0434\u043F\u0438\u0441[\\p{L}\\p{N}_]* .{0,30}(?:\u043E\u0442\u043C\u0435\u043D|\u043E\u0442\u043A\u043B\u044E\u0447)[\\p{L}\\p{N}_]*).{0,80}(?:\u043F\u043E \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0443|\u043F\u043E\u0437\u0432\u043E\u043D|\u043F\u043E \u044D\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u043D\u043E\u0439 \u043F\u043E\u0447\u0442\u0435|\u043E\u0431\u0440\u0430\u0442\u0438\u0442\u044C\u0441\u044F \u0432 \u043F\u043E\u0434\u0434\u0435\u0440\u0436\u043A\u0443|\u0432 \u043E\u0444\u0438\u0441\u0435|\u043F\u0440\u0438 \u043B\u0438\u0447\u043D\u043E\u043C|\u043F\u0438\u0441\u044C\u043C\u0435\u043D\u043D[\\p{L}\\p{N}_]* \u0437\u0430\u044F\u0432\u043B\u0435\u043D\u0438[\\p{L}\\p{N}_]*|\u0437\u0430\u043A\u0430\u0437\u043D[\\p{L}\\p{N}_]* \u043F\u0438\u0441\u044C\u043C[\\p{L}\\p{N}_]*)|(?:cancel|cancellation).{0,45}(?:by phone|call us|contact support|by email)",
    "V1-refund": "\u0432\u043E\u0437\u0432\u0440\u0430\u0442[\\p{L}\\p{N}_]* (?:[\\p{L}\\p{N}_]+\\s+)?(?:\u0441\u0440\u0435\u0434\u0441\u0442\u0432|\u0434\u0435\u043D\u0435\u0433|\u0442\u043E\u0432\u0430\u0440[\\p{L}\\p{N}_]*|\u043E\u043F\u043B\u0430\u0442[\\p{L}\\p{N}_]*|\u0441\u0442\u043E\u0438\u043C\u043E\u0441\u0442[\\p{L}\\p{N}_]*)|(?:\u0441\u0440\u0435\u0434\u0441\u0442\u0432|\u0434\u0435\u043D\u044C\u0433\u0438|\u043E\u043F\u043B\u0430\u0442\u0430|\u0441\u0442\u043E\u0438\u043C\u043E\u0441\u0442\u044C|\u0441\u0443\u043C\u043C|\u043F\u043B\u0430\u0442[\u0430\u044B]).{0,60}(?:\u0432\u043E\u0437\u0432\u0440\u0430\u0449\u0430|\u0432\u0435\u0440\u043D)[\\p{L}\\p{N}_]*|(?:\u0432\u043E\u0437\u0432\u0440\u0430\u0449\u0430|\u0432\u0435\u0440\u043D)[\\p{L}\\p{N}_]*.{0,40}(?:\u0441\u0440\u0435\u0434\u0441\u0442\u0432|\u0434\u0435\u043D\u044C\u0433\u0438|\u043E\u043F\u043B\u0430\u0442|\u0441\u0442\u043E\u0438\u043C\u043E\u0441\u0442|\u0441\u0443\u043C\u043C)[\\p{L}\\p{N}_]*|\u043D\u0435 \u043F\u043E\u0434\u043B\u0435\u0436[\\p{L}\\p{N}_]* \u0432\u043E\u0437\u0432\u0440\u0430\u0442\u0443|\u0431\u0435\u0437 \u0432\u043E\u0437\u0432\u0440\u0430\u0442\u0430|refund[\\p{L}\\p{N}_]*|return policy",
    "V1-cancel": "(?:\u043E\u0442\u043C\u0435\u043D|\u043E\u0442\u043A\u043B\u044E\u0447|\u043F\u0440\u0435\u043A\u0440\u0430\u0442)[\\p{L}\\p{N}_]* \u043F\u043E\u0434\u043F\u0438\u0441[\\p{L}\\p{N}_]*|\u043F\u043E\u0434\u043F\u0438\u0441[\\p{L}\\p{N}_]* .{0,30}(?:\u043E\u0442\u043C\u0435\u043D|\u043E\u0442\u043A\u043B\u044E\u0447)[\\p{L}\\p{N}_]*|\u043E\u0442\u043A\u0430\u0437[\\p{L}\\p{N}_]* \u043E\u0442 \u043F\u043E\u0434\u043F\u0438\u0441[\\p{L}\\p{N}_]*|\u0440\u0430\u0441\u0442\u043E\u0440\u0436\u0435\u043D[\\p{L}\\p{N}_]*|\u0440\u0430\u0441\u0442\u043E\u0440\u0433[\\p{L}\\p{N}_]*|cancel(?:lation)? (?:your |the )?subscription|terminate (?:the )?agreement",
    "V2-data": "(?:\u0441\u043E\u0431\u0438\u0440\u0430|\u043E\u0431\u0440\u0430\u0431\u0430\u0442\u044B\u0432\u0430|\u0437\u0430\u043F\u0440\u0430\u0448\u0438\u0432\u0430|\u043F\u043E\u043B\u0443\u0447\u0430)[\\p{L}\\p{N}_]* .{0,80}(?:\u0434\u0430\u043D\u043D\u044B|\u0438\u043D\u0444\u043E\u0440\u043C\u0430\u0446\u0438|\u0441\u0432\u0435\u0434\u0435\u043D\u0438|\u0430\u0434\u0440\u0435\u0441|\u043D\u043E\u043C\u0435\u0440|\u0442\u0435\u043B\u0435\u0444\u043E\u043D|\u0433\u0435\u043E\u043B\u043E\u043A\u0430\u0446|\u043C\u0435\u0441\u0442\u043E\u043F\u043E\u043B\u043E\u0436\u0435\u043D)[\\p{L}\\p{N}_]*|(?:collect|process) .{0,75}(?:data|information|address)",
    "V2-purpose": "\u0446\u0435\u043B[\u044F\u044C\u0438][\\p{L}\\p{N}_]* \u043E\u0431\u0440\u0430\u0431\u043E\u0442\u043A\u0438|\u0432 (?:[\\p{L}\\p{N}_]+\\s+){0,2}\u0446\u0435\u043B\u044F\u0445|\u0441 \u0446\u0435\u043B\u044C\u044E|\u0434\u043B\u044F (?:\u043F\u0440\u0435\u0434\u043E\u0441\u0442\u0430\u0432\u043B\u0435\u043D\u0438\u044F|\u0443\u043B\u0443\u0447\u0448\u0435\u043D\u0438\u044F|\u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u044F|\u0430\u043D\u0430\u043B\u0438\u0442\u0438\u043A\u0438|\u0440\u0435\u043A\u043B\u0430\u043C\u044B|\u043C\u0430\u0440\u043A\u0435\u0442\u0438\u043D\u0433\u0430)|\u0447\u0442\u043E\u0431\u044B (?:\u0443\u043B\u0443\u0447\u0448|\u043F\u043E\u043A\u0430\u0437\u044B\u0432|\u043F\u0440\u0435\u0434\u043B\u0430\u0433|\u043F\u0440\u0435\u0434\u043E\u0441\u0442\u0430\u0432)[\\p{L}\\p{N}_]*|(?:purpose|to provide|to improve|to operate)",
    "V2-sharing": "\u0442\u0440\u0435\u0442\u044C\u0438[\\p{L}\\p{N}_]* \u043B\u0438\u0446[\\p{L}\\p{N}_]*|(?:\u043F\u0435\u0440\u0435\u0434\u0430|\u0440\u0430\u0441\u043A\u0440\u044B\u0432\u0430|\u043F\u0440\u0435\u0434\u043E\u0441\u0442\u0430\u0432\u043B\u044F)[\\p{L}\\p{N}_]* .{0,60}(?:\u043F\u0430\u0440\u0442\u043D[\u0435\u0451]\u0440[\\p{L}\\p{N}_]*|\u043A\u043E\u043C\u043F\u0430\u043D\u0438[\\p{L}\\p{N}_]*|\u0434\u0430\u043D\u043D\u044B[\\p{L}\\p{N}_]*)|third[- ]part(?:y|ies)|share .{0,40}(?:partners|data)",
    "V2-retention": "\u0445\u0440\u0430\u043D[\\p{L}\\p{N}_]*.{0,60}(?:\u0434\u043D[\\p{L}\\p{N}_]*|\u043C\u0435\u0441\u044F\u0446[\\p{L}\\p{N}_]*|(?<![\\p{L}\\p{N}_])\u043B\u0435\u0442(?![\\p{L}\\p{N}_])|\u0433\u043E\u0434[\\p{L}\\p{N}_]*|\u043D\u0435\u043E\u0431\u0445\u043E\u0434\u0438\u043C[\\p{L}\\p{N}_]*|\u0441\u0440\u043E\u043A[\\p{L}\\p{N}_]*|\u0431\u0435\u0441\u0441\u0440\u043E\u0447\u043D\u043E|\u043D\u0435 \u043E\u0433\u0440\u0430\u043D\u0438\u0447[\\p{L}\\p{N}_]*)|\u0441\u0440\u043E\u043A[\\p{L}\\p{N}_]* \u0445\u0440\u0430\u043D\u0435\u043D[\\p{L}\\p{N}_]*|retain .{0,60}(?:days|months|years|necessary)|retention period",
    "V2-ads": "\u043F\u0435\u0440\u0441\u043E\u043D\u0430\u043B\u0438\u0437\u0438\u0440\u043E\u0432\u0430\u043D\u043D[\\p{L}\\p{N}_]* \u0440\u0435\u043A\u043B\u0430\u043C[\\p{L}\\p{N}_]*|\u0442\u0430\u0440\u0433\u0435\u0442\u0438\u0440\u043E\u0432\u0430\u043D\u043D[\\p{L}\\p{N}_]* \u0440\u0435\u043A\u043B\u0430\u043C[\\p{L}\\p{N}_]*|\u0440\u0435\u043A\u043B\u0430\u043C\u043D[\\p{L}\\p{N}_]* (?:\u0446\u0435\u043B|\u0440\u0430\u0441\u0441\u044B\u043B|\u0441\u043E\u043E\u0431\u0449\u0435\u043D|\u043F\u0440\u0435\u0434\u043B\u043E\u0436\u0435\u043D)[\\p{L}\\p{N}_]*|\u043F\u043E\u043A\u0430\u0437\u044B\u0432\u0430[\\p{L}\\p{N}_]* .{0,20}\u0440\u0435\u043A\u043B\u0430\u043C[\\p{L}\\p{N}_]*|\u043C\u0430\u0440\u043A\u0435\u0442\u0438\u043D\u0433\u043E\u0432[\\p{L}\\p{N}_]*|\u043F\u0440\u043E\u0444\u0438\u043B\u0438\u0440\u043E\u0432\u0430\u043D\u0438[\\p{L}\\p{N}_]*|targeted advertising|profiling|personalized ads",
    "V2-delete": "\u0443\u0434\u0430\u043B[\\p{L}\\p{N}_]* .{0,30}\u0434\u0430\u043D\u043D\u044B[\\p{L}\\p{N}_]*|(?:\u043E\u0442\u043E\u0437\u0432\u0430|\u043E\u0442\u0437\u044B\u0432)[\\p{L}\\p{N}_]* .{0,20}\u0441\u043E\u0433\u043B\u0430\u0441\u0438[\\p{L}\\p{N}_]*|\u043F\u0440\u0430\u0432\u043E \u043D\u0430 \u0443\u0434\u0430\u043B\u0435\u043D\u0438\u0435|delete .{0,35}(?:data|information)|right to erasure"
  };

  // src/shared.ts
  var BASE = "http://127.0.0.1:8000";
  var defaults = { auto: false, highlight: true, apiBase: BASE };
  function normalizeApiBase(value) {
    const u = new URL(value);
    const local = ["127.0.0.1", "localhost"].includes(u.hostname);
    if (u.protocol !== "https:" && !(local && u.protocol === "http:") || u.username || u.password || u.pathname !== "/" || u.search || u.hash) throw Error("\u0410\u0434\u0440\u0435\u0441 \u0434\u043E\u043B\u0436\u0435\u043D \u043D\u0430\u0447\u0438\u043D\u0430\u0442\u044C\u0441\u044F \u0441 https:// \u0438 \u043D\u0435 \u0441\u043E\u0434\u0435\u0440\u0436\u0430\u0442\u044C \u043D\u0438\u0447\u0435\u0433\u043E \u043F\u043E\u0441\u043B\u0435 \u0438\u043C\u0435\u043D\u0438 \u0441\u0430\u0439\u0442\u0430. \u0414\u043B\u044F \u0441\u0432\u043E\u0435\u0433\u043E \u043A\u043E\u043C\u043F\u044C\u044E\u0442\u0435\u0440\u0430 \u043F\u043E\u0434\u043E\u0439\u0434\u0451\u0442 http://127.0.0.1:8000");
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
  var PLAIN = "#e4e4e8";
  var MORE = { K1: [/потеряете вс[её]|lose everything/giu], K8: [/предпочитаю переплачивать/giu] };
  var tricks = TRICKS.map((t) => ({ code: t.code, title: t.name, reason: t.why, advice: t.advice, color: t.color, tests: [...(RULES[t.code] || []).map((p) => new RegExp(p, "giu")), ...MORE[t.code] || []] }));
  var purchase = [
    ["V1-renewal", "\u0410\u0432\u0442\u043E\u043F\u0440\u043E\u0434\u043B\u0435\u043D\u0438\u0435", "\u041F\u043E\u0434\u043F\u0438\u0441\u043A\u0430 \u043F\u0440\u043E\u0434\u043B\u0438\u0442\u0441\u044F, \u0434\u0430\u0436\u0435 \u0435\u0441\u043B\u0438 \u0432\u044B \u043E \u043D\u0435\u0439 \u0437\u0430\u0431\u0443\u0434\u0435\u0442\u0435."],
    ["V1-recurring", "\u0420\u0435\u0433\u0443\u043B\u044F\u0440\u043D\u044B\u0435 \u0441\u043F\u0438\u0441\u0430\u043D\u0438\u044F", "\u0414\u0435\u043D\u044C\u0433\u0438 \u0431\u0443\u0434\u0443\u0442 \u0441\u043D\u0438\u043C\u0430\u0442\u044C \u0441\u043D\u043E\u0432\u0430 \u0438 \u0441\u043D\u043E\u0432\u0430. \u041F\u043E\u0441\u043C\u043E\u0442\u0440\u0438\u0442\u0435 \u0441\u0443\u043C\u043C\u0443 \u0438 \u0434\u0435\u043D\u044C."],
    ["V1-extra", "\u0414\u043E\u043F\u043E\u043B\u043D\u0438\u0442\u0435\u043B\u044C\u043D\u0430\u044F \u043F\u043B\u0430\u0442\u0430", "\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435, \u0432\u0445\u043E\u0434\u0438\u0442 \u043B\u0438 \u043E\u043D\u0430 \u0432 \u0446\u0435\u043D\u0443."],
    ["V1-trial", "\u041F\u0440\u043E\u0431\u043D\u044B\u0439 \u043F\u0435\u0440\u0438\u043E\u0434", "\u041F\u043E\u0441\u043C\u043E\u0442\u0440\u0438\u0442\u0435, \u0447\u0442\u043E \u0431\u0443\u0434\u0435\u0442, \u043A\u043E\u0433\u0434\u0430 \u043E\u043D \u043A\u043E\u043D\u0447\u0438\u0442\u0441\u044F."],
    ["V1-trial-convert", "\u041F\u043E\u0441\u043B\u0435 \u043F\u0440\u043E\u0431\u043D\u043E\u0433\u043E \u043F\u0440\u0438\u0434\u0451\u0442\u0441\u044F \u043F\u043B\u0430\u0442\u0438\u0442\u044C", "\u0417\u0430\u043F\u043E\u043C\u043D\u0438\u0442\u0435 \u0441\u0443\u043C\u043C\u0443 \u0438 \u0434\u0435\u043D\u044C \u043F\u0435\u0440\u0432\u043E\u0433\u043E \u0441\u043F\u0438\u0441\u0430\u043D\u0438\u044F."],
    ["V1-cancel-channel", "\u041E\u0442\u043C\u0435\u043D\u0438\u0442\u044C \u043C\u043E\u0436\u043D\u043E \u043D\u0435 \u043D\u0430 \u0441\u0430\u0439\u0442\u0435", "\u041F\u0440\u0438\u0434\u0451\u0442\u0441\u044F \u0437\u0432\u043E\u043D\u0438\u0442\u044C \u0438\u043B\u0438 \u043F\u0438\u0441\u0430\u0442\u044C. \u0421\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u0435 \u043A\u043E\u043D\u0442\u0430\u043A\u0442\u044B \u0437\u0430\u0440\u0430\u043D\u0435\u0435."],
    ["V1-refund", "\u0412\u043E\u0437\u0432\u0440\u0430\u0442 \u0434\u0435\u043D\u0435\u0433", "\u041F\u043E\u0441\u043C\u043E\u0442\u0440\u0438\u0442\u0435, \u0437\u0430 \u0447\u0442\u043E \u0438 \u0432 \u043A\u0430\u043A\u043E\u0439 \u0441\u0440\u043E\u043A \u0432\u0435\u0440\u043D\u0443\u0442."],
    ["V1-cancel", "\u041E\u0442\u043C\u0435\u043D\u0430 \u043F\u043E\u0434\u043F\u0438\u0441\u043A\u0438", "\u0414\u043E \u043E\u043F\u043B\u0430\u0442\u044B \u043F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435, \u043B\u0435\u0433\u043A\u043E \u043B\u0438 \u043E\u0442\u043C\u0435\u043D\u0438\u0442\u044C."]
  ];
  var privacy = [
    ["V2-data", "\u041A\u0430\u043A\u0438\u0435 \u0434\u0430\u043D\u043D\u044B\u0435 \u0441\u043E\u0431\u0438\u0440\u0430\u044E\u0442", "\u041F\u043E\u0434\u0443\u043C\u0430\u0439\u0442\u0435, \u0437\u0430\u0447\u0435\u043C \u043E\u043D\u0438 \u044D\u0442\u043E\u043C\u0443 \u0441\u0430\u0439\u0442\u0443."],
    ["V2-purpose", "\u0417\u0430\u0447\u0435\u043C \u0441\u043E\u0431\u0438\u0440\u0430\u044E\u0442", "\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435, \u043D\u0430\u0437\u0432\u0430\u043D\u044B \u043B\u0438 \u0446\u0435\u043B\u0438 \u043F\u0440\u044F\u043C\u043E."],
    ["V2-sharing", "\u041A\u043E\u043C\u0443 \u043F\u0435\u0440\u0435\u0434\u0430\u044E\u0442", "\u041F\u043E\u0441\u043C\u043E\u0442\u0440\u0438\u0442\u0435, \u043D\u0430\u0437\u0432\u0430\u043D\u044B \u043B\u0438 \u043A\u043E\u043C\u043F\u0430\u043D\u0438\u0438."],
    ["V2-retention", "\u0421\u043A\u043E\u043B\u044C\u043A\u043E \u0445\u0440\u0430\u043D\u044F\u0442", "\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435, \u043D\u0430\u0437\u0432\u0430\u043D \u043B\u0438 \u0441\u0440\u043E\u043A."],
    ["V2-ads", "\u0420\u0435\u043A\u043B\u0430\u043C\u0430 \u043F\u043E \u0432\u0430\u0448\u0438\u043C \u0434\u0430\u043D\u043D\u044B\u043C", "\u041F\u043E\u0438\u0449\u0438\u0442\u0435, \u043A\u0430\u043A \u043E\u0442 \u043D\u0435\u0451 \u043E\u0442\u043A\u0430\u0437\u0430\u0442\u044C\u0441\u044F."],
    ["V2-delete", "\u041A\u0430\u043A \u0443\u0434\u0430\u043B\u0438\u0442\u044C \u0434\u0430\u043D\u043D\u044B\u0435", "\u0417\u0430\u043F\u043E\u043C\u043D\u0438\u0442\u0435, \u043A\u0443\u0434\u0430 \u043F\u0438\u0441\u0430\u0442\u044C."]
  ];
  var plain = (list) => list.map(([code, title, reason]) => ({ code, title, tests: [new RegExp(CONDITIONS[code], "giu")], reason, color: PLAIN }));
  var MODES = { signals: tricks, purchase: plain(purchase), privacy: plain(privacy) };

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
        if (!await extensionApi.permissions.contains({ origins: [permissionPattern(base)] })) throw Error("\u0411\u0440\u0430\u0443\u0437\u0435\u0440 \u043D\u0435 \u043F\u0443\u0441\u043A\u0430\u0435\u0442 \u0440\u0430\u0441\u0448\u0438\u0440\u0435\u043D\u0438\u0435 \u043D\u0430 \u0441\u0435\u0440\u0432\u0435\u0440 \u041A\u0440\u044E\u0447\u043A\u0430. \u041D\u0430\u0436\u043C\u0438\u0442\u0435 \u043A\u043D\u043E\u043F\u043A\u0443 \u0435\u0449\u0451 \u0440\u0430\u0437 \u0438 \u0440\u0430\u0437\u0440\u0435\u0448\u0438\u0442\u0435 \u0434\u043E\u0441\u0442\u0443\u043F.");
      }
      const response = await fetchWithTimeout(base + "/api/v1/" + path, { method: "POST", headers: { "Content-Type": raw ? "image/png" : "application/json" }, body: raw ? body : JSON.stringify(body) }, path === "check" ? 95e3 : 45e3).catch(() => {
        throw Error("\u0421\u0435\u0440\u0432\u0435\u0440 \u041A\u0440\u044E\u0447\u043A\u0430 \u043D\u0435 \u043E\u0442\u0432\u0435\u0447\u0430\u0435\u0442. \u041F\u0440\u043E\u0432\u0435\u0440\u043A\u0430 \u0441\u0430\u043C\u043E\u0439 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u044B \u0440\u0430\u0431\u043E\u0442\u0430\u0435\u0442 \u0438 \u0431\u0435\u0437 \u043D\u0435\u0433\u043E.");
      });
      const data = await response.json().catch(() => ({ detail: "\u0421\u0435\u0440\u0432\u0435\u0440 \u043E\u0442\u0432\u0435\u0442\u0438\u043B \u043D\u0435\u043F\u043E\u043D\u044F\u0442\u043D\u043E. \u041F\u043E\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0435\u0449\u0451 \u0440\u0430\u0437." }));
      if (!response.ok) throw Error(typeof data.detail === "string" ? data.detail : "\u0421\u0435\u0440\u0432\u0435\u0440 \u043D\u0435 \u0441\u043F\u0440\u0430\u0432\u0438\u043B\u0441\u044F \u0441 \u0437\u0430\u043F\u0440\u043E\u0441\u043E\u043C (" + response.status + ").");
      return data;
    }
  };

  // src/background.ts
  var apiClient = new ApiClient();
  var MENU = "kruchok-check";
  async function homeServer() {
    try {
      return normalizeApiBase((await (await fetch(extensionApi.runtime.getURL("server.json"))).json()).server);
    } catch {
      return BASE;
    }
  }
  extensionApi.runtime.onInstalled.addListener(() => {
    void (async () => {
      if (extensionApi.contextMenus) {
        await extensionApi.contextMenus.removeAll();
        extensionApi.contextMenus.create({ id: MENU, title: "\u041F\u0440\u043E\u0432\u0435\u0440\u0438\u0442\u044C, \u043F\u0440\u0430\u0432\u0434\u0430 \u043B\u0438 \u044D\u0442\u043E", contexts: ["selection"] });
      }
      const stored = (await extensionApi.storage.local.get("settings")).settings, before = (await extensionApi.storage.local.get("home")).home;
      const home = await homeServer(), settings = { ...defaults, ...stored };
      if (!stored || settings.apiBase === (before || BASE)) settings.apiBase = home;
      await extensionApi.storage.local.set({ settings, home });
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
  async function badge(tabId, text) {
    await extensionApi.action.setBadgeText({ tabId, text });
    await extensionApi.action.setBadgeBackgroundColor({ tabId, color: "#ffffff" });
    if (typeof extensionApi.action.setBadgeTextColor === "function") await extensionApi.action.setBadgeTextColor({ tabId, color: "#141416" });
  }
  async function scanTab(id, mode, highlight, auto = false) {
    const tab = await extensionApi.tabs.get(id), stop = (skipped) => ({ url: "", findings: [], mode, skipped });
    if (!tab.url || !/^https?:/.test(tab.url)) return stop("\u042D\u0442\u043E \u0441\u043B\u0443\u0436\u0435\u0431\u043D\u0430\u044F \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0430 \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0430, \u0435\u0451 \u043F\u0440\u043E\u0447\u0438\u0442\u0430\u0442\u044C \u043D\u0435\u043B\u044C\u0437\u044F. \u041E\u0442\u043A\u0440\u043E\u0439\u0442\u0435 \u043B\u044E\u0431\u043E\u0439 \u0441\u0430\u0439\u0442 \u0438 \u043D\u0430\u0436\u043C\u0438\u0442\u0435 \u043D\u0430 \u043A\u0440\u044E\u0447\u043E\u043A \u0435\u0449\u0451 \u0440\u0430\u0437.");
    if (restricted(tab.url)) return stop("\u041F\u043E\u0445\u043E\u0436\u0435 \u043D\u0430 \u043F\u043E\u0447\u0442\u0443, \u043F\u0435\u0440\u0435\u043F\u0438\u0441\u043A\u0443 \u0438\u043B\u0438 \u0432\u0445\u043E\u0434 \u0432 \u0430\u043A\u043A\u0430\u0443\u043D\u0442. \u0422\u0430\u043A\u0438\u0435 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u044B \u041A\u0440\u044E\u0447\u043E\u043A \u043D\u0435 \u0447\u0438\u0442\u0430\u0435\u0442.");
    try {
      await extensionApi.scripting.executeScript({ target: { tabId: id }, files: ["content.js"] });
      const result = await extensionApi.tabs.sendMessage(id, { type: "SCAN_PAGE", mode, highlight, auto });
      if (result.error) throw new Error(result.error);
      await badge(id, result.skipped || mode !== "signals" ? "" : String(result.findings.length));
      return result;
    } catch {
      return stop("\u0411\u0440\u0430\u0443\u0437\u0435\u0440 \u043D\u0435 \u043F\u0443\u0441\u0442\u0438\u043B \u0440\u0430\u0441\u0448\u0438\u0440\u0435\u043D\u0438\u0435 \u043D\u0430 \u044D\u0442\u0443 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0443. \u041E\u0431\u043D\u043E\u0432\u0438\u0442\u0435 \u0435\u0451 \u0438 \u043D\u0430\u0436\u043C\u0438\u0442\u0435 \u043D\u0430 \u043A\u0440\u044E\u0447\u043E\u043A \u0435\u0449\u0451 \u0440\u0430\u0437.");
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
        await extensionApi.action.setBadgeText({ tabId: id, text: msg.status === "unavailable" ? "" : String(msg.count) });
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
        if (!tab.active || !tab.url || restricted(tab.url)) throw Error("\u041D\u0430 \u044D\u0442\u043E\u0439 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0435 \u0432\u044B\u0434\u0435\u043B\u0435\u043D\u043D\u044B\u0439 \u0442\u0435\u043A\u0441\u0442 \u0432\u0437\u044F\u0442\u044C \u043D\u0435\u043B\u044C\u0437\u044F. \u0421\u043A\u043E\u043F\u0438\u0440\u0443\u0439\u0442\u0435 \u0435\u0433\u043E \u0438 \u0432\u0441\u0442\u0430\u0432\u044C\u0442\u0435 \u0441\u0430\u043C\u0438.");
        const rows = await extensionApi.scripting.executeScript({ target: { tabId: tab.id }, func: () => {
          if (document.querySelector('input[type="password"], [contenteditable="true"], input[autocomplete*="cc-"]')) return null;
          const text = window.getSelection()?.toString().trim() || "";
          if (!text || /(?:[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\d[ -]?){13,19}|(?:пароль|password|cvv)\s*[:=])/i.test(text)) return null;
          return { text: text.slice(0, 2e3), origin: { url: location.origin + location.pathname, title: document.title.slice(0, 300), author: document.querySelector('meta[name="author"]')?.content?.slice(0, 160) || "", date: document.querySelector('meta[property="article:published_time"]')?.content?.slice(0, 50) || "" } };
        } });
        if (!rows[0]?.result) throw Error("\u0421\u043D\u0430\u0447\u0430\u043B\u0430 \u0432\u044B\u0434\u0435\u043B\u0438\u0442\u0435 \u0442\u0435\u043A\u0441\u0442 \u043D\u0430 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0435 \u043C\u044B\u0448\u044C\u044E. \u041F\u0438\u0441\u044C\u043C\u0430, \u043F\u0430\u0440\u043E\u043B\u0438 \u0438 \u043D\u043E\u043C\u0435\u0440\u0430 \u043A\u0430\u0440\u0442 \u041A\u0440\u044E\u0447\u043E\u043A \u043D\u0435 \u0431\u0435\u0440\u0451\u0442.");
        return rows[0].result;
      }
      if (msg.type === "CAPTURE") {
        const tab = await extensionApi.tabs.get(msg.tabId);
        if (!tab.active || !tab.url || restricted(tab.url) || typeof extensionApi.tabs.captureVisibleTab !== "function") throw new Error("\u042D\u0442\u0443 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0443 \u0441\u043D\u044F\u0442\u044C \u043D\u0435\u043B\u044C\u0437\u044F. \u0421\u0434\u0435\u043B\u0430\u0439\u0442\u0435 \u0441\u043D\u0438\u043C\u043E\u043A \u044D\u043A\u0440\u0430\u043D\u0430 \u0441\u0430\u043C\u0438 \u0438 \u043F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u0435\u0433\u043E \u043D\u0430 \u0441\u0430\u0439\u0442\u0435.");
        const probe = await extensionApi.scripting.executeScript({ target: { tabId: tab.id }, func: () => !!document.querySelector('input[type="password"],[contenteditable="true"],input[autocomplete*="cc-number"]') });
        if (probe.length !== 1 || probe[0].result !== false) throw new Error("\u0417\u0434\u0435\u0441\u044C \u0432\u0432\u043E\u0434\u044F\u0442 \u043F\u0430\u0440\u043E\u043B\u044C, \u043A\u0430\u0440\u0442\u0443 \u0438\u043B\u0438 \u043B\u0438\u0447\u043D\u044B\u0439 \u0442\u0435\u043A\u0441\u0442. \u0422\u0430\u043A\u0438\u0435 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u044B \u041A\u0440\u044E\u0447\u043E\u043A \u043D\u0435 \u0441\u043D\u0438\u043C\u0430\u0435\u0442.");
        const before = await extensionApi.tabs.query({ active: true, windowId: tab.windowId });
        if (before[0]?.id !== tab.id || before[0]?.url !== tab.url) throw new Error("\u0412\u043A\u043B\u0430\u0434\u043A\u0430 \u0441\u043C\u0435\u043D\u0438\u043B\u0430\u0441\u044C. \u0412\u0435\u0440\u043D\u0438\u0442\u0435\u0441\u044C \u043D\u0430 \u043D\u0435\u0451 \u0438 \u043F\u043E\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0435\u0449\u0451 \u0440\u0430\u0437.");
        const d = await extensionApi.tabs.captureVisibleTab(tab.windowId, { format: "png" });
        const after = await extensionApi.tabs.query({ active: true, windowId: tab.windowId });
        if (after[0]?.id !== tab.id || after[0]?.url !== tab.url) throw new Error("\u0412\u043A\u043B\u0430\u0434\u043A\u0430 \u0441\u043C\u0435\u043D\u0438\u043B\u0430\u0441\u044C. \u0412\u0435\u0440\u043D\u0438\u0442\u0435\u0441\u044C \u043D\u0430 \u043D\u0435\u0451 \u0438 \u043F\u043E\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0435\u0449\u0451 \u0440\u0430\u0437.");
        const blob = await (await fetch(d)).blob();
        if (blob.size > 8 * 1024 * 1024) throw new Error("\u0421\u043D\u0438\u043C\u043E\u043A \u0441\u043B\u0438\u0448\u043A\u043E\u043C \u0431\u043E\u043B\u044C\u0448\u043E\u0439. \u0423\u043C\u0435\u043D\u044C\u0448\u0438\u0442\u0435 \u043E\u043A\u043D\u043E \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0430 \u0438 \u043F\u043E\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0435\u0449\u0451 \u0440\u0430\u0437.");
        return { scan: await apiClient.request("analyze", blob, true), image: d };
      }
      if (msg.type === "GET_SELECTION") return consumeTicket(msg.ticket);
    })().then(send, (e) => send({ error: e instanceof Error ? e.message : "\u041D\u0435 \u043F\u043E\u043B\u0443\u0447\u0438\u043B\u043E\u0441\u044C. \u041F\u043E\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0435\u0449\u0451 \u0440\u0430\u0437." }));
    return true;
  });
})();
