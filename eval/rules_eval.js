// Rules-only evaluation: no network. Usage: node rules_eval.js
const fs = require("fs");
const R = require("/home/claude/holdup/web/lib/heuristics.cjs");
const zlib = require("zlib");

const phish = fs.readFileSync("data/openphish.txt", "utf8").split("\n").map((s) => s.trim()).filter(Boolean);
const crux = zlib.gunzipSync(fs.readFileSync("data/crux.csv.gz")).toString().split("\n").slice(1)
  .map((l) => l.split(",")).filter((x) => x[1] === "1000").map((x) => x[0]);
const adult = /(porn|xxx|sex|escort|hentai|xvideos|onlyfans|nude|cam4|chaturbate|stripchat|xhamster|redtube|spankbang|listcrawler|bongacams|livejasmin|eporner)/i;
// deterministic shuffle
let seed = 42; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const legitAll = crux.filter((u) => !adult.test(u));
const legit = legitAll.map((u) => [rnd(), u]).sort((a, b) => a[0] - b[0]).slice(0, 300).map((x) => x[1] + "/");
fs.writeFileSync("data/legit_sample.txt", legit.join("\n"));

function run(list) {
  const res = list.map((u) => { const r = R.analyzeUrl(u); return { u, score: r.score, ids: r.signals.map((s) => s.id) }; });
  const danger = res.filter((r) => r.score >= 60).length, caution = res.filter((r) => r.score >= 25 && r.score < 60).length;
  return { n: res.length, danger, caution, flagged: danger + caution, res };
}
const P = run(phish), L = run(legit);
const pct = (a, b) => ((100 * a) / b).toFixed(1) + "%";
console.log(`PHISHING (n=${P.n}): danger ${P.danger} (${pct(P.danger, P.n)}), caution ${P.caution}, any flag ${pct(P.flagged, P.n)}`);
console.log(`LEGIT    (n=${L.n}): danger ${L.danger} (${pct(L.danger, L.n)}), caution ${L.caution}, any flag ${pct(L.flagged, L.n)}`);
const count = (rs) => { const c = {}; rs.forEach((r) => r.ids.forEach((i) => { const k = i.replace(/_[a-z0-9]+$/, (m) => (/^_(paypal|google|apple|microsoft|amazon|facebook|instagram|whatsapp|netflix|dhl|fedex|ups|binance|1337x)$/.test(m) ? "" : m)); c[k] = (c[k] || 0) + 1; })); return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 12); };
console.log("phish signals:", JSON.stringify(count(P.res)));
console.log("legit flagged:", JSON.stringify(L.res.filter((r) => r.score >= 25).map((r) => [r.u, r.score, r.ids.join("+")])));
fs.writeFileSync("data/rules_results.json", JSON.stringify({ P: P.res, L: L.res }));
// missed phishing examples (defanged)
console.log("missed examples:", P.res.filter((r) => r.score < 25).slice(0, 25).map((r) => r.u.replace(/\./g, "[.]")).join("\n"));
