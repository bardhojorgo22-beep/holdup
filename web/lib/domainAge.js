// Looks up when a website name was registered (public RDAP data, no key needed).
// Brand-new websites are one of the strongest scam signals.

const cache = new Map();

export async function domainAgeDays(domain) {
  if (!domain || /^\d+\.\d+\.\d+\.\d+$/.test(domain)) return null;
  if (cache.has(domain)) return cache.get(domain);

  let days = null;
  try {
    const res = await fetch(`https://rdap.org/domain/${encodeURIComponent(domain)}`, {
      signal: AbortSignal.timeout(3500),
      headers: { accept: "application/rdap+json" },
    });
    if (res.status === 404) {
      days = -1; // not registered at all
    } else if (res.ok) {
      const data = await res.json();
      const reg = (data.events || []).find((e) => e.eventAction === "registration");
      if (reg?.eventDate) {
        days = Math.floor((Date.now() - new Date(reg.eventDate).getTime()) / 86400000);
      }
    }
  } catch {
    days = null; // lookup failed: unknown, not suspicious by itself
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
