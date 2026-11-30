export const metadata = { title: "Congratulations! You have been selected" };
const inp = { width: "100%", padding: 12, margin: "6px 0 12px", borderRadius: 8, border: "1px solid #ccc", fontSize: 16 };
export default function Prize() {
  return (
    <div style={{ background: "linear-gradient(#ffe7a3,#ffb84d)", minHeight: "100vh", fontFamily: "Arial, sans-serif", color: "#3a2300", padding: "40px 20px" }}>
      <div style={{ maxWidth: 520, margin: "0 auto", background: "#fff", borderRadius: 16, padding: 28, textAlign: "center" }}>
        <div style={{ fontSize: 70 }}>🎁</div>
        <h1>Congratulations! You&apos;ve won a brand-new smartphone!</h1>
        <p>You are our lucky visitor of the day. Claim your prize now, only 3 left! Just pay €1.99 shipping.</p>
        <form action="/demo/caught" method="get" style={{ textAlign: "left" }}>
          <label>Full name</label><input style={inp} autoComplete="off" />
          <label>Card number</label><input style={inp} autoComplete="off" placeholder="Card number" />
          <label>CVV</label><input style={inp} autoComplete="off" placeholder="CVV" />
          <button style={{ width: "100%", padding: 14, background: "#e8590c", color: "#fff", border: 0, borderRadius: 8, fontSize: 18, fontWeight: 700 }}>Claim my prize</button>
        </form>
      </div>
    </div>
  );
}
