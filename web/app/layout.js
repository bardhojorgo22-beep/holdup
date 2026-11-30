import "./globals.css";

export const metadata = {
  title: "HoldUp: stops scams before you click",
  description: "A browser guardian for people who aren't tech-savvy. It steps in before you open a scam, in big clear words.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
