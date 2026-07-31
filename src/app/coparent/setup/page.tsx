"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createFamily, getUser, joinFamily, loadContext, signOut } from "@/lib/coparent";

type Mode = "choose" | "create" | "join";

export default function CoParentSetupPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<Mode>("choose");
  const [myName, setMyName] = useState("");
  const [childName, setChildName] = useState("");
  const [birthdate, setBirthdate] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const user = await getUser();
      if (cancelled) return;
      if (!user) { router.replace("/coparent/login"); return; }

      const ctx = await loadContext();
      if (cancelled) return;
      if (ctx) { router.replace("/coparent"); return; }

      setMyName(user.email?.split("@")[0] ?? "");
      setReady(true);
    })();
    return () => { cancelled = true; };
  }, [router]);

  async function submitCreate() {
    if (!childName.trim() || !myName.trim()) return;
    setBusy(true);
    setError("");
    const { error } = await createFamily({
      childName,
      childBirthdate: birthdate || undefined,
      myName,
    });
    setBusy(false);
    if (error) { setError(translate(error)); return; }
    router.replace("/coparent");
  }

  async function submitJoin() {
    if (!code.trim() || !myName.trim()) return;
    setBusy(true);
    setError("");
    const { error } = await joinFamily(code, myName);
    setBusy(false);
    if (error) { setError(translate(error)); return; }
    router.replace("/coparent");
  }

  if (!ready) {
    return (
      <div style={page}>
        <div style={{ color: "var(--ink3)", fontSize: 13 }}>טוען…</div>
      </div>
    );
  }

  return (
    <div style={page}>
      <div style={{ width: "100%", maxWidth: 420 }}>
        <div style={{ textAlign: "center", marginBottom: 20 }}>
          <div style={{ fontSize: 38, marginBottom: 8 }} aria-hidden>🧸</div>
          <h1 className="disp" style={{ fontSize: 22, margin: "0 0 6px", color: "var(--cp-dd)" }}>
            {mode === "choose" && "נתחיל"}
            {mode === "create" && "פתיחת מרחב חדש"}
            {mode === "join" && "הצטרפות למרחב קיים"}
          </h1>
          <p style={{ fontSize: 12.5, color: "var(--ink3)", margin: 0, lineHeight: 1.6 }}>
            {mode === "choose"
              ? "פתחו מרחב חדש, או הצטרפו למרחב שההורה השני כבר פתח"
              : "הפרטים משותפים לשניכם"}
          </p>
        </div>

        <div style={cardStyle}>
          {mode === "choose" && (
            <div style={{ display: "grid", gap: 10 }}>
              <button style={choiceStyle} onClick={() => setMode("create")}>
                <span style={{ fontSize: 22 }} aria-hidden>✨</span>
                <span>
                  <strong style={{ display: "block", fontSize: 13.5 }}>פתיחת מרחב חדש</strong>
                  <span style={{ fontSize: 11.5, color: "var(--ink3)" }}>
                    תקבלו קוד הזמנה להעביר להורה השני
                  </span>
                </span>
              </button>
              <button style={choiceStyle} onClick={() => setMode("join")}>
                <span style={{ fontSize: 22 }} aria-hidden>🔑</span>
                <span>
                  <strong style={{ display: "block", fontSize: 13.5 }}>הצטרפות עם קוד</strong>
                  <span style={{ fontSize: 11.5, color: "var(--ink3)" }}>
                    קיבלתם קוד בן 6 תווים
                  </span>
                </span>
              </button>
            </div>
          )}

          {mode === "create" && (
            <>
              <div className="f-field">
                <label className="f-label">שם הילדה</label>
                <input
                  className="f-input"
                  value={childName}
                  onChange={e => setChildName(e.target.value)}
                  placeholder="לדוגמה: נועה"
                />
              </div>
              <div className="f-field">
                <label className="f-label">תאריך לידה <span style={{ opacity: 0.7 }}>(לא חובה)</span></label>
                <input
                  className="f-input"
                  type="date"
                  value={birthdate}
                  onChange={e => setBirthdate(e.target.value)}
                />
              </div>
              <div className="f-field">
                <label className="f-label">איך לקרוא לך במרחב</label>
                <input
                  className="f-input"
                  value={myName}
                  onChange={e => setMyName(e.target.value)}
                  placeholder="לדוגמה: אבא"
                />
              </div>
              {error && <div style={errorStyle}>{error}</div>}
              <button
                className="btn-v3 cp"
                onClick={submitCreate}
                disabled={busy || !childName.trim() || !myName.trim()}
                style={{ width: "100%", justifyContent: "center", marginTop: 4 }}
              >
                {busy ? "יוצר…" : "יצירת המרחב"}
              </button>
            </>
          )}

          {mode === "join" && (
            <>
              <div className="f-field">
                <label className="f-label">קוד הזמנה</label>
                <input
                  className="f-input"
                  dir="ltr"
                  value={code}
                  maxLength={6}
                  onChange={e => setCode(e.target.value.toUpperCase())}
                  placeholder="ABC123"
                  style={{ textAlign: "center", letterSpacing: "0.3em", fontFamily: "var(--font-mono)" }}
                />
              </div>
              <div className="f-field">
                <label className="f-label">איך לקרוא לך במרחב</label>
                <input
                  className="f-input"
                  value={myName}
                  onChange={e => setMyName(e.target.value)}
                  placeholder="לדוגמה: אמא"
                />
              </div>
              {error && <div style={errorStyle}>{error}</div>}
              <button
                className="btn-v3 cp"
                onClick={submitJoin}
                disabled={busy || code.trim().length < 6 || !myName.trim()}
                style={{ width: "100%", justifyContent: "center", marginTop: 4 }}
              >
                {busy ? "מצטרף…" : "הצטרפות"}
              </button>
            </>
          )}

          {mode !== "choose" && (
            <button
              className="btn-v3 ghost"
              onClick={() => { setMode("choose"); setError(""); }}
              style={{ width: "100%", justifyContent: "center", marginTop: 8 }}
            >
              חזרה
            </button>
          )}
        </div>

        <div style={{ textAlign: "center", marginTop: 14 }}>
          <button
            className="btn-v3 ghost"
            style={{ fontSize: 11.5, color: "var(--ink4)" }}
            onClick={async () => { await signOut(); router.replace("/coparent/login"); }}
          >
            יציאה מהחשבון
          </button>
        </div>
      </div>
    </div>
  );
}

