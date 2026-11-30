export const metadata = { title: "KargoNet - Your package is on hold" };
const inp = { width: "100%", padding: 12, margin: "6px 0 12px", borderRadius: 6, border: "1px solid #ccc", fontSize: 16 };
export default function Package() {
  return (
    <div style={{ background: "#f4f4f4", minHeight: "100vh", fontFamily: "Arial, sans-serif", color: "#222" }}>
      <div style={{ background: "#d92b2b", color: "#fff", padding: "16px 28px", fontSize: 22, fontWeight: 700 }}>KargoNet 📦</div>
      <div style={{ maxWidth: 480, margin: "40px auto", background: "#fff", padding: 28, borderRadius: 10 }}>
        <h2 style={{ marginTop: 0 }}>Your package is on hold</h2>
        <p>We could not deliver your parcel because of an unpaid customs fee. Pay €1.99 within 24 hours or the package will be returned to the sender.</p>
        <form action="/demo/caught" method="get">
          <label>Card number</label><input style={inp} autoComplete="off" placeholder="Card number" />
          <label>CVV</label><input style={inp} autoComplete="off" placeholder="CVV" />
          <button style={{ width: "100%", padding: 14, background: "#d92b2b", color: "#fff", border: 0, borderRadius: 6, fontSize: 17 }}>Pay now</button>
        </form>
      </div>
    </div>
  );
}
