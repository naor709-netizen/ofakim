"use client";

import { createContext, useContext, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { loadContext, signOut, MODULE_LIST, type CpContext } from "@/lib/coparent";

interface ShellState {
  ctx: CpContext;
  refresh: () => Promise<void>;
}

const ShellContext = createContext<ShellState | null>(null);

export function useCoParent(): ShellState {
  const value = useContext(ShellContext);
  if (!value) throw new Error("useCoParent must be used inside <Shell>");
  return value;
}

const TABS = [
  { href: "/coparent", label: "היום", icon: "☀️" },
  ...MODULE_LIST.map(m => ({ href: m.href, label: m.short, icon: m.icon })),
];

export default function Shell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [ctx, setCtx] = useState<CpContext | null>(null);
  const [state, setState] = useState<"loading" | "ready">("loading");

  const refresh = useCallback(async () => {
    const next = await loadContext();
    if (next) setCtx(next);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const next = await loadContext();
      if (cancelled) return;
      if (!next) {
        // loadContext returns null both for "signed out" and "no family yet";
        // /coparent/setup tells the two apart and routes on to login.
        router.replace("/coparent/setup");
        return;
      }
      setCtx(next);
      setState("ready");
    })();
    return () => { cancelled = true; };
  }, [router]);

  if (state === "loading" || !ctx) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "var(--paper)" }}>
        <div style={{ textAlign: "center", color: "var(--ink3)", fontSize: 13 }}>
          <div style={{ fontSize: 32, marginBottom: 10 }}>🧸</div>
          טוען…
        </div>
      </div>
    );
  }

  return (
    <ShellContext.Provider value={{ ctx, refresh }}>
      <div style={{ minHeight: "100vh", background: "var(--paper)", paddingBottom: 40 }}>
        <header style={{ background: "var(--cp-dd)", color: "#fff" }}>
          <div style={{
            maxWidth: 880, margin: "0 auto", padding: "14px 16px 0",
            display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12,
          }}>
            <div style={{ minWidth: 0 }}>
              <div className="eyebrow" style={{ color: "var(--cp-l)" }}>מרחב הורות משותפת</div>
              <div className="disp" style={{ fontSize: 20, marginTop: 4 }}>
                {ctx.family.child_name}
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Link href="/coparent/settings" style={iconLinkStyle} aria-label="הגדרות">⚙</Link>
              <button
                onClick={async () => { await signOut(); router.replace("/coparent/login"); }}
                style={{ ...iconLinkStyle, border: "none" }}
                aria-label="יציאה"
              >
                ⏻
              </button>
            </div>
          </div>

          <nav style={{
            maxWidth: 880, margin: "0 auto", padding: "12px 10px 0",
            display: "flex", gap: 4, overflowX: "auto",
          }}>
            {TABS.map(tab => {
              const active = tab.href === "/coparent"
                ? pathname === "/coparent"
                : pathname.startsWith(tab.href);
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  style={{
                    flexShrink: 0, display: "flex", alignItems: "center", gap: 6,
                    padding: "9px 13px", fontSize: 13, fontWeight: 500,
                    textDecoration: "none", whiteSpace: "nowrap",
                    borderRadius: "10px 10px 0 0",
                    background: active ? "var(--paper)" : "transparent",
                    color: active ? "var(--cp-dd)" : "var(--cp-l)",
                  }}
                >
                  <span aria-hidden>{tab.icon}</span>
                  {tab.label}
                </Link>
              );
            })}
          </nav>
        </header>

        <main style={{ maxWidth: 880, margin: "0 auto", padding: "20px 16px" }}>
          {children}
        </main>
      </div>
    </ShellContext.Provider>
  );
}

const iconLinkStyle: React.CSSProperties = {
  width: 34, height: 34, display: "grid", placeItems: "center",
  borderRadius: 10, background: "rgba(255,255,255,0.12)",
  color: "#fff", fontSize: 15, textDecoration: "none", cursor: "pointer",
};
