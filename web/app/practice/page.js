import Game from "./Game";

export const metadata = {
  title: "Spot the Scam: practice with HoldUp",
  description: "A quick game that teaches anyone to spot scam texts, emails and pop-ups.",
};

export default function Practice() {
  return (
    <main className="wrap" style={{ maxWidth: 760, paddingBottom: 60 }}>
      <nav className="nav">
        <a href="/" className="logo" style={{ textDecoration: "none", color: "#fff", marginLeft: 0, fontSize: 24 }}>HOLD<span>UP</span></a>
        <div><a href="/check">Check a message</a><a href="/">Home</a></div>
      </nav>
      <h1 style={{ fontSize: "clamp(34px,7vw,54px)", lineHeight: 1.05, margin: "10px 0 8px", letterSpacing: -1 }}>Spot the Scam</h1>
      <p style={{ color: "var(--muted)", fontSize: 19, marginTop: 0 }}>
        10 real-looking messages. Some are scams, some are normal. Can you tell which? Takes 3 minutes, and it&apos;s the
        best protection there is.
      </p>
      <Game />
    </main>
  );
}
