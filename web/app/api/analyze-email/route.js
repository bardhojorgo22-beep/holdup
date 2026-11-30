// POST /api/analyze-email  (used by the extension's Gmail guard)
// Body: { from: {name, email}, subject, text, links: [{url, text}] }
// The extension only sends an email here when its local safety rules already found something suspicious.
import Rules from "@/lib/heuristics.cjs";
import { domainAgeDays, ageSignal } from "@/lib/domainAge";
import { askEmail } from "@/lib/ai";

export const runtime = "nodejs";
export const maxDuration = 30;

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type",
};
export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

const HARD = ["fake_sender_", "sender_", "lookalike_", "brand_in_fake_domain_", "copycat_", "mismatched_link",
  "punycode", "at_trick", "domain_not_registered", "double_extension", "tech_support_scam"];

export async function POST(req) {
  let b;
  try {
    b = await req.json();
  } catch {
    return json({ error: "Bad request" }, 400);
  }
  const from = { name: String(b.from?.name || "").slice(0, 120), email: String(b.from?.email || "").slice(0, 200) };
  const subject = String(b.subject || "").slice(0, 300);
  const text = String(b.text || "").slice(0, 6000);
  const links = (Array.isArray(b.links) ? b.links : []).slice(0, 30).map((l) => ({ url: String(l.url || ""), text: String(l.text || "").slice(0, 120) }));

  // Recompute the rules here (never trust the client's verdict)
  const sender = Rules.analyzeSender(from.name, from.email);
  const textCheck = Rules.analyzePage({ host: sender.domain, title: subject, text, hasPassword: false });
  const linkChecks = links.map((l) => ({ ...l, ...Rules.analyzeUrl(l.url, l.text) })).filter((l) => l.host);
  linkChecks.sort((a, b) => b.score - a.score);
  const signals = [...sender.signals, ...textCheck.signals];
  const seenIds = new Set(signals.map((s) => s.id));
  for (const l of linkChecks.slice(0, 3)) for (const s of l.signals) if (!seenIds.has(s.id)) { signals.push(s); seenIds.add(s.id); }

  // Website age for the riskiest links (max 2)
  for (const l of linkChecks.filter((l) => !Rules.isTrusted(l.host)).slice(0, 2)) {
    const sig = ageSignal(await domainAgeDays(l.domain));
    if (sig && !seenIds.has(sig.id)) { signals.push({ ...sig, en: `Link to ${l.host}: ` + sig.en }); seenIds.add(sig.id); }
  }

  const ruleScore = Math.min(100, signals.reduce((s, x) => s + x.weight, 0));
  const ruleVerdict = ruleScore >= Rules.THRESHOLDS.danger ? "danger" : ruleScore >= Rules.THRESHOLDS.suspicious ? "caution" : "safe";
  const hardHit = signals.some((s) => HARD.some((h) => s.id.startsWith(h)) && s.weight >= 40);

  let ai = null;
  try {
    ai = await askEmail({ from, subject, text, links, signals });
  } catch (e) {
    console.error("Email AI error:", e.message);
  }

  let verdict = ai?.verdict || ruleVerdict;
  let disagreement = false;
  if (ai && (ruleScore >= Rules.THRESHOLDS.danger || hardHit) && ai.verdict === "safe") { verdict = "caution"; disagreement = true; }
  if (ai && ruleVerdict === "safe" && ai.verdict === "danger" && ai.confidence < 60) { verdict = "caution"; disagreement = true; }

  return json({
    verdict,
    ruleScore,
    disagreement,
    signals: signals.map((s) => ({ id: s.id, text: s.en })),
    dangerousLinks: linkChecks.filter((l) => l.score >= Rules.THRESHOLDS.suspicious).map((l) => l.url),
    ai: ai && {
      verdict: ai.verdict,
      confidence: ai.confidence,
      headline: ai.headline,
      explanation: ai.explanation,
      whatToDo: ai.what_to_do,
      redFlags: ai.red_flags,
    },
    aiUsed: !!ai,
  });
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", ...CORS } });
}
