import type { Metadata, Viewport } from "next";
import { Heebo } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/Toast";

// One family carries headings, labels, data and body. Self-hosted by next/font,
// so there is no render-blocking request to Google on a phone.
const heebo = Heebo({
  subsets: ["hebrew", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-heebo",
  display: "swap",
});

export const metadata: Metadata = {
  title: "לוח האירועים של אופקים",
  description:
    "לוח האירועים העירוני של אופקים — מנהל החינוך ומחלקת הנוער. מה קורה השבוע, לכל הגילאים, ללא הרשמה.",
};

export const viewport: Viewport = {
  themeColor: "#12805D",
  width: "device-width",
  initialScale: 1,
  // Not maximum-scale:1 — pinch-zoom must stay available (WCAG 1.4.4).
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="he" dir="rtl" className={heebo.variable}>
      <body>
        <a href="#main" className="skip-link">דילוג לתוכן הראשי</a>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
