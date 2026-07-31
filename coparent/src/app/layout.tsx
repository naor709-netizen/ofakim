import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/Toast";

export const metadata: Metadata = {
  title: "מרחב הורות משותפת",
  description: "תיאום בין הורים בארבעה נושאים בלבד: תזונה ושתייה, היגיינה, רכישות וטיפולים",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#0E2E30",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="he" dir="rtl" className="h-full">
      <body className="min-h-full">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
