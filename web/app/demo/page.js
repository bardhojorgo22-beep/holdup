export const metadata = { title: "HoldUp demo scenarios" };

const box = { background: "#161a23", border: "1px solid #262c3a", borderRadius: 16, padding: 22, marginBottom: 14 };
const a = { color: "#7cb4ff", fontSize: 20, fontWeight: 700 };

export default function Demo() {
  return (
    <main className="wrap" style={{ paddingBottom: 80 }}>
      <nav className="nav"><a href="/" className="logo" style={{ textDecoration: "none", color: "#fff", marginLeft: 0, fontSize: 24 }}>HOLD<span>UP</span></a></nav>
      <h1 style={{ fontSize: 44, margin: "10px 0" }}>Demo scenarios</h1>
      <p style={{ color: "#9aa3b5" }}>
        Install the HoldUp extension, then click the links below like a normal person would.
        Every page here is fake and harmless, made only to test HoldUp.
      </p>

      <h2>Links that get stopped before they open</h2>
      <div style={box}>
        <p>Email from &quot;your bank&quot;: Please confirm your details at <a style={a} href="https://novabank-login-verify.top/secure/confirm">www.novabank.com</a></p>
        <small style={{ color: "#9aa3b5" }}>The link text shows one address but goes somewhere else.</small>
      </div>
      <div style={box}>
        <p>Message: Your payment is on hold, log in here: <a style={a} href="https://paypa1-secure-login.com/verify">paypa1-secure-login.com</a></p>
        <small style={{ color: "#9aa3b5" }}>Look-alike name: a number 1 instead of the letter l.</small>
      </div>
      <div style={box}>
        <p>Your invoice is attached: <a style={a} href="/demo-files/Invoice_2026.pdf.exe" download>Invoice_2026.pdf</a></p>
        <small style={{ color: "#9aa3b5" }}>A program pretending to be a PDF. (The file is plain harmless text.)</small>
      </div>

      <h2>Pages that get caught when they open</h2>
      <div style={box}><a style={a} href="/demo/bank">Open: fake bank login</a></div>
      <div style={box}><a style={a} href="/demo/virus">Open: fake virus warning</a></div>
      <div style={box}><a style={a} href="/demo/prize">Open: fake prize giveaway</a></div>
      <div style={box}><a style={a} href="/demo/package">Open: fake package delivery fee</a></div>

      <h2>The password guard</h2>
      <div style={box}>
        <a style={a} href="/demo/login">Open: a calm-looking bank login</a>
        <p style={{ color: "#9aa3b5", margin: "8px 0 0" }}>Nothing scary on this page, so HoldUp lets it open. Now start typing a password…</p>
      </div>

      <h2>Scams on your phone</h2>
      <div style={box}><a style={a} href="/check">Check a screenshot of a text, WhatsApp or email</a></div>

      <h2>Normal links (should NOT be stopped)</h2>
      <div style={box}><a style={a} href="https://en.wikipedia.org/wiki/Phishing">Wikipedia article</a> · <a style={a} href="https://www.google.com">Google</a></div>
    </main>
  );
}
