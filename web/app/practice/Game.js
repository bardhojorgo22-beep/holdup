"use client";
import { useState } from "react";
import { ROUNDS } from "./rounds";

const CHANNEL = {
  sms: { icon: "💬", label: "Text message" },
  whatsapp: { icon: "🟢", label: "WhatsApp" },
  email: { icon: "✉️", label: "Email" },
  popup: { icon: "🖥️", label: "Pop-up on a website" },
};

// Show the clue highlighted once the person has answered
function Highlight({ text, clue, show }) {
  if (!show || !clue || !text.includes(clue)) return <>{text}</>;
  const i = text.indexOf(clue);
  return (
    <>
      {text.slice(0, i)}
      <mark className="clue">{clue}</mark>
      {text.slice(i + clue.length)}
    </>
  );
}

export default function Game() {
  const [i, setI] = useState(0);
  const [answer, setAnswer] = useState(null); // "scam" | "safe"
  const [score, setScore] = useState(0);
  const [extra, setExtra] = useState(null); // AI-made round
  const [loading, setLoading] = useState(false);
  const [aiCount, setAiCount] = useState(0);
  const [err, setErr] = useState("");

  const handMade = i < ROUNDS.length;
  const round = handMade ? ROUNDS[i] : extra;
  const done = !handMade && !extra && !loading;
  const answered = answer !== null;
  const correct = answered && (answer === "scam") === round.scam;

  function pick(a) {
    if (answered) return;
    setAnswer(a);
    if ((a === "scam") === round.scam) setScore((s) => s + 1);
  }

  async function aiRound() {
    setLoading(true); setErr(""); setAnswer(null); setExtra(null);
    try {
      const r = await fetch("/api/practice", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setExtra(d);
      setAiCount((c) => c + 1);
    } catch (e) {
      setErr(e.message || "Try again");
    } finally {
      setLoading(false);
    }
  }

  function next() {
    setAnswer(null);
    if (i < ROUNDS.length) setI(i + 1);
    if (i + 1 >= ROUNDS.length || !handMade) setExtra(null);
  }

  if (done) {
    const pct = Math.round((score / Math.max(1, Math.min(i, ROUNDS.length) + aiCount)) * 100);
    return (
      <div className="game end">
        <div style={{ fontSize: 64 }}>{pct >= 80 ? "🏆" : pct >= 50 ? "👍" : "💪"}</div>
        <h2>{score} out of {Math.min(i, ROUNDS.length) + aiCount} right</h2>
        <p>{pct >= 80 ? "You're a scam spotter. Scammers will have a hard time with you." : "Good practice! The tricks repeat, so a few more rounds make them easy to spot."}</p>
        <div className="tips">
          <b>The 4 tricks behind almost every scam:</b>
          <ol>
            <li><b>Rush:</b> "within 24 hours", "act now", "don&apos;t call".</li>
            <li><b>Fake sender:</b> a company name with a strange address or number.</li>
            <li><b>A link to "fix" something:</b> go to the real app or website yourself instead.</li>
            <li><b>Asking for money, codes or passwords:</b> real companies never do.</li>
          </ol>
        </div>
        <div className="btns" style={{ justifyContent: "center" }}>
          <button className="btn primary" onClick={aiRound}>🤖 Keep going: AI makes new ones</button>
          <a className="btn" href="/check">📱 Check a real message</a>
        </div>
      </div>
    );
  }

  return (
    <div className="game">
      <div className="progress">
        <span>{handMade ? `Round ${i + 1} of ${ROUNDS.length}` : `AI round ${aiCount}`}</span>
        <span>Score: {score}</span>
      </div>
      {handMade && <div className="bar"><div style={{ width: `${(i / ROUNDS.length) * 100}%` }} /></div>}

      {loading && <div className="msgcard loadingcard"><div className="spin" /> The AI is writing a new message for you…</div>}
      {err && <p style={{ color: "var(--red)" }}>{err} <button className="btn" onClick={aiRound}>Try again</button></p>}

      {round && (
        <>
          {round.context && <p className="context">📍 {round.context}</p>}
          <div className={`msgcard ch-${round.channel}`}>
            <div className="msghead">
              <span>{CHANNEL[round.channel]?.icon} {CHANNEL[round.channel]?.label}</span>
              {round.ai && <span className="aitag">made by AI</span>}
            </div>
            <div className="msgfrom"><Highlight text={round.from} clue={round.clue} show={answered} /></div>
            <div className="msgtext"><Highlight text={round.text} clue={round.clue} show={answered} /></div>
          </div>

          {!answered ? (
            <>
              <p className="q">Is this a scam?</p>
              <div className="choices">
                <button className="choice scam" onClick={() => pick("scam")}>🚨 SCAM</button>
                <button className="choice safe" onClick={() => pick("safe")}>✅ SAFE</button>
              </div>
            </>
          ) : (
            <div className={`feedback ${correct ? "right" : "wrong"}`}>
              <h3>{correct ? "✔ Correct!" : "✘ Not quite."} This one is {round.scam ? "a SCAM" : "SAFE"}.</h3>
              <p>{round.why}</p>
              {round.clue && <p className="cluehint">The giveaway is highlighted above.</p>}
              <button className="btn primary" onClick={handMade ? next : aiRound}>
                {handMade ? (i + 1 < ROUNDS.length ? "Next →" : "See my score →") : "Another one →"}
              </button>
              {!handMade && <button className="btn" style={{ marginLeft: 10 }} onClick={() => { setExtra(null); setAnswer(null); }}>Finish</button>}
            </div>
          )}
        </>
      )}
    </div>
  );
}
