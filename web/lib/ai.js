// Asks Gemini to judge a page, using ONLY the evidence we collected.
// The AI must point to evidence for every red flag, so it can't just make things up.

// Tried in order: if one is busy/unavailable, the next one is used.
const MODELS = [process.env.GEMINI_MODEL || "gemini-flash-lite-latest", "gemini-flash-lite-latest", "gemini-3.8-flash"]
  .filter((m, i, a) => m && a.indexOf(m) === i);

const SCHEMA = {
  type: "OBJECT",
  properties: {
    verdict: { type: "STRING", enum: ["safe", "caution", "danger"] },
    confidence: { type: "INTEGER", description: "0-100" },
    scam_type: {
      type: "STRING",
      enum: ["none", "fake_login", "tech_support", "prize", "package_fee", "fake_shop", "malware_download", "investment", "other"],
    },
    looks_like_brand: { type: "STRING", description: "If the screenshot shows the page copying a known company's look (logo, colours, layout), name that company. Otherwise empty." },
    headline: { type: "STRING", description: "Max 6 words, ALL CAPS, e.g. 'STOP. THIS IS A FAKE BANK.'" },
    explanation: { type: "STRING", description: "1-2 short sentences a grandparent understands. No tech words." },
    what_to_do: { type: "STRING", description: "One short instruction, e.g. 'Close this page. Call your bank using the number on your card.'" },
    red_flags: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          kind: { type: "STRING", enum: ["address", "urgency", "asks_password", "asks_card", "asks_money", "fake_brand", "threat", "prize", "download", "phone_call", "other"] },
          flag: { type: "STRING", description: "Specific plain-language red flag" },
          evidence: { type: "STRING", description: "Exact text, address or fact from the input that proves it" },
        },
        required: ["kind", "flag", "evidence"],
      },
    },
  },
  required: ["verdict", "confidence", "scam_type", "headline", "explanation", "what_to_do", "red_flags"],
};

function buildPrompt({ url, linkText, host, domainAgeDays, signals, page, lang }) {
  const language = lang === "sq" ? "Albanian (Shqip)" : "English";
  return `You protect people who are NOT good with computers (often elderly) from online scams.
Decide if this website is safe, needs caution, or is dangerous.

RULES:
- Only use the evidence below. Every red flag MUST quote evidence from the input. Never invent facts.
- Red flags must be SPECIFIC and name the actual thing, max 15 words each, max 3, most important first.
  Good: "The address is paypa1-login.com, not paypal.com" / "It asks for your card number and CVV" / "It says your account closes in 24 hours".
  Bad (never write these): "Suspicious website", "Looks unsafe", "Suspicious link", "Official-sounding words".
- "evidence" must be copied EXACTLY, letter for letter, from the input (max 12 words) so it can be highlighted on the page. For address flags, use the address.
- If evidence is weak or missing, answer "caution", not "danger".
- A well-known official website (e.g. the real bank's own domain) is "safe" even if it has a login form.
- Write for a 70-year-old: short, calm but firm, no technical words (don't say phishing, domain, URL, malware; say "fake website", "website address", "harmful program").
- Write headline, explanation, what_to_do and red flags in ${language}.

EVIDENCE:
Website address: ${url}
Website name (host): ${host}
${linkText ? `Text of the link the person clicked: "${linkText.slice(0, 200)}"` : ""}
Website age: ${domainAgeDays === -1 ? "NOT REGISTERED (does not exist)" : domainAgeDays == null ? "unknown" : domainAgeDays + " days"}
Automatic safety rules that fired: ${signals.length ? signals.map((s) => `[${s.id}] ${s.en}`).join(" | ") : "none"}
Page title: ${page?.title || "(not available)"}
Has password box: ${page?.hasPassword ? "yes" : "no"}
Asks for card number: ${page?.hasCardField ? "yes" : "no"}
Page text (first part): ${page?.text ? page.text.slice(0, 3500) : "(page could not be read)"}
${page?.screenshot ? `A screenshot of the page is attached. Check if it LOOKS like a known company (logo, colours, layout) while the website address is NOT that company's. That is strong evidence; quote what you see as evidence (e.g. "PayPal logo at the top").` : ""}`;
}

