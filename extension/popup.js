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
