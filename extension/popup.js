const DEFAULTS = {
  enabled: true, lang: "en", apiBase: "https://holdup-scam-stopper.vercel.app",
  familyName: "", familyPhone: "", blocked: 0,
};
const $ = (id) => document.getElementById(id);
const TXT = {
  en: { on: "✅ You're protected.", off: "❌ Protection is OFF.", blocked: (n) => ` HoldUp has stopped ${n} scam${n === 1 ? "" : "s"}.`, saved: "Saved ✓" },
  sq: { on: "✅ Je i mbrojtur.", off: "❌ Mbrojtja është FIKUR.", blocked: (n) => ` HoldUp ka ndaluar ${n} mashtrime.`, saved: "U ruajt ✓" },
};

async function render() {
  const s = { ...DEFAULTS, ...(await chrome.storage.sync.get(DEFAULTS)) };
  const t = TXT[s.lang] || TXT.en;
  $("enabled").checked = s.enabled;
  $("lang").value = s.lang;
  $("familyName").value = s.familyName;
  $("familyPhone").value = s.familyPhone;
  $("apiBase").value = s.apiBase;
  $("status").className = "status" + (s.enabled ? "" : " off");
  $("status").textContent = s.enabled ? t.on : t.off;
  $("count").textContent = s.blocked || 0;
  $("demo").href = s.apiBase.replace(/\/$/, "") + "/demo";
  $("check").href = s.apiBase.replace(/\/$/, "") + "/check";
}

async function save() {
  await chrome.storage.sync.set({
    enabled: $("enabled").checked,
    lang: $("lang").value,
    familyName: $("familyName").value.trim(),
    familyPhone: $("familyPhone").value.trim(),
    apiBase: $("apiBase").value.trim() || DEFAULTS.apiBase,
  });
  const s = await chrome.storage.sync.get({ lang: "en" });
  $("saved").textContent = (TXT[s.lang] || TXT.en).saved;
  setTimeout(() => ($("saved").textContent = ""), 1200);
  render();
}

["enabled", "lang", "familyName", "familyPhone", "apiBase"].forEach((id) => $(id).addEventListener("change", save));
render();

// ---- Recent stops + family report ----
const KIND = {
  link: "Dangerous link", download: "Disguised download", password: "Password on a fake site", email: "Scam email",
  page: "Scam page", fake_login: "Fake login page", tech_support: "Fake virus warning", prize: "Fake prize",
  package_fee: "Fake delivery fee", fake_shop: "Fake shop", malware_download: "Harmful download", investment: "Investment scam", other: "Scam page",
};
function ago(t) {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 60) return m + " min ago";
  const h = Math.round(m / 60);
  if (h < 24) return h + " h ago";
  return Math.round(h / 24) + " d ago";
}
async function renderRecent() {
  const { history = [] } = await chrome.storage.local.get("history");
  const el = document.getElementById("recent");
  if (!history.length) { el.innerHTML = ""; return; }
  el.innerHTML = '<div class="h">Recently stopped</div>' + history.slice(0, 3).map((x) =>
    `<div class="it"><span>${(KIND[x.kind] || "Scam")}: ${String(x.host).replace(/[<>&"]/g, "")}</span><span>${ago(x.t)}</span></div>`).join("");
}
document.getElementById("report").addEventListener("click", async () => {
  const s = { ...DEFAULTS, ...(await chrome.storage.sync.get(DEFAULTS)) };
  const { history = [] } = await chrome.storage.local.get("history");
  if (!s.familyPhone) {
    document.getElementById("familyPhone").focus();
    document.getElementById("saved").textContent = "Add a family member's WhatsApp number first ↑";
    return;
  }
  const week = history.filter((x) => Date.now() - x.t < 7 * 86400000);
  const lines = week.slice(0, 5).map((x) => `• ${KIND[x.kind] || "Scam"} (${x.host})`).join("\n");
  const text = week.length
    ? `🛡️ HoldUp weekly report\nHoldUp stopped ${week.length} scam${week.length === 1 ? "" : "s"} on my computer this week:\n${lines}\n\nHoldUp stepped in each time before anything happened.`
    : "🛡️ HoldUp weekly report\nNo scams this week. HoldUp is on and watching.";
  chrome.tabs.create({ url: `https://wa.me/${s.familyPhone.replace(/[^\d]/g, "")}?text=${encodeURIComponent(text)}` });
});
renderRecent();
