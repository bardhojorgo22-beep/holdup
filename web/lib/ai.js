// Asks Gemini to judge a page, using ONLY the evidence we collected.
// The AI must point to evidence for every red flag, so it can't just make things up.

const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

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

export async function askAI(input) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is not set");

  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    signal: AbortSignal.timeout(12000),
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: buildPrompt(input) }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: "application/json",
        responseSchema: SCHEMA,
      },
    }),
  });
  if (!res.ok) throw new Error(`Gemini error ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") || "";
  return JSON.parse(text);
}
