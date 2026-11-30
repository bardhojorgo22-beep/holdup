// Full-screen warning for a dangerous download. The download was already cancelled.
(async () => {
  const q = new URLSearchParams(location.search);
  const { lang = "en" } = await chrome.storage.sync.get({ lang: "en" });
  const t = HoldUpText[lang] || HoldUpText.en;
  const $ = (id) => document.getElementById(id);

  $("title").textContent = t.dlTitle;
  $("file").textContent = "📄 " + (q.get("name") || "file");
  $("reason").textContent = q.get("reason") || "";
  $("safe").textContent = t.dlCancel;
  $("cont").textContent = t.dlAnyway;
  $("meta").textContent = "HoldUp · " + (q.get("host") || "");
  $("safe").focus();

  $("safe").onclick = () => window.close();
  let armed = false;
  $("cont").onclick = () => {
    if (!armed) {
      armed = true;
      $("cont").textContent = t.reallySure;
      $("cont").classList.add("armed");
      return;
    }
    chrome.runtime.sendMessage({ type: "allowDownload", url: q.get("url"), name: q.get("name") }, () => window.close());
  };
})();
