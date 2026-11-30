/*
 * HoldUp safety rules (no AI). Shared by the browser extension and the web backend.
 * Edit THIS file, then run `npm run sync-ext` in /web to copy it into /extension.
 *
 * Every rule returns a signal: { id, weight, en, sq }
 *   weight = how much it raises the risk score (0-100 total, capped)
 *   en/sq  = plain-language explanation shown to the user
 */
(function (root) {
  // Brands people get tricked with -> their real website(s)
  const BRANDS = {
    paypal: ["paypal.com"],
    google: ["google.com", "google.al", "gmail.com", "youtube.com", "googleusercontent.com", "googleapis.com", "gstatic.com", "googlevideo.com", "googlesyndication.com", "googletagmanager.com", "google-analytics.com"],
    gmail: ["gmail.com", "google.com"],
    microsoft: ["microsoft.com", "live.com", "office.com", "outlook.com", "windows.com", "microsoftonline.com", "microsoft365.com"],
    outlook: ["outlook.com", "live.com", "microsoft.com"],
    apple: ["apple.com", "icloud.com"],
    icloud: ["icloud.com", "apple.com"],
    amazon: ["amazon.com", "amazon.de", "amazon.co.uk", "amazon.it", "amazonaws.com", "media-amazon.com", "amazon.dev"],
    facebook: ["facebook.com", "fb.com", "meta.com", "facebook.net", "fbcdn.net"],
    instagram: ["instagram.com"],
    whatsapp: ["whatsapp.com", "whatsapp.net"],
    netflix: ["netflix.com"],
    dhl: ["dhl.com", "dhl.de"],
    fedex: ["fedex.com"],
    ups: ["ups.com"],
    binance: ["binance.com"],
    // Albania
    raiffeisen: ["raiffeisen.al", "raiffeisen.at"],
    bkt: ["bkt.com.al"],
    intesa: ["intesasanpaolobank.al", "intesasanpaolo.com"],
    credins: ["bankacredins.com"],
    postashqiptare: ["postashqiptare.al"],
    ealbania: ["e-albania.al"],
    vodafone: ["vodafone.al", "vodafone.com"],
  };

  // Popular sites people get sent fake copies of (name -> real websites).
  // Used to catch addresses that are one or two letters off, e.g. 1337xx.to, paypall.com, steamcommunlty.com
  const POPULAR = {
    google: ["google.com"], youtube: ["youtube.com"], facebook: ["facebook.com"], instagram: ["instagram.com"],
    whatsapp: ["whatsapp.com"], amazon: ["amazon.com", "amazon.de", "amazon.it", "amazon.co.uk"], paypal: ["paypal.com"],
    apple: ["apple.com"], microsoft: ["microsoft.com"], netflix: ["netflix.com"], linkedin: ["linkedin.com"],
    twitter: ["twitter.com"], tiktok: ["tiktok.com"], reddit: ["reddit.com"], wikipedia: ["wikipedia.org"],
    github: ["github.com"], yahoo: ["yahoo.com"], outlook: ["outlook.com"], ebay: ["ebay.com"],
    spotify: ["spotify.com"], discord: ["discord.com", "discord.gg"], steampowered: ["steampowered.com"],
    steamcommunity: ["steamcommunity.com"], roblox: ["roblox.com"], epicgames: ["epicgames.com"],
    binance: ["binance.com"], coinbase: ["coinbase.com"], metamask: ["metamask.io"], dropbox: ["dropbox.com"],
    adobe: ["adobe.com"], telegram: ["telegram.org"], snapchat: ["snapchat.com"], twitch: ["twitch.tv"],
    aliexpress: ["aliexpress.com"], temu: ["temu.com"], shein: ["shein.com"],
    airbnb: ["airbnb.com"], fedex: ["fedex.com"], wellsfargo: ["wellsfargo.com"],
    revolut: ["revolut.com"], icloud: ["icloud.com"], gmail: ["gmail.com"], "1337x": ["1337x.to"],
    thepiratebay: ["thepiratebay.org"], raiffeisen: ["raiffeisen.al"], vodafone: ["vodafone.al", "vodafone.com"],
  };

  // How many single-letter edits (add, remove, change, swap) turn a into b
  function editDistance(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++)
      for (let j = 1; j <= b.length; j++) {
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    return d[a.length][b.length];
  }

  function copycatOf(reg) {
    const label = reg.split(".")[0];
    if (label.length < 5) return null;
    for (const [name, real] of Object.entries(POPULAR)) {
      if (real.includes(reg)) return null; // it IS the real one
    }
    for (const [name, real] of Object.entries(POPULAR)) {
      if (name.length < 5) continue;
      const dist = editDistance(label, name);
      if (dist === 0 || dist <= (name.length >= 9 ? 2 : 1)) return { name, real: real[0], dist };
      // Popular name with a few extra characters stuck on: 1337xxx, 1337xto, googlee
      if (label.startsWith(name) && label.length - name.length <= 3) return { name, real: real[0], dist: label.length - name.length, extra: true };
    }
    return null;
  }

  const SUSPICIOUS_TLDS = [
    "zip", "mov", "xyz", "top", "click", "country", "gq", "tk", "ml", "cf", "ga",
    "work", "rest", "loan", "support", "cam", "icu", "buzz", "monster", "sbs", "cfd",
    "live", "online", "site", "fun", "lol", "bond", "quest", "beauty", "hair", "autos", "boats", "mom",
    "cyou", "bar", "best", "win", "bid", "men", "date", "kim", "party", "review", "stream", "trade", "cc",
  ];

  // Free website builders and hosts: anyone can make a site here in a minute, so scammers love them
  const FREE_HOSTS = [
    "pages.dev", "workers.dev", "r2.dev", "weeblysite.com", "weebly.com", "framer.app", "framer.website", "blogspot.com",
    "github.io", "netlify.app", "vercel.app", "web.app", "firebaseapp.com", "glitch.me", "wixsite.com", "square.site",
    "godaddysites.com", "webflow.io", "onrender.com", "herokuapp.com", "000webhostapp.com", "carrd.co", "jimdosite.com",
    "mystrikingly.com", "site123.me", "webnode.page", "ipfs.io", "dweb.link", "gitbook.io", "notion.site", "replit.app",
    "surge.sh", "glide.page", "tilda.ws", "yolasite.com", "sites.google.com", "forms.gle", "bit.ly",
  ];

  // Words that show up in phishing addresses again and again
  // Stronger list for the website NAME itself (plain "login." is common on real sites, so it's not here)
  const PHISHY_HOST = /(isign|icloud|lcloud|appleid|apple-id|findmy|find-my|lost-?id|lost-?device|trezor|trezer|ledger-?live|metamask|walletconnect|seed-?phrase|recovery-?phrase|appeal|unlock|suspend|verif|account-?update|secure-?update|redeliver|customs-?fee|hadiah|oferta|airdrop|giveaway|outlook-?web|office-?365|o365-|docusign-|wetransfer-|dropbox-?file)/i;
  const PHISHY = /(isign|icloud|lcloud|appleid|apple-id|findmy|find-my|lost-?id|lost-?device|trezor|trezer|ledger|metamask|walletconnect|seed-?phrase|recovery-?phrase|appeal|unlock|suspend|verif|signin|sign-in|log-?in|logon|account-?update|secure-?update|billing|refund|parcel|redeliver|customs|hadiah|oferta|airdrop|claim|bonus|giveaway|support-?center|helpdesk|webmail|outlook-?web|office-?365|o365|sharepoint|docusign|wetransfer|dropbox-?file)/i;

  const SHORTENERS = [
    "bit.ly", "tinyurl.com", "cutt.ly", "is.gd", "rb.gy", "t.ly", "shorturl.at",
    "ow.ly", "s.id", "rebrand.ly", "tiny.cc",
  ];

  // Very common sites: skip the AI call for these to save time/cost.
  const TRUSTED = [
    "google.com", "youtube.com", "wikipedia.org", "facebook.com", "instagram.com",
    "whatsapp.com", "microsoft.com", "apple.com", "amazon.com", "github.com",
    "linkedin.com", "reddit.com", "x.com", "twitter.com", "netflix.com",
    "paypal.com", "devpost.com", "vercel.com", "e-albania.al",
    "gmail.com", "outlook.com", "live.com", "office.com", "bing.com", "duckduckgo.com",
  ];

  const RISKY_FILES = [
    "exe", "scr", "bat", "cmd", "msi", "vbs", "js", "jse", "wsf", "ps1", "hta",
    "jar", "apk", "lnk", "iso", "img", "com", "pif", "reg", "dll", "cpl",
  ];

  // Endings where anyone can make their own site (free hosting is popular with scammers),
// so "x.vercel.app" and "y.vercel.app" count as different websites.
const TWO_PART_TLDS = [
    "co.uk", "com.al", "org.al", "gov.al", "edu.al", "net.al", "com.au", "co.jp", "com.br", "com.tr",
    "vercel.app", "netlify.app", "github.io", "pages.dev", "web.app", "firebaseapp.com",
    "herokuapp.com", "blogspot.com", "glitch.me", "onrender.com", "wixsite.com", "weebly.com", "000webhostapp.com",
  ];

  function registrableDomain(host) {
    host = (host || "").toLowerCase().replace(/\.$/, "");
    if (/^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(":")) return host;
    const parts = host.split(".");
    if (parts.length <= 2) return host;
    const lastTwo = parts.slice(-2).join(".");
    // amazon.com.be, yahoo.co.jp, bkt.com.al: "com.be" is an ending, not the site
    if (TWO_PART_TLDS.includes(lastTwo) || /^(com|co|net|org|gov|edu|ac|or|ne|go)\.[a-z]{2}$/.test(lastTwo)) return parts.slice(-3).join(".");
    return lastTwo;
  }

  function isTrusted(host) {
    const reg = registrableDomain(host);
    return TRUSTED.includes(reg);
  }

  // Undo common letter swaps scammers use: paypa1 -> paypal, g00gle -> google, rn -> m
  function normalize(s) {
    return (s || "")
      .toLowerCase()
      .replace(/rn/g, "m")
      .replace(/vv/g, "w")
      .replace(/0/g, "o")
      .replace(/1/g, "l")
      .replace(/3/g, "e")
      .replace(/4/g, "a")
      .replace(/5/g, "s")
      .replace(/7/g, "t")
      .replace(/@/g, "a")
      .replace(/\$/g, "s")
      .replace(/[-_.]/g, "");
  }

  function isOfficial(brand, host) {
    const reg = registrableDomain(host);
    return BRANDS[brand].some((d) => reg === d || host === d || host.endsWith("." + d));
  }

  function sig(id, weight, en, sq) {
    return { id, weight, en, sq };
  }

  /** Check a web address (and optionally the text of the link the person clicked). */
  function analyzeUrl(rawUrl, linkText) {
    const signals = [];
    let u;
    try {
      u = new URL(rawUrl);
    } catch (e) {
      return { score: 0, signals, host: "" };
    }
    if (!/^https?:$/.test(u.protocol)) return { score: 0, signals, host: "" };

    const host = u.hostname.toLowerCase();
    const reg = registrableDomain(host);
    const tld = host.split(".").pop();
    const full = rawUrl.toLowerCase();

    if (/^\d+\.\d+\.\d+\.\d+$/.test(host))
      signals.push(sig("ip_address", 30,
        "This address is just numbers instead of a normal website name. Real companies don't do this.",
        "Kjo adresë është vetëm numra në vend të një emri normal faqeje. Kompanitë e vërteta nuk e bëjnë këtë."));

    if (host.includes("xn--"))
      signals.push(sig("punycode", 20,
        "The website name uses hidden look-alike letters to copy a real name.",
        "Emri i faqes përdor shkronja të fshehura që ngjajnë me një emër të vërtetë."));

    // Look-alike brand check
    const tokens = host.split(/[.-]/).concat(host.split(".").map((l) => l.replace(/-/g, "")));
    const normTokens = host.split(/[.]/).map(normalize);
    const normPath = normalize(u.pathname);
    const tokenHit = (list, brand) =>
      list.some((t) => t === brand || (brand.length >= 5 && t.startsWith(brand)) || (brand.length >= 6 && t.includes(brand)));
    for (const brand of Object.keys(BRANDS)) {
      if (isOfficial(brand, host)) continue;
      if (reg.split(".")[0] === brand) continue; // the brand's own name with a country ending (amazon.com.be): judged by the copycat + age checks
      const rawHit = tokenHit(tokens, brand);
      const normHit = tokenHit(normTokens, brand) || tokenHit(host.split(/[.-]/).map(normalize), brand);
      if (normHit && !rawHit) {
        signals.push(sig("lookalike_" + brand, 55,
          `This address is pretending to be ${cap(brand)} by swapping letters or numbers. It is NOT the real ${cap(brand)}.`,
          `Kjo adresë shtiret si ${cap(brand)} duke ndërruar shkronja ose numra. NUK është ${cap(brand)} i vërtetë.`));
        break;
      } else if (rawHit) {
        signals.push(sig("brand_in_fake_domain_" + brand, 45,
          `This address has "${brand}" in it, but it is NOT ${cap(brand)}'s real website.`,
          `Kjo adresë ka "${brand}" brenda, por NUK është faqja e vërtetë e ${cap(brand)}.`));
        break;
      } else if (brand.length >= 5 && normPath.includes(brand) && /login|signin|verify|account|secure|update/.test(full)) {
        signals.push(sig("brand_in_path_" + brand, 25,
          `This link talks about ${cap(brand)} and logging in, but it goes to a different website.`,
          `Kjo lidhje flet për ${cap(brand)} dhe hyrje në llogari, por të çon në një faqe tjetër.`));
        break;
      }
    }

    // Copycat: one or two letters away from a popular site (or same name, different ending)
    if (!signals.some((x) => x.id.startsWith("lookalike_") || x.id.startsWith("brand_in_fake_domain_")) && !isTrusted(host)) {
      const cc = copycatOf(reg);
      if (cc)
        signals.push(sig("copycat_" + cc.name, cc.dist === 0 ? (host.includes(cc.name + ".com.") ? 35 : 15) : cc.extra ? 30 : 55,
          cc.dist === 0
            ? `This website uses the name "${cc.name}" with a different ending than the real "${cc.real}". It may be a copy.`
            : cc.extra
            ? `This address looks like "${cc.real}" with extra letters added. Fake copies of popular sites often spread viruses.`
            : `This address is a copy of "${cc.real}" with ${cc.dist === 1 ? "one letter" : "two letters"} changed. Fake copies of popular sites often spread viruses or steal accounts.`,
          cc.dist === 0
            ? `Kjo faqe kopjon emrin e "${cc.real}" por është faqe tjetër.`
            : `Kjo adresë është kopje e "${cc.real}" me ${cc.dist === 1 ? "një shkronjë" : "dy shkronja"} të ndryshuar.`));
    }

    // A fake website address hidden at the start: allegro.pl-offer123.sbs, paypal.com-secure.xyz
    const fakeLead = host.match(/^(?:www\.)?([a-z0-9-]+\.(?:com|net|org|pl|de|it|fr|es|uk|al|gr|co|us|ca))[-.](?=[a-z0-9])/);
    if (fakeLead && !reg.startsWith(fakeLead[1]) && !isTrusted(host))
      signals.push(sig("fake_domain_in_name", 45,
        `The address starts with "${fakeLead[1]}" to look real, but the website is really "${reg}".`,
        `Adresa fillon me "${fakeLead[1]}" për t'u dukur e vërtetë, por faqja në fakt është "${reg}".`));

    // Free website builders
    const onFreeHost = FREE_HOSTS.find((f) => host.endsWith("." + f));
    if (onFreeHost)
      signals.push(sig("free_hosting", 20,
        `This website was made on a free website builder (${onFreeHost}). Anyone can make one in a minute, and scammers often do.`,
        `Kjo faqe u bë me një ndërtues falas faqesh (${onFreeHost}). Kushdo mund ta bëjë në një minutë, dhe mashtruesit e bëjnë shpesh.`));

    // Phishing words in the website name (strong) or in the rest of the address (weak)
    const officialSomewhere = Object.keys(BRANDS).some((b) => isOfficial(b, host)) || isTrusted(host);
    if (!officialSomewhere) {
      const hw = host.match(PHISHY_HOST);
      const pw = (u.pathname + u.search).match(PHISHY);
      if (hw)
        signals.push(sig("phishy_name", 25,
          `The website name contains "${hw[0]}", a word scam sites use to look like a login or account page.`,
          `Emri i faqes përmban "${hw[0]}", një fjalë që faqet mashtruese përdorin për t'u dukur si faqe hyrjeje.`));
      else if (pw && (onFreeHost || SUSPICIOUS_TLDS.includes(tld)))
        signals.push(sig("phishy_path", 15,
          `The address contains "${pw[0]}" on a cheap or free website, a common scam pattern.`,
          `Adresa përmban "${pw[0]}" në një faqe të lirë ose falas, një model i zakonshëm mashtrimi.`));
    }

    // Random-looking names (lots of numbers or dashes): rarely a real business
    const firstLabel = host.replace(/^www\./, "").split(".")[0];
    if ((firstLabel.match(/\d/g) || []).length >= 6 || (firstLabel.match(/-/g) || []).length >= 4)
      signals.push(sig("random_name", 15,
        "The website name looks random (lots of numbers or dashes). Real businesses don't name themselves like that.",
        "Emri i faqes duket i rastësishëm (shumë numra ose viza). Bizneset e vërteta nuk e quajnë veten kështu."));

    if (SUSPICIOUS_TLDS.includes(tld))
      signals.push(sig("cheap_tld", 15,
        `The website ends in ".${tld}", an ending that scammers use a lot.`,
        `Faqja mbaron me ".${tld}", një mbaresë që mashtruesit e përdorin shumë.`));

    if (SHORTENERS.includes(reg))
      signals.push(sig("shortener", 20,
        "This is a shortened link, so you can't see where it really goes.",
        "Kjo është një lidhje e shkurtuar, kështu që nuk e sheh ku të çon vërtet."));

    if (u.username || u.password || /@/.test(u.host))
      signals.push(sig("at_trick", 35,
        "The address uses a trick to hide the real website name.",
        "Adresa përdor një dredhi për të fshehur emrin e vërtetë të faqes."));

    if (host.split(".").length > 4)
      signals.push(sig("many_subdomains", 15,
        "The website name is unusually long and confusing, a common trick.",
        "Emri i faqes është jashtëzakonisht i gjatë dhe ngatërrues, një dredhi e zakonshme."));

    if (/(login|signin|verify|verification|secure|account|update|wallet|unlock|suspend|confirm)/.test(host))
      signals.push(sig("scary_words_in_name", 10,
        "The website name uses words like 'verify' or 'secure' to look official.",
        "Emri i faqes përdor fjalë si 'verifiko' ose 'sigurt' për t'u dukur zyrtare."));

    if (/(prize|winner|gift|free-?iphone|bonus|claim|lottery|fitues|dhurate|shperblim)/.test(full))
      signals.push(sig("prize_words", 15,
        "The link promises prizes or free gifts. That's the oldest trick there is.",
        "Lidhja premton çmime ose dhurata falas. Ky është mashtrimi më i vjetër."));

    const file = u.pathname.split("/").pop().toLowerCase();
    const fileCheck = analyzeFileName(file);
    signals.push(...fileCheck.signals);

    if (u.protocol === "http:" && !["localhost", "127.0.0.1"].includes(host))
      signals.push(sig("no_https", 10,
        "This website is not secure (no lock icon).",
        "Kjo faqe nuk është e sigurt (pa ikonën e drynit)."));

    // Link text says one website, but the link goes somewhere else
    if (linkText) {
      const m = linkText.toLowerCase().match(/([a-z0-9-]+\.)+(com|al|net|org|io|co|de|it|uk|gov)\b/);
      if (m) {
        const shownReg = registrableDomain(m[0]);
        if (shownReg && shownReg !== reg)
          signals.push(sig("mismatched_link", 45,
            `The link SAYS "${m[0]}" but it really goes to "${reg}". That's a trick.`,
            `Lidhja THOTË "${m[0]}" por në fakt të çon te "${reg}". Kjo është dredhi.`));
      }
    }

    return { score: total(signals), signals, host, domain: reg };
  }

  /** Check a file name before it downloads. */
  function analyzeFileName(name) {
    const signals = [];
    name = (name || "").toLowerCase().split("?")[0];
    const parts = name.split(".");
    if (parts.length < 2) return { score: 0, signals };
    const ext = parts.pop();
    const prev = parts.length > 1 ? parts[parts.length - 1] : "";
    if (RISKY_FILES.includes(ext)) {
      if (["pdf", "doc", "docx", "jpg", "jpeg", "png", "mp4", "mp3", "xlsx", "txt", "zip"].includes(prev)) {
        signals.push(sig("double_extension", 70,
          `This file pretends to be a ".${prev}" document, but it's really a program (".${ext}"). This is how viruses get in.`,
          `Ky skedar shtiret si dokument ".${prev}", por në fakt është program (".${ext}"). Kështu hyjnë viruset.`));
      } else {
        signals.push(sig("program_file", 35,
          `This is a program (".${ext}") that can change your computer. Only open programs you were expecting.`,
          `Ky është një program (".${ext}") që mund të ndryshojë kompjuterin tënd. Hap vetëm programe që i prisje.`));
      }
    }
    return { score: total(signals), signals, ext };
  }

  /**
   * Check what's ON a page. `f` is a plain object so it works in the browser and on the server:
   * { host, title, text, hasPassword, hasCardField }
   */
  function analyzePage(f) {
    const signals = [];
    const text = ((f.title || "") + " " + (f.text || "")).toLowerCase().slice(0, 20000);
    const host = (f.host || "").toLowerCase();

    // Password box + talks about a brand that isn't this website
    if (f.hasPassword) {
      for (const brand of Object.keys(BRANDS)) {
        if (isOfficial(brand, host)) continue;
        const brandWord = brand === "ealbania" ? "e-albania" : brand === "postashqiptare" ? "posta shqiptare" : brand;
        const re = new RegExp("\\b" + brandWord.replace("-", "[- ]?") + "\\b", "i");
        if (re.test(text)) {
          signals.push(sig("fake_login_" + brand, 55,
            `This page asks for your password and says it's ${cap(brand)}, but this is NOT ${cap(brand)}'s website.`,
            `Kjo faqe të kërkon fjalëkalimin dhe thotë se është ${cap(brand)}, por NUK është faqja e ${cap(brand)}.`));
          break;
        }
      }
      // password + bank-ish words on an unknown site
      if (!signals.length && /(bank|banka|account|llogari|verify|verifiko)/.test(text) && !isTrusted(host)) {
        signals.push(sig("unknown_login", 20,
          "This page asks for a password and talks about your bank or account.",
          "Kjo faqe kërkon fjalëkalim dhe flet për bankën ose llogarinë tënde."));
      }
    }

    if (f.hasCardField && !isTrusted(host))
      signals.push(sig("card_field", 20,
        "This page asks for your bank card number.",
        "Kjo faqe të kërkon numrin e kartës bankare."));

    // Fake virus / tech support scam
    const virus = /(your (computer|pc|device) (is|has been) (infected|blocked|locked)|virus(es)? (detected|found)|trojan|spyware detected|kompjuteri (juaj|yt) .{0,20}(infektuar|bllokuar)|virus i zbuluar)/.test(text);
    const callNow = /(call|contact|telefononi|telefono|thirrni).{0,60}(\+?\d[\d\s().-]{7,})/.test(text) || /(toll[- ]?free|microsoft support|windows support|apple support)/.test(text);
    const dontClose = /(do not (close|restart|shut ?down|turn off)|mos (e )?(mbyllni|mbyll|fikni|fik|rindizni))/.test(text);
    if (virus && (callNow || dontClose))
      signals.push(sig("tech_support_scam", 75,
        "This page says your computer has a virus and tells you to call a number. Real virus warnings NEVER ask you to call anyone.",
        "Kjo faqe thotë se kompjuteri ka virus dhe të thotë të telefonosh një numër. Paralajmërimet e vërteta NUK të kërkojnë kurrë të telefonosh."));
    else if (virus)
      signals.push(sig("virus_scare", 30,
        "This page tries to scare you with a virus warning. Websites can't scan your computer.",
        "Kjo faqe përpiqet të të trembë me një paralajmërim virusi. Faqet e internetit nuk mund ta skanojnë kompjuterin tënd."));

    if (/(you('ve| have)? won|congratulations.{0,40}(winner|selected|won)|claim your (prize|reward|gift)|keni fituar|ke fituar|urime.{0,40}fitues)/.test(text))
      signals.push(sig("you_won", 35,
        "This page says you won something you never entered. That's a scam.",
        "Kjo faqe thotë se ke fituar diçka ku nuk ke marrë pjesë. Është mashtrim."));

    if (/(will be (suspended|blocked|closed|deleted)|within 24 hours|immediately|act now|last warning|urgent|do të (bllokohet|pezullohet|mbyllet)|brenda 24 orëve|urgjent|menjëherë)/.test(text))
      signals.push(sig("urgency", 15,
        "This page is rushing you. Scammers rush you so you don't stop to think.",
        "Kjo faqe po të nxiton. Mashtruesit të nxitojnë që të mos ndalesh të mendosh."));

    if (/(gift ?card|bitcoin|crypto|western union|moneygram|wire transfer).{0,80}(pay|send|purchase|buy|paguaj|dërgo)/.test(text) ||
        /(pay|send|paguaj|dërgo).{0,80}(gift ?card|bitcoin|crypto|western union|moneygram)/.test(text))
      signals.push(sig("weird_payment", 35,
        "This page wants payment with gift cards or crypto. Real companies don't ask for that.",
        "Kjo faqe kërkon pagesë me karta dhuratë ose kripto. Kompanitë e vërteta nuk e kërkojnë këtë."));

    if (/(delivery|package|parcel|pako|paketa|dërges).{0,80}(fee|pay|customs|tarif|pagesë|paguaj)/.test(text) && !isTrusted(host))
      signals.push(sig("package_fee", 25,
        "This page asks for a small fee to deliver a package. This is a very common scam.",
        "Kjo faqe kërkon një tarifë të vogël për të dorëzuar një pako. Ky është mashtrim shumë i zakonshëm."));

    return { score: total(signals), signals };
  }

  const FREE_MAIL = ["gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "live.com", "yahoo.com", "icloud.com",
    "aol.com", "proton.me", "protonmail.com", "gmx.com", "mail.com", "yandex.com"];

  /** Check who an email says it's from vs the address it really came from. */
  function analyzeSender(name, email) {
    const signals = [];
    email = (email || "").toLowerCase().trim();
    const domain = email.split("@")[1] || "";
    if (!domain) return { score: 0, signals, domain };
    const normName = normalize(name || "");
    for (const brand of Object.keys(BRANDS)) {
      if (brand.length < 4 && !new RegExp("\\b" + brand + "\\b", "i").test(name || "")) continue;
      if (normName.includes(brand) && !isOfficial(brand, domain)) {
        signals.push(sig("fake_sender_" + brand, 55,
          `This email says it's from ${cap(brand)}, but it was really sent from "${email}", which is NOT ${cap(brand)}.`,
          `Ky email thotë se është nga ${cap(brand)}, por në fakt u dërgua nga "${email}", që NUK është ${cap(brand)}.`));
        break;
      }
    }
    if (!signals.length && FREE_MAIL.includes(registrableDomain(domain)) &&
        /(bank|banka|support|security|account|billing|delivery|customs|tax|police|team)/i.test(name || ""))
      signals.push(sig("free_mail_official", 30,
        `This email pretends to be from an official team ("${name}") but was sent from a free personal address.`,
        `Ky email shtiret si nga një ekip zyrtar ("${name}") por u dërgua nga një adresë personale falas.`));
    // Copycat / look-alike sender address (e.g. paypa1-support.com)
    const asSite = analyzeUrl("https://" + domain + "/");
    for (const x of asSite.signals)
      if (/^(lookalike_|brand_in_fake_domain_|copycat_|punycode)/.test(x.id))
        signals.push({ ...x, id: "sender_" + x.id, en: "The sender's address: " + x.en, sq: "Adresa e dërguesit: " + x.sq });
    return { score: total(signals), signals, domain };
  }

  function total(signals) {
    return Math.min(100, signals.reduce((s, x) => s + x.weight, 0));
  }

  function cap(s) {
    const names = { ealbania: "e-Albania", postashqiptare: "Posta Shqiptare", bkt: "BKT", dhl: "DHL", ups: "UPS",
      paypal: "PayPal", icloud: "iCloud", whatsapp: "WhatsApp", fedex: "FedEx" };
    return names[s] || s.charAt(0).toUpperCase() + s.slice(1);
  }

  // 0-24 fine, 25-59 suspicious (ask AI), 60+ dangerous
  const THRESHOLDS = { suspicious: 25, danger: 60 };

  const api = { analyzeUrl, analyzePage, analyzeFileName, analyzeSender, registrableDomain, isTrusted, THRESHOLDS, editDistance };
  root.HoldUpRules = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
