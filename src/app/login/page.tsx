"use client";

import { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { getAppUser, signInWithGoogle, signOut, homeRouteFor, type Department } from "@/lib/auth";

const DEPARTMENTS: { id: Department; label: string; hint: string; color: string }[] = [
  { id: "education", label: "מנהל החינוך", hint: "גיל הרך · יסודי · על-יסודי · קייטנות", color: "var(--edu)" },
  { id: "youth",     label: "מחלקת הנוער", hint: "תנועות נוער · מעורבות · מכינות",       color: "var(--youth)" },
];

type Phase = "checking" | "ready" | "pending" | "sending";

function LoginContent() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");

  const [phase, setPhase] = useState<Phase>("checking");
  const [department, setDepartment] = useState<Department>("education");
  const [pendingEmail, setPendingEmail] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    getAppUser().then(user => {
      if (cancelled) return;
      if (user?.active) {
        router.replace(next && next.startsWith("/") ? next : homeRouteFor(user));
        return;
      }
      if (user) {
        setPendingEmail(user.email);
        setPhase("pending");
        return;
      }
      setPhase("ready");
    });
    return () => { cancelled = true; };
  }, [router, next]);

  // The department choice only matters for a first-time registration, so it
  // rides along in the callback URL rather than in React state that the
  // OAuth round trip would discard.
  async function startGoogle() {
    setError("");
    setPhase("sending");
    const { error: oauthError } = await signInWithGoogle({
      department,
      next: next ?? undefined,
    });
    if (oauthError) {
      setPhase("ready");
      setError(
        "ההתחברות עם Google לא זמינה כרגע. ודאו שהחיבור ל-Google מופעל בהגדרות המערכת, או פנו למנהל המערכת."
      );
    }
  }

  if (phase === "checking") {
    return (
      <Shell>
        <div className="card" style={{ padding: 32, display: "grid", gap: 12 }}>
          <div className="skeleton" style={{ height: 20, width: 140 }} />
          <div className="skeleton" style={{ height: 44 }} />
          <div className="skeleton" style={{ height: 44 }} />
          <span className="sr-only" role="status">בודק אם כבר התחברת…</span>
        </div>
      </Shell>
    );
  }

  if (phase === "pending") {
    return (
      <Shell>
        <div className="card" style={{ padding: "32px 28px", textAlign: "center" }}>
          <h1 style={{ fontSize: "var(--t-h2)", fontWeight: 700 }}>הבקשה שלך ממתינה לאישור</h1>
          <p style={{ color: "var(--ink2)", marginTop: 12, fontSize: "var(--t-sm)" }}>
            נרשמת בהצלחה. מנהל המערכת צריך לאשר את החשבון לפני הכניסה הראשונה —
            בדרך כלל זה קורה תוך יום עבודה.
          </p>
          <p
            dir="ltr"
            style={{
              marginTop: 16, padding: "10px 14px", background: "var(--paper2)",
              borderRadius: "var(--r-md)", fontSize: "var(--t-sm)",
              color: "var(--ink2)", fontWeight: 600,
            }}
          >
            {pendingEmail}
          </p>
          <div style={{ display: "flex", gap: 8, marginTop: 20, justifyContent: "center", flexWrap: "wrap" }}>
            <Link href="/" className="btn primary">← ללוח האירועים</Link>
            <button
              type="button"
              className="btn"
              onClick={async () => { await signOut(); setPhase("ready"); }}
            >
              כניסה עם חשבון אחר
            </button>
          </div>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="card" style={{ padding: "28px 24px" }}>
        <h1 style={{ fontSize: "var(--t-h1)", fontWeight: 700 }}>כניסת צוות</h1>
        <p style={{ color: "var(--ink2)", marginTop: 8, fontSize: "var(--t-sm)" }}>
          הכניסה נועדה לעובדי מנהל החינוך ומחלקת הנוער, לצורך עריכת לוח האירועים.
          תושבים לא צריכים להתחבר — <Link href="/" style={{ color: "var(--parent-d)", fontWeight: 600 }}>הלוח פתוח לכולם</Link>.
        </p>

        <fieldset style={{ border: "none", padding: 0, margin: "24px 0 0" }}>
          <legend style={{ fontSize: "var(--t-sm)", fontWeight: 600, color: "var(--ink2)", padding: 0, marginBottom: 10 }}>
            המחלקה שלך
          </legend>
          <div style={{ display: "grid", gap: 8 }}>
            {DEPARTMENTS.map(d => {
              const selected = department === d.id;
              return (
                <label
                  key={d.id}
                  style={{
                    display: "flex", alignItems: "center", gap: 12,
                    padding: "12px 14px", cursor: "pointer",
                    borderRadius: "var(--r-md)",
                    border: `1px solid ${selected ? d.color : "var(--line2)"}`,
                    background: selected ? `color-mix(in oklab, ${d.color} 8%, #fff)` : "var(--surface)",
                    transition: "border-color var(--dur-fast), background var(--dur-fast)",
                  }}
                >
                  <input
                    type="radio"
                    name="department"
                    value={d.id}
                    checked={selected}
                    onChange={() => setDepartment(d.id)}
                    style={{ width: 24, height: 24, accentColor: d.color, flexShrink: 0, margin: 0 }}
                  />
                  <span style={{ minWidth: 0 }}>
                    <span style={{ display: "block", fontWeight: 600, fontSize: "var(--t-sm)" }}>{d.label}</span>
                    <span style={{ display: "block", fontSize: "var(--t-xs)", color: "var(--ink3)", marginTop: 2 }}>
                      {d.hint}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          <p className="f-help" style={{ marginTop: 8 }}>
            רלוונטי רק בכניסה הראשונה. אחר כך המערכת זוכרת.
          </p>
        </fieldset>

        {error && (
          <p role="alert" style={{
            marginTop: 16, padding: "10px 12px", background: "var(--danger-ll)",
            border: "1px solid var(--danger)", borderRadius: "var(--r-md)",
            fontSize: "var(--t-sm)", color: "var(--danger)", fontWeight: 600,
          }}>
            {error}
          </p>
        )}

        <button
          type="button"
          onClick={startGoogle}
          disabled={phase === "sending"}
          className="btn lg"
          style={{ width: "100%", marginTop: 20 }}
        >
          <GoogleMark />
          {phase === "sending" ? "מעביר ל-Google…" : "המשך עם Google"}
        </button>

        <p className="f-help" style={{ marginTop: 12, textAlign: "center" }}>
          עובד חדש? הכניסה הראשונה נרשמת אוטומטית וממתינה לאישור מנהל.
        </p>
      </div>

      <p style={{ textAlign: "center", marginTop: 20 }}>
        <Link href="/" style={{ fontSize: "var(--t-sm)", color: "var(--ink2)", fontWeight: 600 }}>
          ← חזרה ללוח האירועים
        </Link>
      </p>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main
      id="main"
      style={{
        minHeight: "100dvh", background: "var(--paper)",
        display: "flex", flexDirection: "column", alignItems: "center",
        justifyContent: "center", padding: "var(--s5) var(--s4)",
      }}
    >
      <div style={{ width: "100%", maxWidth: 420 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: "center", marginBottom: 20 }}>
          <Image src="/logo-ofakim.png" alt="" width={40} height={40} style={{ objectFit: "contain", height: "auto" }} />
          <span style={{ fontWeight: 700, fontSize: "var(--t-h3)" }}>עיריית אופקים</span>
        </div>
        {children}
      </div>
    </main>
  );
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" focusable="false">
      <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332C2.438 15.983 5.482 18 9 18z" />
      <path fill="#FBBC05" d="M3.964 10.71c-.18-.54-.282-1.117-.282-1.71s.102-1.17.282-1.71V4.958H.957C.347 6.173 0 7.547 0 9s.348 2.827.957 4.042l3.007-2.332z" />
      <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0 5.482 0 2.438 2.017.957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" />
    </svg>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginContent />
    </Suspense>
  );
}
