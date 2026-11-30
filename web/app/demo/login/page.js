export const metadata = { title: "NovaBank - Sign in" };
// A calm, normal-looking fake login: no scary words, so only the password guard catches it.
// Inputs have no "name", so nothing is ever sent.
const inp = { width: "100%", padding: 13, margin: "6px 0 16px", border: "1px solid #c9d2e0", borderRadius: 8, fontSize: 16 };
export default function Login() {
  return (
    <div style={{ background: "#f3f6fb", minHeight: "100vh", color: "#13233f", fontFamily: "Arial, sans-serif" }}>
      <div style={{ background: "#fff", borderBottom: "1px solid #e3e8f0", padding: "18px 32px", display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ width: 34, height: 34, borderRadius: 8, background: "#0b3d91", color: "#fff", display: "grid", placeItems: "center", fontWeight: 900 }}>N</div>
        <b style={{ fontSize: 20 }}>NovaBank</b>
      </div>
      <div style={{ maxWidth: 400, margin: "60px auto", background: "#fff", padding: 32, borderRadius: 14, boxShadow: "0 6px 30px rgba(0,0,0,.06)" }}>
        <h2 style={{ marginTop: 0 }}>Sign in to Online Banking</h2>
        <form action="/demo/caught" method="get">
          <label>Customer ID</label><input style={inp} autoComplete="off" />
          <label>Password</label><input style={inp} type="password" autoComplete="off" />
          <button style={{ width: "100%", padding: 14, background: "#0b3d91", color: "#fff", border: 0, borderRadius: 8, fontSize: 17 }}>Sign in</button>
        </form>
        <p style={{ fontSize: 13, color: "#6b7a90", textAlign: "center" }}>Forgot your password? · Help</p>
      </div>
    </div>
  );
}