async function callModel(model, parts, key, { lowThinking, timeoutMs, schema = SCHEMA }) {
  const generationConfig = {
    temperature: 0.2,
    responseMimeType: "application/json",
    responseSchema: schema,
  };
  // Keep "thinking" short so the person isn't left waiting.
  if (lowThinking) generationConfig.thinkingConfig = { thinkingLevel: "low" };

  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig }),
  });
  if (!res.ok) {
    const body = (await res.text()).slice(0, 300);
    const err = new Error(`Gemini ${model} ${res.status}: ${body}`);
    err.status = res.status;
    err.body = body;
    throw err;
  }
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.filter((p) => !p.thought).map((p) => p.text || "").join("") || "";
  return JSON.parse(text);
}

export async function askAI(input) {
  const parts = [{ text: buildPrompt(input) }];
  const m = String(input.page?.screenshot || "").match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
  if (m && m[2].length < 3_000_000) parts.push({ inline_data: { mime_type: m[1], data: m[2] } });
  return runWithFallback(parts, SCHEMA, 22000);
}

async function runWithFallback(parts, schema, budgetMs) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is not set");
  const deadline = Date.now() + budgetMs; // whole AI step must finish in time
  const errors = [];

  for (const model of MODELS) {
    let lowThinking = true;
    for (let attempt = 0; attempt < 2; attempt++) {
      const left = deadline - Date.now();
      if (left < 2500) break;
      try {
        return await callModel(model, parts, key, { lowThinking, schema, timeoutMs: Math.min(left, budgetMs > 25000 ? 25000 : 15000) });
      } catch (e) {
        errors.push(e.message.slice(0, 160));
        // This model doesn't support the thinking setting: try again without it.
        if (e.status === 400 && /thinking/i.test(e.body || "")) { lowThinking = false; continue; }
        // Busy: wait a moment and retry once, then move to the next model.
        if (e.status === 503 || e.status === 429) { await new Promise((r) => setTimeout(r, 700)); continue; }
        break; // 404 / other errors / timeout: next model
      }
    }
  }
  throw new Error("All models failed: " + errors.join(" || "));
}

// ---- Screenshots of messages (SMS / WhatsApp / email) ----
const VISION_SCHEMA = {
  type: "OBJECT",
  properties: {
    verdict: { type: "STRING", enum: ["safe", "caution", "danger"] },
    confidence: { type: "INTEGER" },
    message_kind: { type: "STRING", enum: ["sms", "whatsapp", "email", "social_media", "website", "other"] },
    claims_to_be: { type: "STRING", description: "Who the message says it is from, e.g. 'your bank', 'a delivery company', 'your son'. Empty if unclear." },
    headline: { type: "STRING", description: "Max 6 words, ALL CAPS" },
    explanation: { type: "STRING", description: "1-2 short sentences a grandparent understands. No tech words." },
    what_to_do: { type: "STRING", description: "One short instruction" },
    red_flags: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          kind: { type: "STRING", enum: ["address", "urgency", "asks_password", "asks_card", "asks_money", "fake_brand", "threat", "prize", "download", "phone_call", "other"] },
          flag: { type: "STRING" },
          evidence: { type: "STRING", description: "Exact words copied from the screenshot" },
        },
        required: ["kind", "flag", "evidence"],
      },
    },
    links: {
      type: "ARRAY",
      description: "Every web address visible in the screenshot, copied exactly",
      items: {
        type: "OBJECT",
        properties: { url: { type: "STRING" }, shown_text: { type: "STRING" } },
        required: ["url"],
      },
    },
    phone_numbers: { type: "ARRAY", items: { type: "STRING" } },
  },
  required: ["verdict", "confidence", "message_kind", "claims_to_be", "headline", "explanation", "what_to_do", "red_flags", "links", "phone_numbers"],
};

