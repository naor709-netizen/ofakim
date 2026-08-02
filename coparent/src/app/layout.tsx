import type { Metadata, Viewport } from 'next';
import { SessionProvider } from '@/lib/session';
import './globals.css';

export const metadata: Metadata = {
  title: 'משותף — ניהול הורות משותפת',
  description: 'מרחב אחד ומתועד לכל מה שנוגע לילדה: תזונה, היגיינה, טיפולים, רכישות ולוח זמנים.',
};

export const viewport: Viewport = {
  themeColor: '#F7F8FA',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl">
      <body>
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}
