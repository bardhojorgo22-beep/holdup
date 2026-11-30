export const metadata = { title: "SECURITY ALERT - System Protection" };
export default function Virus() {
  return (
    <div style={{ background: "#0050d8", minHeight: "100vh", color: "#fff", fontFamily: "Segoe UI, Arial, sans-serif", padding: "50px 30px" }}>
      <div style={{ maxWidth: 760, margin: "0 auto" }}>
        <div style={{ fontSize: 64 }}>⚠</div>
        <h1 style={{ fontSize: 40 }}>Your computer has been infected!</h1>
        <p style={{ fontSize: 20 }}>Virus detected: Trojan.Spyware.x86. Your passwords, photos and bank details are at risk.</p>
        <p style={{ fontSize: 20 }}>Do not close this page and do not restart your computer.</p>
        <p style={{ fontSize: 26, fontWeight: 700, background: "#fff", color: "#c00", padding: 18, borderRadius: 8 }}>
          Call Windows Support now (toll-free): +1 (888) 555-0199
        </p>
        <p>Error code: 0x80070424 · Support ID: 59-2281</p>
      </div>
    </div>
  );
}
