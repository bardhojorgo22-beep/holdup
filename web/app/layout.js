import "./globals.css";
import RegisterSW from "./RegisterSW";

export const metadata = {
  title: "HoldUp: stops scams before you click",
  description: "A browser guardian for people who aren't tech-savvy. It steps in before you open a scam, in big clear words.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon-192.png", apple: "/icon-192.png" },
};

export const viewport = { themeColor: "#0d0f14", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <RegisterSW />
        {children}
      </body>
    </html>
  );
}
