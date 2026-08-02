'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { useSession, parentColor, parentTint, initials } from '@/lib/session';
import { isConfigured } from '@/lib/supabase-browser';
import SetupNotice from './SetupNotice';
import Onboarding from './Onboarding';
import AddChildGate from './AddChildGate';

const NAV = [
  { href: '/', label: 'היום', icon: '◈' },
  { href: '/calendar', label: 'לוח משמורת', icon: '▤' },
  { href: '/care', label: 'יומן טיפול', icon: '✚' },
  { href: '/purchases', label: 'רכישות', icon: '◇' },
  { href: '/expenses', label: 'הוצאות', icon: '₪' },
  { href: '/messages', label: 'הודעות', icon: '✉' },
  { href: '/export', label: 'ייצוא', icon: '⎙' },
  { href: '/settings', label: 'הגדרות', icon: '⚙' },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const {
    profile,
    family,
    activeChild,
    children: kids,
    setActiveChildId,
    signOut,
    loading,
  } = useSession();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  if (!isConfigured) return <SetupNotice />;
  if (loading) return <FullScreenLoader />;
  if (profile && !family) return <Onboarding />;
  if (family && kids.length === 0) return <AddChildGate />;

  return (
    <div className="min-h-screen flex flex-col">
      <header
        className="sticky top-0 z-30"
        style={{ background: 'var(--surface)', borderBottom: '1px solid var(--line)' }}
      >
        <div className="max-w-6xl mx-auto px-4 h-15 flex items-center gap-3" style={{ height: 60 }}>
          <Link href="/" className="flex items-center gap-2.5 shrink-0 no-underline">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-bold"
              style={{
                background: 'linear-gradient(135deg, var(--pa), var(--pb))',
                fontSize: 15,
              }}
            >
              מ
            </div>
            <div className="leading-tight hidden sm:block">
              <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--ink)' }}>משותף</div>
              <div style={{ fontSize: 11, color: 'var(--ink3)' }}>הורות משותפת</div>
            </div>
          </Link>

          {kids.length > 1 && (
            <select
              value={activeChild?.id ?? ''}
              onChange={(e) => setActiveChildId(e.target.value)}
              className="field"
              style={{ width: 'auto', padding: '5px 10px', fontSize: 13 }}
            >
              {kids.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}

          <div className="flex-1" />

          {profile && (
            <div className="relative">
              <button
                onClick={() => setMenuOpen((v) => !v)}
                className="flex items-center gap-2 rounded-full p-1 pl-3 transition-colors"
                style={{ background: parentTint(profile), border: 'none', cursor: 'pointer' }}
              >
                <span
                  className="w-7 h-7 rounded-full flex items-center justify-center text-white"
                  style={{ background: parentColor(profile), fontSize: 12, fontWeight: 700 }}
                >
                  {initials(profile.full_name)}
                </span>
                <span
                  className="hidden sm:inline"
                  style={{ fontSize: 13, fontWeight: 600, color: parentColor(profile) }}
                >
                  {profile.full_name.split(' ')[0]}
                </span>
              </button>

              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                  <div
                    className="absolute left-0 top-full mt-2 z-50 card overflow-hidden"
                    style={{ minWidth: 190, boxShadow: 'var(--shadow-lg)' }}
                  >
                    <div className="px-4 py-3" style={{ borderBottom: '1px solid var(--line2)' }}>
                      <div style={{ fontSize: 13, fontWeight: 600 }}>{profile.full_name}</div>
                      <div style={{ fontSize: 11, color: 'var(--ink3)' }}>{profile.email}</div>
                    </div>
                    <Link
                      href="/settings"
                      onClick={() => setMenuOpen(false)}
                      className="block px-4 py-2.5 no-underline"
                      style={{ fontSize: 13, color: 'var(--ink2)' }}
                    >
                      הגדרות
                    </Link>
                    <button
                      onClick={signOut}
                      className="w-full text-right px-4 py-2.5"
                      style={{
                        fontSize: 13,
                        color: 'var(--alert)',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                      }}
                    >
                      יציאה
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <nav
          className="max-w-6xl mx-auto px-2 flex gap-0.5 overflow-x-auto"
          style={{ scrollbarWidth: 'none' }}
        >
          {NAV.map((item) => {
            const active =
              item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center gap-1.5 px-3 py-2.5 no-underline whitespace-nowrap transition-colors"
                style={{
                  fontSize: 13.5,
                  fontWeight: active ? 600 : 500,
                  color: active ? 'var(--ink)' : 'var(--ink3)',
                  borderBottom: `2px solid ${active ? 'var(--ink)' : 'transparent'}`,
                }}
              >
                <span style={{ fontSize: 12, opacity: 0.65 }}>{item.icon}</span>
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6">{children}</main>
    </div>
  );
}

function FullScreenLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div
        style={{
          width: 26,
          height: 26,
          borderRadius: 999,
          border: '2.5px solid var(--line)',
          borderTopColor: 'var(--pa)',
          animation: 'spin 0.7s linear infinite',
        }}
      />
      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
    </div>
  );
}
