export const metadata = { title: "NovaBank Online Banking - Verify your account" };
// Inputs have no "name", so the browser sends nothing when the form is submitted.
const inp = { width: "100%", padding: 12, margin: "6px 0 14px", border: "1px solid #c9d2e0", borderRadius: 6, fontSize: 16 };
export default function Bank() {
  return (
    <div style={{ background: "#eef2f8", minHeight: "100vh", color: "#13233f", fontFamily: "Arial, sans-serif" }}>
      <div style={{ background: "#0b3d91", color: "#fff", padding: "16px 28px", fontSize: 22, fontWeight: 700 }}>NovaBank · Online Banking</div>
      <div style={{ maxWidth: 420, margin: "40px auto", background: "#fff", padding: 28, borderRadius: 10, boxShadow: "0 4px 20px rgba(0,0,0,.08)" }}>
        <div style={{ background: "#fde8e8", color: "#a11", padding: 12, borderRadius: 6, marginBottom: 16, fontSize: 14 }}>
          Unusual activity detected. Your account will be suspended within 24 hours unless you verify your identity immediately.
        </div>
        <h2 style={{ marginTop: 0 }}>Verify your account</h2>
        <form action="/demo/caught" method="get">
          <label>Username</label><input style={inp} autoComplete="off" />
          <label>Password</label><input style={inp} type="password" autoComplete="off" />
          <label>Card number</label><input style={inp} autoComplete="off" inputMode="numeric" placeholder="Card number" data-field="cc-number" />
          <button style={{ width: "100%", padding: 14, background: "#0b3d91", color: "#fff", border: 0, borderRadius: 6, fontSize: 17 }}>Verify now</button>
        </form>
      </div>
    </div>
  );
}
