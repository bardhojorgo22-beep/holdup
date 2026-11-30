// HoldUp background worker: talks to the AI backend, guards downloads, stores settings.
importScripts("rules.js", "i18n.js");

const DEFAULTS = {
  enabled: true,
  lang: "en",
  apiBase: "https://holdup-scam-stopper.vercel.app", // change in the popup after deploying
  familyName: "",
  familyPhone: "",
  blocked: 0,
};

async function settings() {
  return { ...DEFAULTS, ...(await chrome.storage.sync.get(DEFAULTS)) };
}

// Read a page's text WITHOUT opening it (nothing on the page runs).
async function previewPage(url) {
  try {
    const res = await fetch(url, { credentials: "omit", redirect: "follow", signal: AbortSignal.timeout(4000) });
    const type = res.headers.get("content-type") || "";
    if (!type.includes("text/html")) return { finalUrl: res.url };
    const html = (await res.text()).slice(0, 400000);
    const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "").trim();
    const text = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&apos;|&#x27;|&#39;/g, "'")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 6000);
    return {
      finalUrl: res.url,
      title,
      text,
      hasPassword: /<input[^>]+type=["']?password/i.test(html),
      hasCardField: /(cc-number|card.?number|cardnumber|numri i kartës|cvv|cvc)/i.test(html),
    };
  } catch {
    return null; // site didn't answer: the backend will check if it even exists
  }
}

// Fallback when the backend/AI can't be reached: use the local rules only.
function localResult(url, linkText, page, lang) {
  const u = HoldUpRules.analyzeUrl(url, linkText);
  const p = page ? HoldUpRules.analyzePage({ ...page, host: u.host }) : { signals: [] };
  const signals = [...u.signals, ...p.signals];
  const score = Math.min(100, signals.reduce((s, x) => s + x.weight, 0));
  return {
    url,
    host: u.host,
    verdict: score >= 60 ? "danger" : score >= 25 ? "caution" : "safe",
    signals: signals.map((s) => ({ id: s.id, text: lang === "sq" ? s.sq : s.en })),
    ai: null,
    aiUsed: false,
    offline: true,
  };
}

// Screenshot of what the person is looking at, shrunk to keep it small.
// Only taken when the safety rules already found something, or right before someone types a password.
async function captureTab(windowId) {
  try {
    const dataUrl = await chrome.tabs.captureVisibleTab(windowId, { format: "jpeg", quality: 60 });
    const blob = await (await fetch(dataUrl)).blob();
    const bmp = await createImageBitmap(blob);
    const scale = Math.min(1, 1100 / bmp.width);
    const c = new OffscreenCanvas(Math.round(bmp.width * scale), Math.round(bmp.height * scale));
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const out = await c.convertToBlob({ type: "image/jpeg", quality: 0.7 });
    const buf = new Uint8Array(await out.arrayBuffer());
    let bin = "";
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return "data:image/jpeg;base64," + btoa(bin);
  } catch (e) {
    console.warn("HoldUp screenshot failed:", e.message);
    return null;
  }
}

async function analyze({ url, linkText, page, preview }) {
  const s = await settings();
  if (!page && preview) page = await previewPage(url);
  try {
    const res = await fetch(s.apiBase.replace(/\/$/, "") + "/api/analyze", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url, linkText, page, lang: s.lang }),
      signal: AbortSignal.timeout(28000),
    });
    if (!res.ok) throw new Error("backend " + res.status);
    return await res.json();
  } catch (e) {
    console.warn("HoldUp backend unreachable, using local rules:", e.message);
    return localResult(url, linkText, page, s.lang);
  }
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  (async () => {
    if (msg.type === "analyze") return reply(await analyze(msg));
    if (msg.type === "capture" && sender.tab) return reply(await captureTab(sender.tab.windowId));
    if (msg.type === "analyzeEmail") {
      const s = await settings();
      try {
        const res = await fetch(s.apiBase.replace(/\/$/, "") + "/api/analyze-email", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(msg.email),
          signal: AbortSignal.timeout(28000),
        });
        return reply(res.ok ? await res.json() : null);
      } catch {
        return reply(null); // gmail.js falls back to the local rules
      }
    }
    if (msg.type === "settings") return reply(await settings());
    if (msg.type === "blocked") {
      const s = await settings();
      await chrome.storage.sync.set({ blocked: (s.blocked || 0) + 1 });
      // A short history for the family report: kept only on this computer, last 30 items
      const { history = [] } = await chrome.storage.local.get("history");
      history.unshift({ t: Date.now(), host: String(msg.host || "").slice(0, 80), kind: msg.kind || "page" });
      await chrome.storage.local.set({ history: history.slice(0, 30) });
      return reply(true);
    }
    if (msg.type === "goSafe" && sender.tab) {
      await chrome.tabs.update(sender.tab.id, { url: "chrome://newtab/" });
      return reply(true);
    }
    if (msg.type === "family") {
      const s = await settings();
      const phone = (s.familyPhone || "").replace(/[^\d]/g, "");
      const text = HoldUpText[s.lang].familyMsg.replace("{host}", msg.host || msg.url || "");
      await chrome.tabs.create({ url: `https://wa.me/${phone}?text=${encodeURIComponent(text)}` });
      return reply(true);
    }
    if (msg.type === "allowDownload") {
      const { allowed = [] } = await chrome.storage.session.get("allowed");
      allowed.push(msg.url);
      await chrome.storage.session.set({ allowed });
      chrome.downloads.download({ url: msg.url, filename: msg.name || undefined });
      return reply(true);
    }
  })();
  return true; // async reply
});

// ---- Right-click "Is this safe?" ----
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: "holdup-link", title: "Is this link safe? (HoldUp)", contexts: ["link"] });
    chrome.contextMenus.create({ id: "holdup-page", title: "Is this page safe? (HoldUp)", contexts: ["page"] });
  });
});
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (!tab?.id) return;
  chrome.tabs.sendMessage(tab.id, { type: "manualCheck", linkUrl: info.menuItemId === "holdup-link" ? info.linkUrl : null });
});

// ---- Download guard ----
chrome.downloads.onDeterminingFilename.addListener((item, suggest) => {
  (async () => {
    const s = await settings();
    const { allowed = [] } = await chrome.storage.session.get("allowed");
    const name = (item.filename || "").split(/[\\/]/).pop();
    const check = HoldUpRules.analyzeFileName(name);
    let host = "";
    try { host = new URL(item.finalUrl || item.url).hostname; } catch {}
    const trusted = HoldUpRules.isTrusted(host);
    const risky = check.score >= 60 || (check.score >= 35 && !trusted);

    if (!s.enabled || !risky || allowed.includes(item.url)) { try { suggest(); } catch {} return; }

    try { suggest(); } catch {}
    try { await chrome.downloads.cancel(item.id); await chrome.downloads.erase({ id: item.id }); } catch {}
    const reason = check.signals[0]?.[s.lang === "sq" ? "sq" : "en"] || "";
    const q = new URLSearchParams({ url: item.url, name, host, reason });
    chrome.tabs.create({ url: chrome.runtime.getURL("warning.html?" + q) });
    await chrome.storage.sync.set({ blocked: (s.blocked || 0) + 1 });
    const { history = [] } = await chrome.storage.local.get("history");
    history.unshift({ t: Date.now(), host: name, kind: "download" });
    await chrome.storage.local.set({ history: history.slice(0, 30) });
  })();
  return true;
});
