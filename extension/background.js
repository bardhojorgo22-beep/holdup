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

async function analyze({ url, linkText, page, preview }) {
  const s = await settings();
  if (!page && preview) page = await previewPage(url);
  try {
    const res = await fetch(s.apiBase.replace(/\/$/, "") + "/api/analyze", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url, linkText, page, lang: s.lang }),
      signal: AbortSignal.timeout(15000),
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
    if (msg.type === "settings") return reply(await settings());
    if (msg.type === "blocked") {
      const s = await settings();
      await chrome.storage.sync.set({ blocked: (s.blocked || 0) + 1 });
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
  })();
  return true;
});
