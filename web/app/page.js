import Checker from "./Checker";

const FEATURES = [
  { icon: "🔗", title: "Stops bad links", text: "Fake bank links, look-alike addresses (paypa1.com), copycats of popular sites one letter off. Stopped before they open." },
  { icon: "🔒", title: "Guards your password", text: "The first time you type a password on an unknown site, HoldUp pauses before a single letter is sent and checks the page." },
  { icon: "📧", title: "Flags scam emails in Gmail", text: "A \"PayPal\" email sent from a Gmail address? A big red bar on top, and its links are blocked." },
  { icon: "📱", title: "Checks texts and WhatsApps", text: "Screenshot a weird message, or share it straight to HoldUp on Android. It reads it and checks every link." },
  { icon: "💾", title: "Blocks disguised downloads", text: "A \"PDF\" that is really a program (Invoice.pdf.exe) never reaches your computer." },
  { icon: "🔍", title: "Shows you the trick", text: "One tap highlights the exact lies on the page with numbered labels, and can read the warning out loud." },
];

export default function Home() {
  return (
    <main className="wrap">
      <nav className="nav">
        <div className="logo">HOLD<span>UP</span></div>
        <div>
          <a href="/practice">Spot the Scam</a>
          <a href="/check">Check a message</a>
          <a href="/demo">Demos</a>
        </div>
      </nav>

      <div className="hero2">
        <div>
          <h1>
            Stops the scam <em>before</em> you click it.
          </h1>
          <p>
            HoldUp is a guardian for parents, grandparents and anyone who isn&apos;t a computer person. Fake bank pages,
            &quot;your PC has a virus&quot; pop-ups, scam emails and texts: it steps in at the exact moment, with one big,
            clear message.
          </p>
          <div className="btns">
            <a className="btn primary" href="#install">Get the extension</a>
            <a className="btn" href="/practice">🎓 Play Spot the Scam</a>
          </div>
          <div className="stats">
            <div><b>96%</b><span>of live phishing caught*</span></div>
            <div><b>50/50</b><span>flagged by the full check*</span></div>
            <div><b>~1.5s</b><span>AI check</span></div>
          </div>
        </div>
        <div className="mock" aria-label="Example of the HoldUp warning screen">
          <div className="mockbar"><span /><span /><span /><div className="mockurl">novabank-login-verify.top</div></div>
          <div className="mockstop">
            <div className="mockhand">✋</div>
            <div className="mocktitle">STOP! DO NOT CONTINUE.</div>
            <div className="mocksub">This page is pretending to be your bank to steal your password.</div>
            <div className="mockwhy">
              <div>• The link said novabank.com but goes to novabank-login-verify.top</div>
              <div>• This website didn&apos;t exist until 3 days ago</div>
            </div>
            <div className="mockbtn">TAKE ME TO SAFETY</div>
            <div className="mocktools"><span>🔊 Read it to me</span><span>🔍 Show me the tricks</span></div>
          </div>
        </div>
      </div>

      <section>
        <div className="grid">
          {FEATURES.map((f) => (
            <div className="card" key={f.title}>
              <div style={{ fontSize: 34 }}>{f.icon}</div>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2>Got a weird text, WhatsApp or email?</h2>
        <p style={{ color: "var(--muted)", marginTop: 0 }}>Most scams reach parents on their phone. Screenshot the message and HoldUp reads it, checks every link, and tells you in plain words.</p>
        <a className="btn primary" href="/check">📱 Check a screenshot</a>
      </section>

      <section>
        <h2>🎓 Practice makes scam-proof</h2>
        <p style={{ color: "var(--muted)", marginTop: 0 }}>
          A 3-minute game with real-looking texts, emails and pop-ups. Guess SCAM or SAFE and learn the trick behind each
          one. When you finish, the AI writes new ones so practice never runs out.
        </p>
        <a className="btn primary" href="/practice">Play Spot the Scam</a>
      </section>

      <section>
        <h2>Check a link right now</h2>
        <Checker />
      </section>

      <section id="results">
        <h2>Tested on real, live scams</h2>
        <p style={{ color: "var(--muted)", marginTop: 0 }}>
          On 30 Nov 2026 we ran HoldUp against live phishing sites from the public OpenPhish feed and popular websites from
          Google&apos;s Chrome UX Report top-1000 list.
        </p>
        <div className="tablewrap">
          <table className="results">
            <thead><tr><th>Test</th><th>Phishing caught</th><th>Normal sites warned</th></tr></thead>
            <tbody>
              <tr><td>Full check: address, page, website age, AI (50 + 50 sites)</td><td><b>50 / 50</b></td><td>12 / 50: 9 gambling, piracy or adult sites; 0 STOPs on ordinary sites</td></tr>
              <tr><td>The extension as you install it (same 100)</td><td><b>48 / 50 (96%)</b></td><td>3 / 50, all piracy or adult sites</td></tr>
              <tr><td>Safety rules alone, address only (300 + 300)</td><td>81% sent for a full check</td><td>0 STOPs; 2.7% get a quiet background check</td></tr>
            </tbody>
          </table>
        </div>
        <p className="meta" style={{ fontSize: 14 }}>
          *Small sample from one day. Before this test our rules caught only 4% of real phishing addresses; what we learned
          (scams hide on free website builders with random names) is now built in. The 2 misses had no clues in the address
          or text. Method and data: <a href="https://github.com/bardhojorgo22-beep/holdup/tree/main/eval">eval/ on GitHub</a>.
        </p>
      </section>

      <section id="how">
        <h2>How it works</h2>
        <div className="grid">
          <div className="card">
            <div className="step">1 · INSTANT RULES</div>
            <h3>Catches the tricks</h3>
            <p>Look-alike and copycat addresses, links that lie about where they go, fake logins, &quot;call this number&quot; virus scares, disguised programs. Runs on your computer in milliseconds.</p>
          </div>
          <div className="card">
            <div className="step">2 · FACT CHECK</div>
            <h3>Checks the website&apos;s age</h3>
            <p>Scam sites are usually days old, or don&apos;t exist at all. HoldUp asks the official registries when a website was created.</p>
          </div>
          <div className="card">
            <div className="step">3 · AI, ONLY WHEN NEEDED</div>
            <h3>Reads it like a human</h3>
            <p>If something looks off, AI reads the page, message or screenshot and explains it in plain words. It must quote evidence for every red flag.</p>
          </div>
          <div className="card">
            <div className="step">4 · BIG CLEAR WARNING</div>
            <h3>Says it so anyone gets it</h3>
            <p>Full-screen, huge letters, zero tech words, one safe button. It can read itself aloud, show the tricks on the page, or message a relative first.</p>
          </div>
        </div>
      </section>

      <section>
        <h2>Built responsibly</h2>
        <div className="grid">
          <div className="card"><h3>Nothing recorded</h3><p>No screen recording, no browsing history. Normal pages and emails are checked on your computer and never leave it. Only things that already look suspicious go to the AI, once, and nothing is stored.</p></div>
          <div className="card"><h3>Rules + AI check each other</h3><p>Facts the AI can&apos;t see from the page (a copycat address, a website that doesn&apos;t exist) can never be overruled by it. If only the AI is worried and unsure, it says &quot;be careful&quot;, not &quot;danger&quot;.</p></div>
          <div className="card"><h3>Teaches, not just blocks</h3><p>Every warning names the trick, the X-ray shows it on the page, and Spot the Scam trains people to see it themselves.</p></div>
        </div>
      </section>

      <section id="install">
        <h2>Install (Chrome, Brave, Edge)</h2>
        <ol className="install">
          <li>Download <a href="https://github.com/bardhojorgo22-beep/holdup">the project from GitHub</a> (Code → Download ZIP) and unzip it.</li>
          <li>Open <code>chrome://extensions</code> (or <code>brave://extensions</code>).</li>
          <li>Turn on <b>Developer mode</b> (top right).</li>
          <li>Click <b>Load unpacked</b> and pick the <code>extension</code> folder.</li>
          <li>Visit <a href="/demo">the demo page</a> and try to fall for the scams.</li>
        </ol>
      </section>

      <footer>
        HoldUp · built for SLAY HACKS 2026 · an extra layer of protection, not a replacement for antivirus.
      </footer>
    </main>
  );
}
