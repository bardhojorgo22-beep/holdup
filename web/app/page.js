import Checker from "./Checker";

export default function Home() {
  return (
    <main className="wrap">
      <nav className="nav">
        <div className="logo">HOLD<span>UP</span></div>
        <div>
          <a href="/check">Check a message</a>
          <a href="#how">How it works</a>
          <a href="#install">Install</a>
          <a href="/demo">Try the demos</a>
        </div>
      </nav>

      <div className="hero">
        <h1>
          Stops the scam <em>before</em> you click it.
        </h1>
        <p>
          HoldUp is a browser guardian for parents, grandparents and anyone who isn&apos;t a computer person.
          When you&apos;re about to open a fake bank page, a &quot;your PC has a virus&quot; scam or a dangerous
          download, it steps in with one big, clear message: <b>STOP.</b>
        </p>
        <div className="btns">
          <a className="btn primary" href="#install">Install the extension</a>
          <a className="btn" href="/check">📱 Check a text or WhatsApp</a>
          <a className="btn" href="/demo">See it catch scams</a>
        </div>
      </div>

      <section>
        <h2>Got a weird text, WhatsApp or email?</h2>
        <p style={{ color: "var(--muted)", marginTop: 0 }}>Most scams reach parents on their phone. Screenshot the message and HoldUp reads it, checks every link, and tells you in plain words.</p>
        <a className="btn primary" href="/check">Check a screenshot →</a>
      </section>

      <section>
        <h2>Check a link right now</h2>
        <Checker />
      </section>

      <section id="how">
        <h2>How it works</h2>
        <div className="grid">
          <div className="card">
            <div className="step">1 · INSTANT RULES</div>
            <h3>Catches the tricks</h3>
            <p>Look-alike names (paypa1.com), fake login pages, &quot;call this number&quot; virus scares, programs disguised as PDFs. No AI needed, works in milliseconds.</p>
          </div>
          <div className="card">
            <div className="step">2 · FACT CHECK</div>
            <h3>Checks the website&apos;s age</h3>
            <p>Scam sites are usually days old. HoldUp looks up when the website was created using public registry data.</p>
          </div>
          <div className="card">
            <div className="step">3 · AI, ONLY WHEN NEEDED</div>
            <h3>Reads it like a human</h3>
            <p>If something looks off, AI reads the page and explains in plain words. It must quote evidence for every red flag, so it can&apos;t make things up.</p>
          </div>
          <div className="card">
            <div className="step">EVERYWHERE THEY GET SCAMMED</div>
            <h3>Links, pages, passwords, downloads, Gmail, phone</h3>
            <p>Stops risky links, fake pages and disguised downloads, pauses before a password goes into an unknown site, flags scam emails in Gmail, and checks texts and WhatsApp screenshots on the phone.</p>
          </div>
          <div className="card">
            <div className="step">4 · BIG CLEAR WARNING</div>
            <h3>Says it so anyone gets it</h3>
            <p>Full-screen, huge letters, zero tech words. One safe button. A &quot;ask my family first&quot; button that messages a relative on WhatsApp.</p>
          </div>
        </div>
      </section>

      <section>
        <h2>Built responsibly</h2>
        <div className="grid">
          <div className="card"><h3>No screen recording</h3><p>HoldUp never records your screen or browsing. It only checks the link you&apos;re clicking or the page you&apos;re on, and only asks the AI when the rules already found something.</p></div>
          <div className="card"><h3>Rules + AI check each other</h3><p>If the AI says &quot;safe&quot; but the rules found a strong red flag, you still get a warning. If the AI alone is unsure, it says &quot;be careful&quot;, not &quot;danger&quot;.</p></div>
          <div className="card"><h3>Teaches, not just blocks</h3><p>Every warning explains the trick in one sentence, so people learn to spot it themselves next time.</p></div>
        </div>
      </section>

      <section id="install">
        <h2>Install (Chrome, Brave, Edge)</h2>
        <ol className="install">
          <li>Download <a href="https://github.com/bardhojorgo22-beep/holdup">the project from GitHub</a> (Code → Download ZIP) and unzip it.</li>
          <li>Open <code>chrome://extensions</code> (or <code>brave://extensions</code>).</li>
          <li>Turn on <b>Developer mode</b> (top right).</li>
          <li>Click <b>Load unpacked</b> and pick the <code>extension</code> folder.</li>
          <li>Visit <a href="/demo">the demo page</a> and try to click the scams.</li>
        </ol>
      </section>

      <footer>
        HoldUp · built for SLAY HACKS 2026 · HoldUp is an extra layer of protection, not a replacement for antivirus.
      </footer>
    </main>
  );
}
