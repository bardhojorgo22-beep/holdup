// POST /api/analyze-image
// Body: { image: "data:image/jpeg;base64,...", note?: string }
// For scams that arrive on the PHONE (SMS, WhatsApp, email): the person uploads a screenshot.
// 1) Vision AI reads the message and lists every link/phone number it sees
// 2) Every link is checked by the same safety rules + website-age lookup as the extension
// 3) Final verdict: the rules can raise the alarm even if the AI says it's fine.
import Rules from "@/lib/heuristics.cjs";
import { domainAgeDays, ageSignal } from "@/lib/domainAge";
import { askVision } from "@/lib/ai";

export const runtime = "nodejs";
export const maxDuration = 40;

const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 60000);
  list.push(now);
  hits.set(ip, list);
  return list.length > 8;
}

export async function POST(req) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || "local";
  if (limited(ip)) return json({ error: "Too many checks, wait a minute." }, 429);

  let body;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Bad request" }, 400);
  }
  const text = String(body.text || "").trim().slice(0, 6000);
  const m = String(body.image || "").match(/^data:(image\/(png|jpeg|jpg|webp));base64,(.+)$/);
  if (!m && !text) return json({ error: "Please upload a picture or paste the message." }, 400);
  if (m && m[3].length > 6_000_000) return json({ error: "Picture is too big." }, 400);

  const started = Date.now();
  let ai;
  try {
    ai = await askVision({ mime: m?.[1], data: m?.[3], text: m ? "" : text, note: String(body.note || "").slice(0, 500) });
  } catch (e) {
    console.error("Vision error:", e.message);
    return json({ error: "The AI is busy right now. Please try again in a minute." }, 503);
  }

  // Check every link the AI found with the normal rules + website age
  const links = [];
  const found = [...(ai.links || [])];
  if (text) for (const u of text.match(/\b((https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(\/[^\s"'<>]*)?)/gi) || [])
    if (!found.some((f) => String(f.url).includes(u.replace(/^https?:\/\//, "")))) found.push({ url: u });
  const seen = new Set();
  for (const raw of found.slice(0, 6)) {
    let url = String(raw.url || "").trim();
    if (!url) continue;
    if (!/^https?:\/\//i.test(url)) url = "https://" + url;
    let check;
    try {
      if (seen.has(new URL(url).hostname)) continue;
      seen.add(new URL(url).hostname);
      check = Rules.analyzeUrl(url, raw.shown_text || "");
    } catch {
      continue;
    }
    const age = Rules.isTrusted(check.host) ? null : await domainAgeDays(check.domain);
    const sig = ageSignal(age);
    const signals = [...check.signals, ...(sig ? [sig] : [])];
    const score = Math.min(100, signals.reduce((s, x) => s + x.weight, 0));
    links.push({
      url,
      host: check.host,
      domainAgeDays: age,
      score,
      verdict: score >= Rules.THRESHOLDS.danger ? "danger" : score >= Rules.THRESHOLDS.suspicious ? "caution" : "safe",
      reasons: signals.map((s) => s.en),
    });
  }

  // Combine: a dangerous link makes the whole message dangerous, whatever the AI said.
  const rank = { safe: 0, caution: 1, danger: 2 };
  const worstLink = links.reduce((w, l) => (rank[l.verdict] > rank[w] ? l.verdict : w), "safe");
  let verdict = ai.verdict;
  let disagreement = false;
  if (rank[worstLink] > rank[verdict]) {
    verdict = worstLink;
    disagreement = true;
  }
  if (ai.verdict === "danger" && ai.confidence < 60 && worstLink === "safe") {
    verdict = "caution";
    disagreement = true;
  }

  return json({
    verdict,
    disagreement,
    ai: {
      verdict: ai.verdict,
      confidence: ai.confidence,
      kind: ai.message_kind,
      claimsToBe: ai.claims_to_be,
      headline: ai.headline,
      explanation: ai.explanation,
      whatToDo: ai.what_to_do,
      redFlags: ai.red_flags,
      phoneNumbers: ai.phone_numbers || [],
    },
    links,
    ms: Date.now() - started,
  });
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
}
