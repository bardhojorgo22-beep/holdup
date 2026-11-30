// POST /api/practice: the AI writes a brand-new practice message (scam or real), so practice never runs out.
import { askPractice } from "@/lib/ai";

export const runtime = "nodejs";
export const maxDuration = 30;

const TOPICS = [
  "parcel delivery", "bank account", "tax refund", "family member asking for money", "online shop order",
  "streaming subscription renewal", "job offer", "lottery or prize", "school or doctor reminder",
  "electricity or phone bill", "crypto investment", "romance or new friend", "charity donation", "social media account locked",
  "pension or government benefit", "second-hand item sale", "travel booking", "a friend sharing photos",
];

export async function POST(req) {
  let body = {};
  try { body = await req.json(); } catch {}
  const wantScam = typeof body.scam === "boolean" ? body.scam : Math.random() < 0.6;
  const topic = TOPICS[Math.floor(Math.random() * TOPICS.length)];
  const channel = ["sms", "email", "whatsapp"][Math.floor(Math.random() * 3)];
  try {
    const r = await askPractice({ wantScam, topic, channel });
    // Safety net: the clue must really be in the message, otherwise drop the highlight
    const all = `${r.from} ${r.text}`;
    if (r.clue && !all.includes(r.clue)) r.clue = "";
    return Response.json({ channel, from: r.from, text: r.text, context: r.context || "", scam: wantScam, clue: r.clue || "", why: r.why, ai: true });
  } catch (e) {
    console.error("Practice AI error:", e.message);
    return Response.json({ error: "The AI is busy, try again in a moment." }, { status: 503 });
  }
}