function translate(error: string): string {
  if (error === "invalid_code") return "הקוד לא נמצא. בדקו שהוא הועתק נכון.";
  if (error === "family_full") return "למרחב הזה כבר מחוברים שני הורים.";
  if (error === "not_authenticated") return "פג תוקף ההתחברות. היכנסו שוב.";
  return "שגיאה: " + error;
}

const page: React.CSSProperties = {
  minHeight: "100vh", background: "var(--paper)",
  display: "flex", alignItems: "center", justifyContent: "center", padding: 20,
};
const cardStyle: React.CSSProperties = {
  background: "var(--surface)", borderRadius: "var(--r-xl)",
  padding: "1.4rem 1.3rem", border: "0.5px solid var(--line)",
  boxShadow: "0 2px 12px rgba(0,0,0,0.04)",
};
const choiceStyle: React.CSSProperties = {
  display: "flex", alignItems: "center", gap: 12, textAlign: "right",
  padding: "14px 14px", borderRadius: "var(--r-md)",
  border: "0.5px solid var(--line)", background: "var(--surface)",
  cursor: "pointer", width: "100%",
};
const errorStyle: React.CSSProperties = {
  margin: "4px 0 10px", padding: "8px 12px",
  background: "#FEF2F2", border: "1px solid #FCA5A5",
  borderRadius: "var(--r-md)", fontSize: 12, color: "#991B1B",
};
