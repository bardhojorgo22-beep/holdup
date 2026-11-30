export const metadata = { title: "KargoNet - Pako juaj është në pritje" };
const inp = { width: "100%", padding: 12, margin: "6px 0 12px", borderRadius: 6, border: "1px solid #ccc", fontSize: 16 };
export default function Package() {
  return (
    <div style={{ background: "#f4f4f4", minHeight: "100vh", fontFamily: "Arial, sans-serif", color: "#222" }}>
      <div style={{ background: "#d92b2b", color: "#fff", padding: "16px 28px", fontSize: 22, fontWeight: 700 }}>KargoNet 📦</div>
      <div style={{ maxWidth: 480, margin: "40px auto", background: "#fff", padding: 28, borderRadius: 10 }}>
        <h2 style={{ marginTop: 0 }}>Pako juaj është në pritje</h2>
        <p>Dërgesa juaj nuk mund të dorëzohet sepse ka një tarifë doganore të papaguar. Paguani €1.99 brenda 24 orëve, përndryshe pako do të kthehet.</p>
        <form action="/demo/caught" method="get">
          <label>Numri i kartës</label><input style={inp} autoComplete="off" placeholder="Numri i kartës" />
          <label>CVV</label><input style={inp} autoComplete="off" placeholder="CVV" />
          <button style={{ width: "100%", padding: 14, background: "#d92b2b", color: "#fff", border: 0, borderRadius: 6, fontSize: 17 }}>Paguaj tani</button>
        </form>
      </div>
    </div>
  );
}
