// Looks up when a website name was registered, using the official public registries (RDAP, no key needed).
// Brand-new websites are one of the strongest scam signals.
//
// We ask IANA which registry runs each ending (.com, .top, ...) and query that registry directly.
// rdap.org is only a fallback (it often blocks cloud servers).

const cache = new Map();
let bootstrap = null; // { tld: baseUrl }
let bootstrapAt = 0;

async function registryFor(tld) {
  if (!bootstrap || Date.now() - bootstrapAt > 86400000) {
    try {
      const res = await fetch("https://data.iana.org/rdap/dns.json", { signal: AbortSignal.timeout(3000) });
      const data = await res.json();
      const map = {};
      for (const [tlds, urls] of data.services) {
        const base = urls.find((u) => u.startsWith("https")) || urls[0];
        for (const t of tlds) map[t.toLowerCase()] = base.endsWith("/") ? base : base + "/";
      }
      bootstrap = map;
      bootstrapAt = Date.now();
    } catch {
      return null;
    }
  }
  return bootstrap[tld] || null;
}

async function lookup(url) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(3500),
    headers: { accept: "application/rdap+json, application/json" },
    redirect: "follow",
  });
  if (res.status === 404) return -1;
  if (!res.ok) throw new Error("rdap " + res.status);
  const data = await res.json();
  const reg = (data.events || []).find((e) => e.eventAction === "registration");
  if (!reg?.eventDate) return null;
  return Math.floor((Date.now() - new Date(reg.eventDate).getTime()) / 86400000);
}

export async function domainAgeDays(domain) {
  if (!domain || /^\d+\.\d+\.\d+\.\d+$/.test(domain) || domain.split(".").length > 2 && /\.(vercel\.app|netlify\.app|github\.io|pages\.dev|web\.app|herokuapp\.com|blogspot\.com|onrender\.com)$/.test(domain)) {
    return null; // free-hosting subdomains have no registry record of their own
  }
  if (cache.has(domain)) return cache.get(domain);

  let days = null;
  const tld = domain.split(".").pop();
  const base = await registryFor(tld);
  const urls = [base && `${base}domain/${encodeURIComponent(domain)}`, `https://rdap.org/domain/${encodeURIComponent(domain)}`].filter(Boolean);
  for (const u of urls) {
    try {
      days = await lookup(u);
      break;
    } catch (e) {
      console.warn("Website age lookup failed:", u, e.message);
    }
  }
  cache.set(domain, days);
  return days;
}

export function ageSignal(days) {
  if (days === -1)
    return {
      id: "domain_not_registered",
      weight: 40,
      en: "This website name doesn't officially exist. Links to it are fake.",
      sq: "Ky emër faqeje nuk ekziston zyrtarisht. Lidhjet drejt tij janë false.",
    };
  if (days !== null && days < 30)
    return {
      id: "domain_brand_new",
      weight: 35,
      en: `This website was created only ${days} day${days === 1 ? "" : "s"} ago. Scam sites are usually brand new.`,
      sq: `Kjo faqe u krijua vetëm ${days} ditë më parë. Faqet mashtruese zakonisht janë krejt të reja.`,
    };
  if (days !== null && days < 180)
    return {
      id: "domain_young",
      weight: 15,
      en: `This website is only ${Math.round(days / 30)} months old.`,
      sq: `Kjo faqe është vetëm ${Math.round(days / 30)} muajshe.`,
    };
  return null;
}
