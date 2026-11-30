# ✋ HoldUp: stops scams before you click

**A browser guardian for parents, grandparents and anyone who isn't a computer person.**
When someone is about to open a fake bank page, a "your PC has a virus, call this number" scam,
or a program disguised as a PDF, HoldUp steps in with one huge, clear message: **STOP.**

Built solo for **SLAY HACKS 2026**.

## The problem
Antivirus catches harmful *files*. It doesn't catch the *trick*: a fake login page, a fake
virus pop-up telling you to call "support", a "you won a phone, just pay shipping" page.
Older and non-technical people lose money and accounts to these every day, and the warnings
that do exist are small, technical, and easy to click past.

## How it works
1. **Instant safety rules (no AI):** look-alike names (`paypa1.com`), copycats of popular sites one or two letters off
   (`1377x.is`, `faceboook.com`, `googIe.com`), a link that *says* one site but goes
   to another, fake login pages for brands on the wrong website, "call this number" virus scares,
   prize/package-fee scams, programs disguised as documents (`Invoice.pdf.exe`).
2. **Fact check:** looks up how old the website is (public RDAP registry). Scam sites are usually days old.
3. **AI, only when needed:** if the rules find something, Gemini reads the page text and explains the trick in
   plain words. **Every red flag must quote evidence** from the page, so it can't invent reasons.
4. **Big clear warning:** full-screen, huge letters, one safe button, an "ask my family first" WhatsApp button,
   and a two-step "continue anyway" for people who really know what they're doing.

For links, HoldUp reads the target page's text **before it opens**, without running it.

**Password guard:** the first time you start typing a password on a website that isn't well known, HoldUp
pauses the keystroke, checks the page (including what it *looks* like: a page copying a bank's design on the
wrong website is caught even if the text is clean) and only then lets you type.

**Gmail guard:** when you open an email in Gmail, HoldUp checks who really sent it (a "PayPal" email from a Gmail
address, a look-alike sender), its links and its wording. Scam emails get a big warning bar on top and their links are
blocked. Every email is checked by the safety rules on your computer; only emails that already look suspicious are sent
to the AI, so normal emails never leave your computer.

**Phone scams (`/check`):** works as an installable app: on Android, add it to the home screen and share any screenshot
or message to HoldUp straight from WhatsApp, Messages or the Gallery. most scams reach parents by text, WhatsApp or email on their phone, where no extension
can help. Upload a screenshot: vision AI reads the message and lists every link, and **every link is then checked by
the same safety rules + website-age lookup**. If a link is dangerous, the message is marked dangerous even if the AI missed it.

**Explains and teaches:**
- **Read it to me:** every warning can read itself aloud.
- **Scam X-ray ("Show me the tricks"):** highlights the exact lies on the real page with numbered red labels
  (the AI must copy its evidence word-for-word, which is what makes this possible).
- **Spot the Scam (`/practice`):** a 10-round game with real-looking texts, emails and pop-ups; afterwards the AI
  writes new rounds (made-up brands only) so practice never runs out.
- **Family report:** one tap sends a relative a WhatsApp summary of what HoldUp stopped this week. The history is
  kept only on the computer.
- **Right-click "Is this link safe?"** to check anything on purpose.

## Tested on real scams

On 30 Nov 2026 we tested HoldUp against **live phishing sites** (OpenPhish feed) and **popular websites** (Chrome UX
Report top-1000). The extension as shipped caught **48 of 50** live phishing sites, with **0 STOP screens on ordinary
websites**. The full check (address, page, website age, AI) flagged all 50. Before this test the rules caught only 4% of
real phishing addresses; what the data showed is now built in. Details and limits: [`eval/`](eval/README.md).

## Responsible AI
- **No screen recording, no browsing history.** Only the link being clicked / the page being viewed is checked,
  and the AI is only called when the rules already found something. A screenshot of the page is taken only in
  that case or right before a password is typed on an unknown site, is shrunk, sent once, and never stored.
- **Uploaded screenshots aren't saved.** They're used for one check and discarded.
- **Rules and AI check each other.** If the AI says "safe" but a strong rule fired, the user still gets a warning.
  Facts the AI can't see from the page (a copycat address, a link that lies about where it goes, a website that
  doesn't exist) can never be overruled by the AI.
  If only the AI is worried and it's not confident, it says "be careful", not "danger".
- **It explains, so people learn.** Every warning names the trick in one sentence.
- **Limitations:** it's a safety layer, not antivirus. It can miss scams with no text clues and can occasionally
  warn on a real site (the user can continue). Website-age lookups depend on public registry data.

## Project structure
```
extension/   Chrome/Brave/Edge extension (Manifest V3)
  content.js     checks links before they open + pages when they load (in the background), password guard, the warning
  gmail.js       Gmail guard
  background.js  talks to the backend, guards downloads, settings
  rules.js       safety rules (copied from web/lib/heuristics.cjs)
web/         Next.js site + API (deploy to Vercel)
  app/api/analyze   rules + website age + Gemini, combined into one verdict
  app/demo          harmless fake scam pages for testing
```

## Run it
### Backend (Vercel)
1. Get a free Gemini API key at https://aistudio.google.com/apikey
2. Import this repo in Vercel, set **Root Directory = `web`**, add env var `GEMINI_API_KEY`.
3. Deploy.

Local: `cd web && cp .env.example .env.local` (add the key), `npm install`, `npm run dev`.

### Extension
1. Open `chrome://extensions` (or `brave://extensions`), turn on **Developer mode**.
2. **Load unpacked** → pick the `extension` folder.
3. Click the HoldUp icon → *Advanced* → set the backend address to your Vercel URL.
4. Open `<your-vercel-url>/demo` and try clicking the scams.

## Tech
Gemini (structured JSON output) · Next.js on Vercel · Chrome Extension Manifest V3 · RDAP domain registry.

## Demo pages
All demo pages use made-up brands, show a yellow "DEMO" bar, send nothing anywhere, and are hidden from search engines.
