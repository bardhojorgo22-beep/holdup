import "./demo.css";
export const metadata = { robots: { index: false, follow: false } };
export default function DemoLayout({ children }) {
  return <div className="demo-ribbon">{children}</div>;
}
