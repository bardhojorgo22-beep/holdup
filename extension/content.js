// HoldUp content script: checks links before they open and pages when they load,
// and shows the big warning screen.
(() => {
  if (window.__holdup) return;
  window.__holdup = true;

  const R = globalThis.HoldUpRules;
  let S = { enabled: true, lang: "en", familyName: "", familyPhone: "" };
  const T = () => globalThis.HoldUpText[S.lang] || globalThis.HoldUpText.en;
  const allowOnce = new Set();
  let overlayOpen = false;

  const send = (msg) => new Promise((res) => chrome.runtime.sendMessage(msg, res));
  // Some pages (sandboxed files, some embeds) don't allow sessionStorage at all: never crash on them.
  const memory = new Map();
  const ssGet = (k) => { try { return sessionStorage.getItem(k); } catch { return memory.get(k) || null; } };
  const ssSet = (k, v) => { try { sessionStorage.setItem(k, v); } catch { memory.set(k, v); } };

  // ---------- 1. Links: check BEFORE they open ----------
  document.addEventListener("click", onClick, true);

  function onClick(e) {
    if (!S.enabled || e.button !== 0) return;
    const a = e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    let href = a.href;
    // Gmail and Google wrap links as google.com/url?q=REAL: check the real address
    try {
      const u = new URL(href);
      if (/(^|\.)google\.[a-z.]+$/.test(u.hostname) && u.pathname === "/url" && u.searchParams.get("q")) href = u.searchParams.get("q");
    } catch {}
    if (!/^https?:/i.test(href) || allowOnce.has(href)) return;
    if (href.split("#")[0] === location.href.split("#")[0]) return;

    const linkText = (a.innerText || a.textContent || "").trim().slice(0, 200);
    const quick = R.analyzeUrl(href, linkText);
    if (quick.score < R.THRESHOLDS.suspicious && a.dataset.holdupRisky !== "1") return; // nothing suspicious: let it through

    const inScamEmail = a.dataset.holdupRisky === "1"; // marked by the Gmail guard
    if (!inScamEmail && quick.score < R.THRESHOLDS.danger) return; // only "maybe": let it open, the page check on arrival takes over

    // The rules alone already say this is dangerous: stop it instantly, then let the AI fill in the explanation.
    e.preventDefault();
    e.stopImmediatePropagation();
    const newTab = a.target === "_blank" || e.ctrlKey || e.metaKey;
    const isDownload = a.hasAttribute("download") || R.analyzeFileName(href.split("/").pop()).score > 0;
    const ruleSignals = quick.signals.map((s) => ({ id: s.id, text: s[S.lang] || s.en }));
    if (inScamEmail) ruleSignals.unshift({ id: "in_scam_email", text: "This link is inside an email HoldUp flagged as a scam." });
    const ruleRes = { verdict: "danger", host: quick.host, signals: ruleSignals };
    const opts = {
      kind: isDownload ? "file" : "link",
      host: quick.host,
      onSafe: closeOverlay,
      onContinue: () => { closeOverlay(); allowOnce.add(href); go(href, newTab, a); },
    };
    send({ type: "blocked", host: quick.host, kind: isDownload ? "download" : "link" });
    showWarning(ruleRes, opts);
    send({ type: "analyze", url: href, linkText, preview: !isDownload }).then((res) => {
      if (!res || !overlayOpen) return;
      if (res.verdict === "safe") return; // keep the rules' warning: the server never clears a rules-only danger without a reason
      showWarning(res, opts); // same warning, now with the AI's plain-language explanation
    });
  }

  function go(href, newTab, a) {
    if (a && (a.hasAttribute("download") || R.analyzeFileName(href.split("/").pop()).score > 0)) {
      // Person chose to download anyway: tell the download guard so it doesn't warn twice.
      send({ type: "allowDownload", url: href, name: href.split("/").pop().split("?")[0] });
      return;
    }
    if (newTab) window.open(href, "_blank", "noopener");
    else location.href = href;
  }

  // ---------- 2. Pages: check when they load ----------
  function pageFeatures() {
    const inputs = [...document.querySelectorAll("input")];
    const cardRe = /(cc-number|cc-csc|card.?num|cardnumber|cvv|cvc|numri i kartës|kartës)/i;
    return {
      host: location.hostname,
      title: document.title,
      text: (document.body?.innerText || "").replace(/\s+/g, " ").slice(0, 6000),
      hasPassword: inputs.some((i) => i.type === "password"),
      hasCardField: inputs.some((i) =>
        cardRe.test([i.name, i.id, i.placeholder, i.autocomplete, i.getAttribute("aria-label"), i.dataset.field].join(" "))),
    };
  }

  let scanned = false;
  async function scanPage() {
    if (!S.enabled || overlayOpen || scanned) return;
    const pageKey = "holdup-page-ok-" + location.origin + location.pathname;
    if (ssGet(pageKey)) return;
    if (R.isTrusted(location.hostname)) return; // well-known sites (Google, YouTube…): search results talk about scams all the time
    const f = pageFeatures();
    const u = R.analyzeUrl(location.href);
    const p = R.analyzePage(f);
    const score = Math.min(100, u.score + p.score);
    // Pages on free website builders always get a quiet background check: in our test on live phishing,
    // that's where most scam pages were hiding just under the threshold.
    const freeHosted = u.signals.some((x) => x.id === "free_hosting");
    if (score < R.THRESHOLDS.suspicious && !freeHosted) return;
    scanned = true;

    // Checked quietly in the background: you only see something if there's a problem.
    const shot = await send({ type: "capture" });
    const res = await send({ type: "analyze", url: location.href, page: { ...f, screenshot: shot || undefined } });
    if (!res || res.verdict === "safe") { ssSet(pageKey, "1"); return; } // only THIS page, not the whole site
    if (overlayOpen) return;
    send({ type: "blocked", host: location.hostname, kind: res.ai?.scamType && res.ai.scamType !== "none" ? res.ai.scamType : "page" });
    showWarning(res, {
      kind: "page",
      host: location.hostname,
      onSafe: () => {
        if (history.length > 1) history.back();
        else send({ type: "goSafe" });
      },
      onContinue: () => { ssSet(pageKey, "1"); ssSet("holdup-pw-ok-" + location.hostname, "1"); closeOverlay(); },
    });
  }

  // ---------- 2b. Password guard ----------
  // The moment someone starts typing a password on a site we haven't checked, pause and check it first.
  const okKey = () => "holdup-pw-ok-" + location.hostname;
  let guarding = false;
  document.addEventListener("keydown", async (e) => {
    const el = e.target;
    if (!S.enabled || guarding || overlayOpen || !(el instanceof HTMLInputElement) || el.type !== "password") return;
    if (ssGet(okKey()) || R.isTrusted(location.hostname)) return;
    if (["Tab", "Shift", "Control", "Alt", "Meta", "Escape"].includes(e.key)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    guarding = true;
    el.blur();
    const shot = await send({ type: "capture" });
    showChecking(true, true);
    const res = await send({ type: "analyze", url: location.href, page: { ...pageFeatures(), screenshot: shot || undefined } });
    guarding = false;
    if (!res || res.verdict === "safe") {
      ssSet(okKey(), "1");
      closeOverlay();
      el.focus();
      return;
    }
    send({ type: "blocked", host: location.hostname, kind: "password" });
    showWarning(res, {
      kind: "password",
      host: location.hostname,
      onSafe: () => { if (history.length > 1) history.back(); else send({ type: "goSafe" }); },
      onContinue: () => { ssSet(okKey(), "1"); closeOverlay(); el.focus(); },
    });
  }, true);

  // ---------- 3. The warning screen ----------
  let host, root;
  function mount() {
    if (host) return;
    host = document.createElement("div");
    host.style.cssText = "position:fixed;inset:0;z-index:2147483647;";
    root = host.attachShadow({ mode: "closed" });
    root.innerHTML = `<style>${CSS}</style><div class="bg"></div><div class="box" role="alertdialog" aria-modal="true"></div>`;
    document.documentElement.appendChild(host);
    overlayOpen = true;
    document.addEventListener("keydown", trapKeys, true);
  }
  function closeOverlay() {
    try { speechSynthesis.cancel(); } catch {}
    if (host) host.remove();
    host = root = null;
    overlayOpen = false;
    document.removeEventListener("keydown", trapKeys, true);
  }
  let escAction = null;
  function trapKeys(e) {
    if (e.key === "Escape" && escAction) { e.preventDefault(); escAction(); }
  }

  function showChecking(isPage, isPassword) {
    mount();
    escAction = isPage ? null : closeOverlay;
    root.querySelector(".bg").className = "bg checking";
    root.querySelector(".box").innerHTML = `
      <div class="spinner"></div>
      <h1 class="small">${esc(isPassword ? T().pwChecking : T().checking)}</h1>
      <p>${esc(isPassword ? T().pwCheckingSub : T().checkingSub)}</p>`;
  }

  function showWarning(res, { kind, host: siteHost, onSafe, onContinue }) {
    mount();
    const t = T();
    const danger = res.verdict === "danger";
    // If the AI said "safe" but the rules still raised the alarm, don't show the AI's reassuring text next to a warning.
    const ai = res.ai && res.ai.verdict !== "safe" ? res.ai : null;
    const title = danger ? t.dangerTitle : t.cautionTitle;
    const sub = (ai && ai.explanation) ||
      (kind === "file" ? t.dangerFile :
      danger ? (kind === "link" ? t.dangerLink : t.dangerPage) : (kind === "link" ? t.cautionLink : t.cautionPage));
    const pwNote = kind === "password" ? `<p class="todo">🔒 ${esc(t.pwBlocked)}</p>` : "";
    const todo = ai && ai.whatToDo;

    // Reasons: AI red flags (with evidence) first, then rule hits not already covered.
    // If the AI answered, show its reasons (they quote evidence); otherwise the rule hits.
    const reasons = ai?.redFlags?.length
      ? ai.redFlags.slice(0, 3).map((f) => f.flag)
      : (res.signals || []).slice(0, 4).map((s) => s.text);

    const fam = S.familyPhone ? `<button class="fam">📱 ${esc(t.askFamily.replace("{name}", S.familyName || "family"))}</button>` : "";
    const age = res.domainAgeDays;
    const meta = [
      t.checkedBy.replace("{n}", "20+").replace("{ai}", res.aiUsed ? t.plusAi : ""),
      age === -1 ? "website does not exist" : age != null ? `website age: ${age} days` : "",
      res.ai?.looksLike ? `looks like: ${res.ai.looksLike}` : "",
      siteHost || "",
    ].filter(Boolean).join(" · ");

    root.querySelector(".bg").className = "bg " + (danger ? "danger" : "caution");
    root.querySelector(".box").innerHTML = `
      <div class="icon">${danger ? "✋" : "⚠️"}</div>
      <h1>${esc(title)}</h1>
      <p class="sub">${esc(sub)}</p>
      ${pwNote}
      ${todo ? `<p class="todo">👉 ${esc(todo)}</p>` : ""}
      ${reasons.length ? `<div class="why"><b>${esc(t.why)}</b><ul>${reasons.map((r) => `<li>${esc(r)}</li>`).join("")}</ul></div>` : ""}
      <button class="safe">${esc(kind === "link" || kind === "file" ? t.stayHere.toUpperCase() : t.goBack)}</button>
      <div class="tools">
        <button class="tool speak">🔊 ${esc(t.readAloud)}</button>
        ${kind === "page" || kind === "password" ? `<button class="tool xray">🔍 ${esc(t.showTricks)}</button>` : ""}
      </div>
      ${fam}
      <button class="cont">${esc(t.continueAnyway)}</button>
      <div class="meta">HoldUp · ${esc(meta)}</div>`;

    const safeBtn = root.querySelector(".safe");
    safeBtn.onclick = onSafe;
    escAction = onSafe;
    setTimeout(() => safeBtn.focus(), 30);
    const spoken = [title, sub, todo, reasons.length ? t.why + " " + reasons.join(". ") : ""].filter(Boolean).join(". ");
    root.querySelector(".speak").onclick = () => speak(spoken);
    const xBtn = root.querySelector(".xray");
    if (xBtn) xBtn.onclick = () => { speechSynthesis.cancel(); closeOverlay(); xray(res, () => { clearXray(); onSafe(); }, () => { clearXray(); showWarning(res, { kind, host: siteHost, onSafe, onContinue }); }); };
    const famBtn = root.querySelector(".fam");
    if (famBtn) famBtn.onclick = () => send({ type: "family", host: siteHost, url: res.url });
    let armed = false;
    const cont = root.querySelector(".cont");
    cont.onclick = () => {
      if (!armed) { armed = true; cont.textContent = t.reallySure; cont.classList.add("armed"); return; }
      onContinue();
    };
  }

  // ---------- Read it to me ----------
  function speak(text) {
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text.replace(/[✋⚠️👉🔒]/g, ""));
      u.rate = 0.92;
      u.lang = S.lang === "sq" ? "sq-AL" : "en-US";
      speechSynthesis.speak(u);
    } catch {}
  }

  // ---------- Scam X-ray: highlight the tricks on the real page ----------
  let xrayParts = [];
  function clearXray() {
    for (const p of xrayParts) p();
    xrayParts = [];
  }
  function findElementWithText(needle) {
    const n = needle.toLowerCase().replace(/\s+/g, " ").trim().slice(0, 80);
    if (n.length < 4) return null;
    let best = null, bestLen = Infinity;
    for (const el of document.body.querySelectorAll("*")) {
      if (/^(SCRIPT|STYLE|NOSCRIPT|HTML|BODY)$/.test(el.tagName)) continue;
      const txt = (el.innerText || "").toLowerCase().replace(/\s+/g, " ");
      if (txt.length < bestLen && txt.includes(n)) { best = el; bestLen = txt.length; } // smallest element holding the words
    }
    return best;
  }
  function xray(res, onSafe, onBack) {
    const t = T();
    const flags = (res.ai?.redFlags || []).slice(0, 4);
    const items = flags.length ? flags : (res.signals || []).slice(0, 4).map((s) => ({ flag: s.text, evidence: "", kind: "other" }));
    const cardRe = /(cc-number|cc-csc|card.?num|cardnumber|cvv|cvc|numri i kartës|kartës)/i;
    const addMark = (el, n) => {
      if (!el) return false;
      const old = el.getAttribute("style") || "";
      el.style.outline = "4px solid #ff2d2d";
      el.style.outlineOffset = "3px";
      el.style.borderRadius = el.style.borderRadius || "4px";
      el.style.boxShadow = "0 0 0 9999px rgba(0,0,0,0)";
      const r = el.getBoundingClientRect();
      const b = document.createElement("div");
      b.textContent = n;
      b.style.cssText = `position:absolute;z-index:2147483646;left:${r.left + scrollX - 16}px;top:${r.top + scrollY - 16}px;width:32px;height:32px;border-radius:50%;background:#ff2d2d;color:#fff;font:900 18px/32px system-ui,sans-serif;text-align:center;box-shadow:0 3px 10px rgba(0,0,0,.35);pointer-events:none`;
      document.body.appendChild(b);
      xrayParts.push(() => { el.setAttribute("style", old); b.remove(); });
      return true;
    };
    let first = null;
    items.forEach((f, i) => {
      const n = String(i + 1);
      let el = null;
      if (f.kind === "asks_password") el = document.querySelector('input[type="password"]');
      else if (f.kind === "asks_card")
        el = [...document.querySelectorAll("input")].find((x) => cardRe.test([x.name, x.id, x.placeholder, x.autocomplete, x.getAttribute("aria-label")].join(" ")));
      if (!el && f.evidence) el = findElementWithText(f.evidence);
      if (addMark(el, n) && !first) first = el;
      f._where = el ? "" : (f.kind === "address" ? t.lookAddress : "");
    });
    if (first) first.scrollIntoView({ behavior: "smooth", block: "center" });

    // A see-through shield stops typing or clicking on the page while you look; a panel explains each number.
    const shield = document.createElement("div");
    shield.style.cssText = "position:fixed;inset:0;z-index:2147483645;background:rgba(0,0,0,.08);cursor:not-allowed";
    document.documentElement.appendChild(shield);
    const panelHost = document.createElement("div");
    panelHost.style.cssText = "position:fixed;right:18px;bottom:18px;z-index:2147483647;max-width:420px";
    const pr = panelHost.attachShadow({ mode: "closed" });
    pr.innerHTML = `<style>
      .p{background:#111;color:#fff;border:3px solid #ff2d2d;border-radius:16px;padding:16px 18px;font-family:system-ui,"Segoe UI",Arial,sans-serif;box-shadow:0 10px 40px rgba(0,0,0,.45)}
      h3{margin:0 0 8px;font-size:20px} ol{margin:0;padding-left:0;list-style:none} li{display:flex;gap:10px;margin:8px 0;font-size:16px;line-height:1.35}
      .n{flex:0 0 26px;height:26px;border-radius:50%;background:#ff2d2d;font-weight:900;text-align:center;line-height:26px}
      .w{display:block;color:#ffb3b3;font-size:13px}
      .row{display:flex;gap:8px;margin-top:12px} button{font:inherit;font-weight:800;border:0;border-radius:10px;padding:10px 14px;cursor:pointer}
      .safe{background:#fff;color:#111;flex:1}.back{background:#333;color:#fff}
    </style>
    <div class="p" role="dialog" aria-label="${esc(t.tricksTitle)}">
      <h3>🔍 ${esc(t.tricksTitle)}</h3>
      <ol>${items.map((f, i) => `<li><span class="n">${i + 1}</span><span>${esc(f.flag)}${f._where ? `<span class="w">${esc(f._where)}</span>` : ""}</span></li>`).join("")}</ol>
      <div class="row"><button class="safe">${esc(t.goBack)}</button><button class="back say" title="${esc(t.readAloud)}">🔊</button><button class="back goback">${esc(t.backToWarning)}</button></div>
    </div>`;
    document.documentElement.appendChild(panelHost);
    xrayParts.push(() => { shield.remove(); panelHost.remove(); });
    pr.querySelector(".safe").onclick = onSafe;
    pr.querySelector(".goback").onclick = onBack;
    const toSay = t.tricksTitle + ". " + items.map((f, i) => `${i + 1}. ${f.flag}`).join(". ");
    pr.querySelector(".say").onclick = () => speak(toSay); // voice only when asked
    xrayParts.push(() => { try { speechSynthesis.cancel(); } catch {} });
  }

  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  const CSS = `
    :host, * { box-sizing: border-box; }
    .bg { position: fixed; inset: 0; }
    .bg.checking { background: rgba(10,12,18,.88); }
    .bg.danger { background: #b80f0f; }
    .bg.caution { background: #b36b00; }
    .bg.safe { background: #137a43; }
    .box { position: fixed; inset: 0; overflow: auto; display: flex; flex-direction: column; align-items: center;
      justify-content: safe center; text-align: center; padding: 28px 24px; color: #fff;
      font-family: system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif; }
    .icon { font-size: 80px; line-height: 1.1; margin: 0 0 6px; flex-shrink: 0; }
    h1 { font-size: clamp(36px, 6vw, 72px); font-weight: 900; margin: 0 0 18px; letter-spacing: -1px; line-height: 1.02; max-width: 1100px; }
    h1.small { font-size: 38px; }
    .sub { font-size: clamp(22px, 2.6vw, 30px); max-width: 860px; margin: 0 0 14px; line-height: 1.35; font-weight: 600; }
    .todo { font-size: 22px; font-weight: 800; background: rgba(0,0,0,.22); padding: 12px 18px; border-radius: 12px; max-width: 860px; margin: 0 0 18px; }
    p { font-size: 20px; }
    .why { background: rgba(0,0,0,.25); border-radius: 16px; padding: 16px 24px; max-width: 860px; text-align: left; font-size: 19px; margin-bottom: 26px; }
    .why ul { margin: 8px 0 0; padding-left: 22px; } .why li { margin: 6px 0; }
    button { font-family: inherit; cursor: pointer; border: 0; }
    .safe { background: #fff; color: #111; font-size: 28px; font-weight: 900; padding: 22px 44px; border-radius: 18px;
      box-shadow: 0 8px 0 rgba(0,0,0,.25); min-width: min(560px, 90vw); }
    .safe:focus { outline: 5px solid #ffe14d; outline-offset: 4px; }
    .tools { display: flex; gap: 10px; margin-top: 14px; flex-wrap: wrap; justify-content: center; }
    .tool { background: rgba(0,0,0,.28); color: #fff; font-size: 18px; font-weight: 800; padding: 12px 20px; border-radius: 14px; }
    .tool:hover { background: rgba(0,0,0,.4); }
    .fam { margin-top: 16px; background: #1fa855; color: #fff; font-size: 22px; font-weight: 800; padding: 16px 30px; border-radius: 14px; }
    .cont { margin-top: 26px; background: none; color: rgba(255,255,255,.75); font-size: 15px; text-decoration: underline; max-width: 640px; }
    .cont.armed { color: #fff; font-size: 17px; font-weight: 700; background: rgba(0,0,0,.3); padding: 10px 14px; border-radius: 10px; text-decoration: none; }
    .meta { margin-top: 26px; font-size: 13px; opacity: .75; }
    .spinner { width: 70px; height: 70px; border: 8px solid rgba(255,255,255,.25); border-top-color: #fff; border-radius: 50%;
      animation: spin 0.9s linear infinite; margin-bottom: 24px; }
    @keyframes spin { to { transform: rotate(360deg); } }`;

  // ---------- 4. Right-click "Is this safe?" ----------
  let lastRightClicked = null;
  document.addEventListener("contextmenu", (e) => { lastRightClicked = e.target.closest && e.target.closest("a[href]"); }, true);
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type !== "manualCheck") return;
    const isLink = !!msg.linkUrl;
    const url = msg.linkUrl || location.href;
    const linkText = isLink && lastRightClicked ? (lastRightClicked.innerText || "").trim().slice(0, 200) : "";
    showChecking(false);
    const req = isLink
      ? send({ type: "analyze", url, linkText, preview: true })
      : send({ type: "analyze", url, page: pageFeatures() });
    req.then((res) => {
      if (!res || res.verdict === "safe") return showSafe(res?.host || new URL(url).hostname);
      showWarning(res, {
        kind: isLink ? "link" : "page",
        host: res.host,
        onSafe: isLink ? closeOverlay : () => { if (history.length > 1) history.back(); else send({ type: "goSafe" }); },
        onContinue: isLink ? () => { closeOverlay(); allowOnce.add(url); location.href = url; } : closeOverlay,
      });
    });
  });

  function showSafe(siteHost) {
    mount();
    const t = T();
    escAction = closeOverlay;
    root.querySelector(".bg").className = "bg safe";
    root.querySelector(".box").innerHTML = `
      <div class="icon">✅</div>
      <h1>${esc(t.safeTitle)}</h1>
      <p class="sub">${esc(t.safeSub)}</p>
      <button class="safe">${esc(t.gotIt)}</button>
      <div class="meta">HoldUp · ${esc(siteHost || "")}</div>`;
    const b = root.querySelector(".safe");
    b.onclick = closeOverlay;
    setTimeout(() => b.focus(), 30);
  }

  // ---------- start ----------
  send({ type: "settings" }).then((s) => {
    if (s) S = s;
    scanPage();
    setTimeout(scanPage, 2500); // catch pages that build themselves after loading
  });
  chrome.storage.onChanged.addListener((ch) => {
    for (const k in ch) S[k] = ch[k].newValue;
  });
})();
