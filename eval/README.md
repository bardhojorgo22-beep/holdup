# HoldUp evaluation (30 Nov 2026)

Tested against **live phishing sites** and **popular normal websites**. Full numbers: `results-2026-11-30.json`.

| Test | Phishing caught | Normal sites warned |
|---|---|---|
| Safety rules only, web address only (300 + 300) | 81% flagged for a full check | 0% STOP, 2.7% sent for a quiet background check |
| Full check: address + page + website age + AI (50 + 50) | **50 / 50** (49 STOP, 1 "be careful") | 12 / 50: 9 gambling, piracy or adult sites, 3 "be careful", 0 STOP on ordinary sites |
| Extension as shipped, v3.3 (same 100) | 45 / 50 (90%) | 3 / 50, all piracy or adult sites |
| Extension as shipped, v3.4 (same 100) | **48 / 50 (96%)** | 3 / 50, all piracy or adult sites |

**Sources:** OpenPhish public feed (live phishing, 30 Nov 2026) and the Chrome UX Report top-1000 list.
**What we changed because of it:** before this test the rules flagged only 4% of real phishing addresses. Today's
scams mostly live on free website builders with random names and fake "appeal" pages, so we added rules for fake
addresses hidden at the start (`brand.pl-offer.sbs`), free website builders, phishing words, random names and more
cheap endings, plus a background check for every page on a free website builder and every famous name on another
ending (`roblox.mq`). The v3.4 row is computed from the same full-check results: every site the extension now sends
got a warning in the full check.

**Limits:** 2 phishing pages had no clues in the address or text, so the extension never sends them for a full
check (the AI flags them when it reads them). One day's feed; one large campaign (fake "appeal" pages) makes up a third of it; 50 + 50 is a small
sample. Run `node rules_eval.js` with the two lists in `data/` to repeat the rules-only test.
