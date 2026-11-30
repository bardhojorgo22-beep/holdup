"use client";
import { useState } from "react";

const T = {
  en: { placeholder: "Paste a link you're not sure about…", check: "Check it", checking: "Checking…",
    safe: "LOOKS OK", caution: "BE CAREFUL", danger: "STOP. DON'T OPEN THIS.",
    why: "Why:", rules: "Safety rules that fired", ai: "AI double-check", age: "Website age",
    days: "days", unknown: "unknown", notreg: "doesn't exist", noai: "AI was skipped (well-known site, nothing suspicious)", aifail: "AI busy right now, safety rules only" },
  sq: { placeholder: "Ngjit një lidhje për të cilën nuk je i sigurt…", check: "Kontrolloje", checking: "Duke kontrolluar…",
    safe: "DUKET MIRË", caution: "KI KUJDES", danger: "NDALO. MOS E HAP.",
    why: "Pse:", rules: "Rregullat e sigurisë që u aktivizuan", ai: "Kontrolli me AI", age: "Mosha e faqes",
    days: "ditë", unknown: "e panjohur", notreg: "nuk ekziston", noai: "AI u anashkalua (faqe e njohur, asgjë e dyshimtë)", aifail: "AI është e zënë tani, vetëm rregullat e sigurisë" },
};

export default function Checker() {
  const [url, setUrl] = useState("");
  const [lang, setLang] = useState("en");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);
  const [err, setErr] = useState("");
  const t = T[lang];

  async function check(e) {
    e.preventDefault();
    if (!url.trim()) return;
    setBusy(true); setErr(""); setRes(null);
    try {
      const r = await fetch("/api/analyze", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url, lang, fetch: true }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Error");
      setRes(data);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  const age = res?.domainAgeDays;
  return (
    <div>
      <form className="checker" onSubmit={check}>
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder={t.placeholder} aria-label="Link to check" />
        <select value={lang} onChange={(e) => setLang(e.target.value)} aria-label="Language">
          <option value="en">English</option>
          <option value="sq">Shqip</option>
        </select>
        <button className="btn primary" disabled={busy}>{busy ? t.checking : t.check}</button>
      </form>
      {err && <p style={{ color: "var(--red)" }}>{err}</p>}
      {res && (
        <div className={`result ${res.verdict}`}>
          <h3>{res.ai?.headline && res.verdict !== "safe" ? res.ai.headline : t[res.verdict]}</h3>
          {res.ai && <p style={{ fontSize: 20, margin: "0 0 6px" }}>{res.ai.explanation}</p>}
          {res.ai && res.verdict !== "safe" && <p style={{ fontWeight: 800, margin: 0 }}>👉 {res.ai.whatToDo}</p>}
          {res.ai?.redFlags?.length > 0 && (
            <>
              <p style={{ marginBottom: 4 }}><b>{t.why}</b></p>
              <ul>
                {res.ai.redFlags.map((f, i) => (
                  <li key={i}>{f.flag} <div className="ev">“{f.evidence}”</div></li>
                ))}
              </ul>
            </>
          )}
          {res.signals.length > 0 && (
            <>
              <p style={{ marginBottom: 4 }}><b>{t.rules}:</b></p>
              <ul>{res.signals.map((s) => <li key={s.id}>{s.text}</li>)}</ul>
            </>
          )}
          <div className="meta">
            {t.age}: {age == null ? t.unknown : age === -1 ? t.notreg : `${age} ${t.days}`} · {t.ai}: {res.aiUsed ? `${res.ai.verdict} (${res.ai.confidence}%)` : res.aiError ? t.aifail : t.noai}
            {res.disagreement && " · rules and AI disagreed, so we chose the safer warning"} · {res.ms} ms
          </div>
        </div>
      )}
    </div>
  );
}
