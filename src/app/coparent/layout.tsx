import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "מרחב הורות משותפת",
  description: "תיאום בין הורים בארבעה נושאים בלבד: תזונה ושתייה, היגיינה, רכישות וטיפולים",
  robots: { index: false, follow: false },
};

export default function CoParentLayout({ children }: { children: React.ReactNode }) {
  return children;
}
