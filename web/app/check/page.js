import MessageChecker from "./MessageChecker";

export const metadata = {
  title: "HoldUp: is this message a scam?",
  description: "Upload a screenshot of a text, WhatsApp or email. HoldUp tells you in plain words if it's a scam.",
};

export default function CheckPage() {
  return (
    <main className="wrap" style={{ maxWidth: 760, paddingBottom: 60 }}>
      <nav className="nav">
        <a href="/" className="logo" style={{ textDecoration: "none", color: "#fff", marginLeft: 0, fontSize: 24 }}>HOLD<span>UP</span></a>
        <div><a href="/">Home</a><a href="/demo">Demos</a></div>
      </nav>
      <h1 style={{ fontSize: "clamp(34px,7vw,54px)", lineHeight: 1.05, margin: "10px 0 12px", letterSpacing: -1 }}>
        Got a weird message?
      </h1>
      <p style={{ color: "var(--muted)", fontSize: 20, marginTop: 0 }}>
        Take a screenshot of the text, WhatsApp or email and put it here. HoldUp will tell you if it&apos;s a scam,
        in plain words.
      </p>
      <MessageChecker />
    </main>
  );
}
