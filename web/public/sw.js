// HoldUp service worker: receives screenshots (or text) shared from other apps on the phone.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method === "POST" && url.pathname === "/share-target") {
    event.respondWith(
      (async () => {
        const form = await event.request.formData();
        const cache = await caches.open("holdup-share");
        const file = form.get("image");
        const text = [form.get("title"), form.get("text"), form.get("url")].filter(Boolean).join("\n");
        if (file && typeof file !== "string") {
          await cache.put("/shared-image", new Response(file, { headers: { "content-type": file.type || "image/png" } }));
          return Response.redirect("/check?shared=image", 303);
        }
        if (text) {
          await cache.put("/shared-text", new Response(text));
          return Response.redirect("/check?shared=text", 303);
        }
        return Response.redirect("/check", 303);
      })()
    );
  }
});
