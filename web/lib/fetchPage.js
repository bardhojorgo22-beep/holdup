// Safely reads a page's TEXT on the server (used by the "check a link" box on the website).
// Nothing on the page runs: we only download HTML and pull out text + a few form facts.
import dns from "node:dns/promises";
import net from "node:net";

function isPrivateIp(ip) {
  if (net.isIPv6(ip)) {
    const v = ip.toLowerCase();
    return v === "::1" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80") || v.startsWith("::ffff:127.") || v === "::";
  }
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 10 || a === 127 || a === 0 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127)
  );
}

export async function fetchPageFeatures(rawUrl) {
  let u = new URL(rawUrl);
  let res;
  // Follow up to 4 redirects by hand, checking every hop isn't an internal address.
  for (let hop = 0; hop < 5; hop++) {
    if (!/^https?:$/.test(u.protocol)) throw new Error("Only web links are allowed");
    const { address } = await dns.lookup(u.hostname);
    if (isPrivateIp(address)) throw new Error("Private address blocked");
    res = await fetch(u, {
      redirect: "manual",
      signal: AbortSignal.timeout(5000),
      headers: { "user-agent": "Mozilla/5.0 (HoldUp safety check)" },
    });
    const loc = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && loc) {
      u = new URL(loc, u);
      continue;
    }
    break;
  }
  Object.defineProperty(res, "url", { value: u.toString() });
  const type = res.headers.get("content-type") || "";
  if (!type.includes("text/html")) {
    return { host: new URL(res.url).hostname, finalUrl: res.url, title: "", text: "", hasPassword: false, hasCardField: false };
  }
  const html = (await res.text()).slice(0, 400000);
  return { ...htmlToFeatures(html), host: new URL(res.url).hostname, finalUrl: res.url };
}

export function htmlToFeatures(html) {
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "").trim();
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 6000);
  const hasPassword = /<input[^>]+type=["']?password/i.test(html);
  const hasCardField = /(cc-number|card.?number|cardnumber|numri i kartës|cvv|cvc)/i.test(html);
  return { title, text, hasPassword, hasCardField };
}
