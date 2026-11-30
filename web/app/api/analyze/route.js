// POST /api/analyze
// Body: { url, linkText?, page?: { title, text, hasPassword, hasCardField }, lang?: "en"|"sq", fetch?: boolean }
// 1) Safety rules (instant, no AI)  2) Website age lookup  3) AI judgement (only if something looks off)
// 4) Combine: the AI can't overrule strong rule hits to "safe" (it gets bumped to "caution").
import Rules from "@/lib/heuristics.cjs";
import { domainAgeDays, ageSignal } from "@/lib/domainAge";
import { askAI } from "@/lib/ai";
import { fetchPageFeatures } from "@/lib/fetchPage";

export const runtime = "nodejs";
export const maxDuration = 30;

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type",
};

// Simple per-IP rate limit (best effort on serverless) to protect the free AI quota.
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 60000);
  list.push(now);
  hits.set(ip, list);
  return list.length > 20;
}

const cache = new Map(); // url+lang -> result, 10 min

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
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
  const lang = body.lang === "sq" ? "sq" : "en";
  let url = String(body.url || "").trim();
  if (!/^https?:\/\//i.test(url)) url = "https://" + url;
  try {
    new URL(url);
  } catch {
    return json({ error: "That doesn't look like a website address." }, 400);
  }

  const cacheKey = `${lang}|${url}|${body.linkText || ""}|${body.page ? 1 : 0}|${body.page?.screenshot ? 1 : 0}`;
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.t < 600000) return json(cached.v);

  const started = Date.now();
  let page = body.page || null;
  let fetchError = null;
  if (!page && body.fetch) {
    try {
      page = await fetchPageFeatures(url);
    } catch (e) {
      fetchError = e.message;
    }
  }

  // 1. Rules
  const urlCheck = Rules.analyzeUrl(page?.finalUrl || url, body.linkText);
  const host = urlCheck.host;
  const pageCheck = page ? Rules.analyzePage({ ...page, host }) : { signals: [], score: 0 };
  const signals = [...urlCheck.signals, ...pageCheck.signals];

  // 2. Website age
  const trusted = Rules.isTrusted(host);
  const age = trusted ? null : await domainAgeDays(urlCheck.domain);
  const ageSig = ageSignal(age);
  if (ageSig) signals.push(ageSig);

  const ruleScore = Math.min(100, signals.reduce((s, x) => s + x.weight, 0));
  const ruleVerdict =
    ruleScore >= Rules.THRESHOLDS.danger ? "danger" : ruleScore >= Rules.THRESHOLDS.suspicious ? "caution" : "safe";

  // 3. AI (skipped for well-known sites with nothing suspicious)
  let ai = null;
  let aiError = null;
  if (!(trusted && ruleScore < Rules.THRESHOLDS.suspicious)) {
    try {
      ai = await askAI({ url, linkText: body.linkText, host, domainAgeDays: age, signals, page, lang });
    } catch (e) {
      aiError = e.message;
    }
  }

  // 4. Combine
  // "Hard evidence": facts about the address itself that the AI can't judge from the page content.
  const HARD = ["lookalike_", "brand_in_fake_domain_", "copycat_", "mismatched_link", "punycode", "at_trick",
    "domain_not_registered", "double_extension", "tech_support_scam", "fake_login_"];
  const hardHit = signals.some((s) => HARD.some((h) => s.id.startsWith(h)) && s.weight >= 40);
  const rank = { safe: 0, caution: 1, danger: 2 };
  let verdict = ai?.verdict || ruleVerdict;
  let disagreement = false;
  if (ai && trusted && ai.verdict === "safe") {
    verdict = "safe"; // well-known site and the AI agrees: never scare people on Google/YouTube
  } else if (ai && (ruleScore >= Rules.THRESHOLDS.danger || hardHit) && ai.verdict === "safe") {
    verdict = "caution"; // strong rule hit; don't let the AI wave it through
    disagreement = true;
  }
  if (ai && rank[ruleVerdict] === 0 && ai.verdict === "danger" && ai.confidence < 60) {
    verdict = "caution"; // AI alone, not very sure: warn but don't scream
    disagreement = true;
  }

  const result = {
    url,
    host,
    verdict,
    ruleScore,
    ruleVerdict,
    domainAgeDays: age,
    signals: signals.map((s) => ({ id: s.id, text: lang === "sq" ? s.sq : s.en, weight: s.weight })),
    ai: ai
      ? {
          verdict: ai.verdict,
          confidence: ai.confidence,
          scamType: ai.scam_type,
          headline: ai.headline,
          explanation: ai.explanation,
          whatToDo: ai.what_to_do,
          redFlags: ai.red_flags,
          looksLike: ai.looks_like_brand || "",
        }
      : null,
    aiUsed: !!ai,
    pageError: fetchError ? "Couldn't open the page to read it" : null,
    aiError: aiError ? "AI unavailable, used safety rules only" : null,
    disagreement,
    pageRead: !!page,
    screenshotUsed: !!(ai && page?.screenshot),
    ms: Date.now() - started,
  };
  cache.set(cacheKey, { t: Date.now(), v: result });
  if (aiError) console.error("AI error:", aiError);
  return json(result);
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", ...CORS } });
}
