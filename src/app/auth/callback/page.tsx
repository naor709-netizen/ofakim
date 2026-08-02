"use client";

import { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { staffLogin, signOut, homeRouteFor, type Department } from "@/lib/auth";

type Phase =
  | { kind: "working"; label: string }
  | { kind: "pending"; email: string }
  | { kind: "error"; message: string };

function CallbackContent() {
  const router = useRouter();
  const params = useSearchParams();
  const [phase, setPhase] = useState<Phase>({ kind: "working", label: "מתחבר…" });

  useEffect(() => {
    let cancelled = false;

    async function run() {
      // Supabase reports failures (expired link, denied consent) in the hash.
      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const hashError = hash.get("error");
      if (hashError) {
        setPhase({
          kind: "error",
          message:
            hash.get("error_code") === "otp_expired"
              ? "הקישור פג תוקף. נסו להתחבר שוב."
              : hash.get("error_description") || "ההתחברות בוטלה.",
        });
        return;
      }

      const code = params.get("code");
      if (code) {
        setPhase({ kind: "working", label: "מאמת…" });
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (cancelled) return;
        if (error) {
          setPhase({ kind: "error", message: "האימות מול Google נכשל. נסו שוב." });
          return;
        }
      }

      const { data: { user } } = await supabase.auth.getUser();
      if (cancelled) return;
      if (!user) {
        setPhase({ kind: "error", message: "ההתחברות לא הושלמה. נסו שוב." });
        return;
      }

      setPhase({ kind: "working", label: "בודק הרשאות…" });
      const deptParam = params.get("dept");
      const department: Department | undefined =
        deptParam === "education" || deptParam === "youth" ? deptParam : undefined;

      const result = await staffLogin(department);
      if (cancelled) return;

      if (result.user === null) {
        setPhase({
          kind: "error",
          message:
            "לא הצלחנו לאמת את ההרשאות שלך. ייתכן שמיגרציית ההרשאות (schema-v2-auth-rls.sql) עדיין לא הורצה במסד הנתונים.",
        });
        return;
      }

      const appUser = result.user;
      if (!appUser.active) {
        setPhase({ kind: "pending", email: appUser.email });
        return;
      }

      const next = params.get("next");
      router.replace(next?.startsWith("/") ? next : homeRouteFor(appUser));
    }

    run().catch(() => {
      if (!cancelled) setPhase({ kind: "error", message: "אירעה שגיאה בלתי צפויה בהתחברות." });
    });

    return () => { cancelled = true; };
  }, [router, params]);

  return (
    <main
      id="main"
      style={{
        minHeight: "100dvh", background: "var(--paper)",
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: "var(--s5) var(--s4)",
      }}
    >
      <div className="card" style={{ width: "100%", maxWidth: 420, padding: "32px 28px", textAlign: "center" }}>
        {phase.kind === "working" && (
          <>
            <div
              aria-hidden="true"
              style={{
                width: 32, height: 32, margin: "0 auto 16px",
                border: "3px solid var(--line2)", borderTopColor: "var(--edu)",
                borderRadius: "50%", animation: "spin 0.8s linear infinite",
              }}
            />
            <p role="status" style={{ color: "var(--ink2)", fontSize: "var(--t-sm)", fontWeight: 600 }}>
              {phase.label}
            </p>
          </>
        )}

        {phase.kind === "pending" && (
          <>
            <h1 style={{ fontSize: "var(--t-h2)", fontWeight: 700 }}>נרשמת — נשאר רק אישור</h1>
            <p style={{ color: "var(--ink2)", marginTop: 12, fontSize: "var(--t-sm)" }}>
              הבקשה שלך נשלחה למנהל המערכת. ברגע שהיא תאושר תוכל להיכנס ולערוך את הלוח.
            </p>
            <p
              dir="ltr"
              style={{
                marginTop: 16, padding: "10px 14px", background: "var(--paper2)",
                borderRadius: "var(--r-md)", fontSize: "var(--t-sm)",
                color: "var(--ink2)", fontWeight: 600,
              }}
            >
              {phase.email}
            </p>
            <div style={{ display: "flex", gap: 8, marginTop: 20, justifyContent: "center", flexWrap: "wrap" }}>
              <Link href="/" className="btn primary">← ללוח האירועים</Link>
              <button
                type="button"
                className="btn"
                onClick={async () => { await signOut(); router.replace("/login"); }}
              >
                חשבון אחר
              </button>
            </div>
          </>
        )}

        {phase.kind === "error" && (
          <>
            <h1 style={{ fontSize: "var(--t-h2)", fontWeight: 700, color: "var(--danger)" }}>
              ההתחברות נכשלה
            </h1>
            <p role="alert" style={{ color: "var(--ink2)", marginTop: 12, fontSize: "var(--t-sm)" }}>
              {phase.message}
            </p>
            <div style={{ display: "flex", gap: 8, marginTop: 20, justifyContent: "center", flexWrap: "wrap" }}>
              <Link href="/login" className="btn primary">נסו שוב</Link>
              <Link href="/" className="btn">← ללוח האירועים</Link>
            </div>
          </>
        )}
      </div>
    </main>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={null}>
      <CallbackContent />
    </Suspense>
  );
}
