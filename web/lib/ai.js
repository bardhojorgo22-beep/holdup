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
    headline: { type: "STRING", description: "Max 6 words, ALL CAPS, e.g. 'STOP. THIS IS A FAKE BANK.'" },
    explanation: { type: "STRING", description: "1-2 short sentences a grandparent understands. No tech words." },
    what_to_do: { type: "STRING", description: "One short instruction, e.g. 'Close this page. Call your bank using the number on your card.'" },
    red_flags: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          flag: { type: "STRING", description: "Plain-language red flag" },
          evidence: { type: "STRING", description: "Exact text, address or fact from the input that proves it" },
        },
        required: ["flag", "evidence"],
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
Page text (first part): ${page?.text ? page.text.slice(0, 3500) : "(page could not be read)"}`;
}

async function callModel(model, prompt, key, { lowThinking, timeoutMs }) {
  const generationConfig = {
    temperature: 0.2,
    responseMimeType: "application/json",
    responseSchema: SCHEMA,
  };
  // Keep "thinking" short so the person isn't left waiting.
  if (lowThinking) generationConfig.thinkingConfig = { thinkingLevel: "low" };

  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig }),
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
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is not set");
  const prompt = buildPrompt(input);
  const deadline = Date.now() + 22000; // whole AI step must finish in ~22s
  const errors = [];

  for (const model of MODELS) {
    let lowThinking = true;
    for (let attempt = 0; attempt < 2; attempt++) {
      const left = deadline - Date.now();
      if (left < 2500) break;
      try {
        return await callModel(model, prompt, key, { lowThinking, timeoutMs: Math.min(left, 15000) });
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
