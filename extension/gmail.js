// HoldUp Gmail guard: when you open an email, check it and put a big warning bar on top if it's a scam.
// Privacy: every email is checked by the safety rules HERE, on your computer. Only emails that already look
// suspicious are sent to the AI. Normal emails never leave your computer.
(() => {
  if (window.__holdupGmail) return;
  window.__holdupGmail = true;

  const R = globalThis.HoldUpRules;
  const send = (msg) => new Promise((res) => chrome.runtime.sendMessage(msg, res));
  let S = { enabled: true, familyName: "", familyPhone: "" };
  send({ type: "settings" }).then((s) => { if (s) S = s; scan(); });

  // Gmail wraps links as google.com/url?q=REAL
  function realUrl(href) {
    try {
      const u = new URL(href);
      if (/(^|\.)google\.[a-z.]+$/.test(u.hostname) && u.pathname === "/url") return u.searchParams.get("q") || u.searchParams.get("url") || href;
    } catch {}
    return href;
  }

  function readEmail(body) {
    const box = body.closest(".adn") || body.closest(".gs") || body.parentElement;
    const who = box?.querySelector("span.gD[email]") || document.querySelector("span.gD[email]");
    const links = [...body.querySelectorAll("a[href]")]
      .map((a) => ({ url: realUrl(a.href), text: (a.innerText || "").trim().slice(0, 120) }))
      .filter((l) => /^https?:/i.test(l.url) && !/^mailto:/i.test(l.url));
    return {
      from: { name: who?.getAttribute("name") || who?.innerText || "", email: who?.getAttribute("email") || "" },
      subject: document.querySelector("h2.hP")?.innerText || "",
      text: (body.innerText || "").replace(/\s+/g, " ").slice(0, 6000),
      links,
    };
  }

  // Local check (no network)
  function localCheck(email) {
    const sender = R.analyzeSender(email.from.name, email.from.email);
    const text = R.analyzePage({ host: sender.domain, title: email.subject, text: email.text, hasPassword: false });
    let worstLink = { score: 0, signals: [] };
    for (const l of email.links) {
      const c = R.analyzeUrl(l.url, l.text);
      if (c.score > worstLink.score) worstLink = c;
    }
    const signals = [...sender.signals, ...text.signals, ...worstLink.signals];
    return { score: Math.min(100, signals.reduce((s, x) => s + x.weight, 0)), signals };
  }

  async function check(body) {
    body.dataset.holdup = "checking";
    const email = readEmail(body);
    const local = localCheck(email);
    if (local.score < R.THRESHOLDS.suspicious) { body.dataset.holdup = "ok"; return; }

    const res = await send({ type: "analyzeEmail", email });
    const result = res || {
      verdict: local.score >= R.THRESHOLDS.danger ? "danger" : "caution",
      signals: local.signals.map((s) => ({ id: s.id, text: s.en })),
    };
    body.dataset.holdup = result.verdict;
    if (result.verdict === "safe") return;
    send({ type: "blocked", host: email.from.email, kind: "email" });
    banner(body, result, email);
    markLinks(body, result);
  }

  function banner(body, res, email) {
    const danger = res.verdict === "danger";
    const ai = res.ai && res.ai.verdict !== "safe" ? res.ai : null;
    const reasons = ai?.redFlags?.length ? ai.redFlags.slice(0, 3).map((f) => f.flag) : (res.signals || []).slice(0, 3).map((s) => s.text);
    const host = document.createElement("div");
    host.className = "holdup-email-banner";
    const root = host.attachShadow({ mode: "closed" });
    root.innerHTML = `
      <style>
        .b { font-family: system-ui, "Segoe UI", Arial, sans-serif; color: #fff; border-radius: 14px; padding: 18px 22px; margin: 0 0 16px;
             background: ${danger ? "#b80f0f" : "#b36b00"}; box-shadow: 0 6px 20px rgba(0,0,0,.18); }
        h2 { margin: 0 0 6px; font-size: 30px; font-weight: 900; letter-spacing: -.5px; line-height: 1.1; }
        p { margin: 0 0 8px; font-size: 18px; line-height: 1.4; }
        .todo { font-weight: 800; background: rgba(0,0,0,.22); padding: 8px 12px; border-radius: 10px; display: inline-block; }
        ul { margin: 8px 0 0; padding-left: 20px; font-size: 15px; } li { margin: 3px 0; }
        .row { display: flex; gap: 10px; margin-top: 12px; flex-wrap: wrap; }
        button { font: inherit; font-weight: 800; border: 0; border-radius: 10px; padding: 9px 14px; cursor: pointer; }
        .fam { background: #1fa855; color: #fff; } .hide { background: rgba(255,255,255,.18); color: #fff; }
        .meta { font-size: 12px; opacity: .75; margin-top: 10px; }
      </style>
      <div class="b" role="alert">
        <h2>${danger ? "✋ " : "⚠️ "}${esc(ai?.headline || (danger ? "STOP! THIS EMAIL IS A SCAM." : "BE CAREFUL WITH THIS EMAIL."))}</h2>
        <p>${esc(ai?.explanation || "Something about this email looks wrong. Don't click its links or reply with any personal details.")}</p>
        ${ai?.whatToDo ? `<p class="todo">👉 ${esc(ai.whatToDo)}</p>` : ""}
        ${reasons.length ? `<ul>${reasons.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>` : ""}
        <div class="row">
          ${S.familyPhone ? `<button class="fam">📱 Ask ${esc(S.familyName || "family")} first</button>` : ""}
          <button class="hide">Hide this warning</button>
        </div>
        <div class="meta">HoldUp · checked on your computer${res.aiUsed ? " + AI" : ""} · links in this email are blocked until you choose to open them</div>
      </div>`;
    root.querySelector(".hide").onclick = () => host.remove();
    const fam = root.querySelector(".fam");
    if (fam) fam.onclick = () => send({ type: "family", host: email.from.email });
    body.parentElement.insertBefore(host, body);
  }

  // Put a red outline on risky links; clicking them is handled by the main HoldUp link guard.
  function markLinks(body, res) {
    const risky = new Set(res.dangerousLinks || []);
    for (const a of body.querySelectorAll("a[href]")) {
      const url = realUrl(a.href);
      if (risky.has(url) || res.verdict === "danger") {
        a.style.outline = "3px solid #e11";
        a.style.borderRadius = "4px";
        a.title = "HoldUp: this link may be dangerous";
        a.dataset.holdupRisky = "1";
      }
    }
  }

  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  // Gmail is a single-page app: watch for opened emails
  let timer = null;
  function scan() {
    if (!S.enabled) return;
    for (const body of document.querySelectorAll("div.a3s:not([data-holdup])")) {
      if ((body.innerText || "").trim().length < 5) continue;
      check(body);
    }
  }
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(scan, 600); })
    .observe(document.body, { childList: true, subtree: true });
})();
