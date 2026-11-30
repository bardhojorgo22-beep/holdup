"use client";
import { useEffect, useRef, useState } from "react";

const EXAMPLES = [
  { src: "/examples/bank-sms.png", label: "Bank text" },
  { src: "/examples/hi-mum.png", label: "\"Hi Mum\" text" },
  { src: "/examples/dentist.png", label: "Dentist reminder" },
];

// Shrink the picture in the browser before sending (faster, cheaper, more private).
async function toSmallJpeg(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const max = 1600;
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

const TITLES = { danger: "STOP. THIS IS A SCAM.", caution: "BE CAREFUL.", safe: "THIS LOOKS OK." };

export default function MessageChecker() {
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);
  const [err, setErr] = useState("");
  const fileRef = useRef(null);
  const resultRef = useRef(null);

  const [text, setText] = useState("");
  const [installHint, setInstallHint] = useState(false);

  async function check(blob, pastedText) {
    setErr(""); setRes(null); setBusy(true);
    try {
      let payload;
      if (pastedText) {
        setPreview(null);
        payload = { text: pastedText };
      } else {
        const image = await toSmallJpeg(blob);
        setPreview(image);
        payload = { image };
      }
      const r = await fetch("/api/analyze-image", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Something went wrong");
      setRes(data);
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function tryExample(src) {
    const blob = await fetch(src).then((r) => r.blob());
    check(blob);
  }

  // Something shared from another app on the phone (see public/sw.js)
  useEffect(() => {
    const shared = new URLSearchParams(location.search).get("shared");
    setInstallHint(/Android/i.test(navigator.userAgent) && !window.matchMedia("(display-mode: standalone)").matches);
    if (!shared || !("caches" in window)) return;
    (async () => {
      const cache = await caches.open("holdup-share");
      const key = shared === "image" ? "/shared-image" : "/shared-text";
      const r = await cache.match(key);
      if (!r) return;
      await cache.delete(key);
      history.replaceState(null, "", "/check");
      if (shared === "image") check(await r.blob());
      else { const t = await r.text(); setText(t); check(null, t); }
    })();
  }, []);

  // Paste a screenshot with Ctrl+V on a computer
  useEffect(() => {
    function onPaste(e) {
      const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith("image/"));
      if (item) check(item.getAsFile());
    }
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []);

  return (
    <div>
      <div
        className="drop"
        onClick={() => fileRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer.files?.[0];
          if (f) check(f);
        }}
      >
        <div style={{ fontSize: 54 }}>📷</div>
        <div style={{ fontSize: 26, fontWeight: 900 }}>{busy ? "Checking…" : "Choose a screenshot"}</div>
        <div style={{ color: "var(--muted)", fontSize: 16 }}>or drag it here · or press Ctrl+V</div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => e.target.files?.[0] && check(e.target.files[0])}
        />
      </div>

      <div className="orText">or paste the message text</div>
      <form
        className="checker"
        onSubmit={(e) => { e.preventDefault(); if (text.trim()) check(null, text.trim()); }}
      >
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste the text, WhatsApp or email here…"
          rows={3}
          aria-label="Message text"
        />
        <button className="btn primary" disabled={busy || !text.trim()}>Check it</button>
      </form>

      {installHint && (
        <div className="hint">
          📲 <b>Tip:</b> tap the browser menu (⋮) → <b>Add to Home screen</b>. Then you can share any screenshot or
          message straight to HoldUp from WhatsApp, Messages or your Gallery.
        </div>
      )}

      <p style={{ color: "var(--muted)", fontSize: 15, margin: "18px 0 8px" }}>No screenshot handy? Try an example:</p>
      <div className="examples">
        {EXAMPLES.map((x) => (
          <button key={x.src} className="example" onClick={() => tryExample(x.src)} disabled={busy}>
            <img src={x.src} alt="" />
            <span>{x.label}</span>
          </button>
        ))}
      </div>

      {err && <p style={{ color: "var(--red)", fontSize: 18 }}>{err}</p>}

      {busy && (
        <div className="result checking">
          <div className="spin" /> <b style={{ fontSize: 22 }}>Reading the message and checking every link…</b>
        </div>
      )}

      {res && (
        <div ref={resultRef} className={`result big ${res.verdict}`}>
          <div className="verdictRow">
            {preview && <img className="thumb" src={preview} alt="Your screenshot" />}
            <div>
              <h3>{res.verdict === "safe" ? TITLES.safe : res.ai.headline || TITLES[res.verdict]}</h3>
              <p className="explain">{res.ai.explanation}</p>
              {res.verdict !== "safe" && <p className="todo">👉 {res.ai.whatToDo}</p>}
            </div>
          </div>

          {res.ai.redFlags?.length > 0 && (
            <>
              <h4>Why:</h4>
              <ul className="flags">
                {res.ai.redFlags.map((f, i) => (
                  <li key={i}>
                    {f.flag}
                    <div className="ev">It says: “{f.evidence}”</div>
                  </li>
                ))}
              </ul>
            </>
          )}

          {res.links.length > 0 && (
            <>
              <h4>Links in this message:</h4>
              {res.links.map((l) => (
                <div key={l.url} className={`link ${l.verdict}`}>
                  <div className="linkHost">{l.verdict === "safe" ? "✅" : l.verdict === "caution" ? "⚠️" : "⛔"} {l.host}</div>
                  <div className="linkMeta">
                    {l.domainAgeDays === -1
                      ? "This website doesn't exist. The link is fake."
                      : l.domainAgeDays != null
                      ? `Website age: ${l.domainAgeDays < 365 ? l.domainAgeDays + " days" : Math.floor(l.domainAgeDays / 365) + " years"}`
                      : ""}
                  </div>
                  {l.reasons.filter((r) => !/doesn't officially exist/.test(r)).length > 0 && (
                    <ul>{l.reasons.filter((r) => !/doesn't officially exist/.test(r)).slice(0, 3).map((r, i) => <li key={i}>{r}</li>)}</ul>
                  )}
                </div>
              ))}
            </>
          )}

          <div className="meta">
            Checked by AI vision + {res.links.length ? "HoldUp safety rules on every link" : "HoldUp"} · AI confidence {res.ai.confidence}%
            {res.disagreement && " · the link check found more danger than the AI, so we chose the safer answer"} · {(res.ms / 1000).toFixed(1)}s
          </div>
        </div>
      )}

      <p style={{ color: "var(--muted)", fontSize: 14, marginTop: 30 }}>
        Your screenshot is only used for this check. It isn&apos;t saved. Tip: cover anything private (like your
        account number) before uploading.
      </p>
    </div>
  );
}
