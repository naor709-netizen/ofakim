"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { loadContext } from "@/lib/coparent";

export default function CoParentAuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function route() {
      const ctx = await loadContext();
      if (cancelled) return;
      router.replace(ctx ? "/coparent" : "/coparent/setup");
    }

    (async () => {
      const hash = window.location.hash.startsWith("#") ? window.location.hash.slice(1) : "";
      const hashParams = new URLSearchParams(hash);
      if (hashParams.get("error")) {
        setError(
          hashParams.get("error_code") === "otp_expired"
            ? "הקישור פג תוקף או שכבר נעשה בו שימוש. בקשו קישור חדש."
            : hashParams.get("error_description") || "ההתחברות נכשלה."
        );
        return;
      }

      const code = new URL(window.location.href).searchParams.get("code");
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) {
          setError("שגיאה באימות: " + error.message);
          return;
        }
      }

      const { data: { session } } = await supabase.auth.getSession();
      if (session) { route(); return; }

      const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
        if (s) route();
      });
      setTimeout(() => {
        if (cancelled) return;
        sub.subscription.unsubscribe();
        setError("ההתחברות לא הושלמה. נסו שוב.");
      }, 5000);
    })();

    return () => { cancelled = true; };
  }, [router]);

  return (
    <div style={{
      minHeight: "100vh", background: "var(--paper)",
      display: "grid", placeItems: "center", padding: 20,
    }}>
      <div style={{ textAlign: "center", maxWidth: 380 }}>
        {error ? (
          <>
            <div style={{ fontSize: 34, marginBottom: 10 }} aria-hidden>🚫</div>
            <p style={{ fontSize: 13.5, color: "var(--ink2)", lineHeight: 1.7, marginBottom: 16 }}>{error}</p>
            <button className="btn-v3 cp" onClick={() => router.replace("/coparent/login")}>
              בקשת קישור חדש
            </button>
          </>
        ) : (
          <>
            <div style={{ fontSize: 34, marginBottom: 10 }} aria-hidden>🔐</div>
            <p style={{ fontSize: 13.5, color: "var(--ink3)" }}>מתחברים…</p>
          </>
        )}
      </div>
    </div>
  );
}
