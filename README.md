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
1. **Instant safety rules (no AI):** look-alike names (`paypa1.com`), a link that *says* one site but goes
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

**Phone scams (`/check`):** most scams reach parents by text, WhatsApp or email on their phone, where no extension
can help. Upload a screenshot: vision AI reads the message and lists every link, and **every link is then checked by
the same safety rules + website-age lookup**. If a link is dangerous, the message is marked dangerous even if the AI missed it.

## Responsible AI
- **No screen recording, no browsing history.** Only the link being clicked / the page being viewed is checked,
  and the AI is only called when the rules already found something. A screenshot of the page is taken only in
  that case or right before a password is typed on an unknown site, is shrunk, sent once, and never stored.
- **Uploaded screenshots aren't saved.** They're used for one check and discarded.
- **Rules and AI check each other.** If the AI says "safe" but a strong rule fired, the user still gets a warning.
  If only the AI is worried and it's not confident, it says "be careful", not "danger".
- **It explains, so people learn.** Every warning names the trick in one sentence.
- **Limitations:** it's a safety layer, not antivirus. It can miss scams with no text clues and can occasionally
  warn on a real site (the user can continue). Website-age lookups depend on public registry data.

## Project structure
```
extension/   Chrome/Brave/Edge extension (Manifest V3)
  content.js     checks links before they open + pages when they load, shows the warning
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