export async function askVision({ mime, data, note, text }) {
  const prompt = `You protect people who are NOT good with technology (often elderly) from scams.
${text ? "Below is the text of a message they received (text message, WhatsApp, email, social media)." : "This is a screenshot of a message they received (text message, WhatsApp, email, social media) or a website."}
Decide if it is a scam.

RULES:
- Read all of the message. Every red flag MUST quote the exact words from it as evidence. Never invent anything.
- Red flags must be SPECIFIC and name the actual thing, max 15 words each, max 3, most important first.
  Good: "The address is paypa1-login.com, not paypal.com" / "It asks for your card number and CVV" / "It says your account closes in 24 hours".
  Bad (never write these): "Suspicious website", "Looks unsafe", "Suspicious link", "Official-sounding words".
- "evidence" must be copied EXACTLY, letter for letter, from the input (max 12 words) so it can be highlighted on the page. For address flags, use the address.
- Copy every web address you can see EXACTLY as written (do not fix spelling; spelling tricks are evidence).
- Common scams: fake bank/delivery/tax messages with links, "Hi Mum/Dad I lost my phone, send money", prize/lottery, crypto investment, fake job, "your account is locked", fake invoices.
- A normal personal message or a real company notice with no request for money, codes, passwords or clicking is "safe".
- If unsure, answer "caution".
- Write for a 70-year-old: short, calm, firm, no technical words. English.
${note ? `The person adds: "${note}"` : ""}
${text ? `\nMESSAGE:\n"""\n${text.slice(0, 6000)}\n"""` : ""}`;
  const parts = [{ text: prompt }];
  if (data) parts.push({ inline_data: { mime_type: mime, data } });
  return runWithFallback(parts, VISION_SCHEMA, 32000);
}

// ---- Emails (Gmail guard) ----
export async function askEmail({ from, subject, text, links, signals }) {
  const prompt = `You protect people who are NOT good with technology (often elderly) from scams.
Decide if this EMAIL is safe, needs caution, or is a scam.

RULES:
- Only use the evidence below. Every red flag MUST quote exact words, the sender address or a link from the email. Never invent anything.
- Red flags must be SPECIFIC and name the actual thing, max 15 words each, max 3, most important first.
  Good: "The address is paypa1-login.com, not paypal.com" / "It asks for your card number and CVV" / "It says your account closes in 24 hours".
  Bad (never write these): "Suspicious website", "Looks unsafe", "Suspicious link", "Official-sounding words".
- "evidence" must be copied EXACTLY, letter for letter, from the input (max 12 words) so it can be highlighted on the page. For address flags, use the address.
- The sender's real address matters more than the name shown. A real company's own address with normal content is "safe".
- If evidence is weak, answer "caution", not "danger".
- Write for a 70-year-old: short, calm, firm, no technical words. English.

EMAIL:
Shown name: ${from?.name || "(none)"}
Real sender address: ${from?.email || "(unknown)"}
Subject: ${subject || "(none)"}
Links in the email: ${(links || []).slice(0, 10).map((l) => `"${(l.text || "").slice(0, 60)}" -> ${l.url}`).join(" | ") || "none"}
Automatic safety rules that fired: ${(signals || []).map((s) => `[${s.id}] ${s.en}`).join(" | ") || "none"}
Body:
"""
${String(text || "").slice(0, 5000)}
"""`;
  return runWithFallback([{ text: prompt }], SCHEMA, 22000);
}

// ---- Practice: AI writes a new training example ----
const PRACTICE_SCHEMA = {
  type: "OBJECT",
  properties: {
    from: { type: "STRING", description: "Sender as it would appear (name, number or 'Name <address>')" },
    text: { type: "STRING", description: "The message, 1-4 sentences" },
    context: { type: "STRING", description: "Optional one-line situation, e.g. 'You are logging in to your bank right now.' Empty if not needed." },
    clue: { type: "STRING", description: "For a scam: the single most telling words, copied EXACTLY from text or from. Empty for a real message." },
    why: { type: "STRING", description: "2 short sentences for a 70-year-old: why it is (or isn't) a scam and what to do." },
  },
  required: ["from", "text", "context", "clue", "why"],
};

export async function askPractice({ wantScam, topic, channel }) {
  const prompt = `Write ONE realistic ${channel === "sms" ? "text message" : channel === "email" ? "email" : "WhatsApp message"} about "${topic}" for a scam-spotting practice game for older people.
It must be ${wantScam ? "a SCAM, using one or two classic tricks (urgency, fake sender, strange link, request for money/codes/passwords, too-good-to-be-true)" : "a REAL, harmless message that might look a little worrying at first but has no scam signs"}.
Safety rules: use ONLY made-up names for companies, banks, couriers AND government offices (never real ones: no HMRC, IRS, Amazon, PayPal, DHL, Microsoft, WhatsApp, etc.; "Telegram" and "WhatsApp" must not appear either). Fictional phone numbers in the 555 range, links ending in .top, .xyz or .example. No real people.
Keep it believable and short. Plain English.`;
  return runWithFallback([{ text: prompt }], PRACTICE_SCHEMA, 20000);
}
