"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { MODULE_LIST } from "@/lib/coparent";

export default function CoParentLoginPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function sendLink() {
    const clean = email.trim().toLowerCase();
    if (!clean) return;
    setLoading(true);
    setError("");
    const { error } = await supabase.auth.signInWithOtp({
      email: clean,
      options: { emailRedirectTo: `${window.location.origin}/coparent/auth/callback` },
    });
    setLoading(false);
    if (error) {
      setError("שגיאה בשליחה: " + error.message);
      return;
    }
    setSent(true);
  }

  return (
    <div style={page}>
      <div style={{ width: "100%", maxWidth: 400 }}>
        <div style={{ textAlign: "center", marginBottom: 22 }}>
          <div style={{ fontSize: 40, marginBottom: 8 }} aria-hidden>🧸</div>
          <h1 className="disp" style={{ fontSize: 24, margin: "0 0 6px", color: "var(--cp-dd)" }}>
            מרחב הורות משותפת
          </h1>
          <p style={{ fontSize: 13, color: "var(--ink3)", margin: 0, lineHeight: 1.6 }}>
            מקום אחד לתיאום סביב הילדה — ותו לא
          </p>
        </div>

        {sent ? (
          <div style={cardStyle}>
            <div style={{ fontSize: 34, textAlign: "center", marginBottom: 10 }} aria-hidden>📬</div>
            <p style={{ fontSize: 13.5, color: "var(--ink2)", lineHeight: 1.7, margin: 0, textAlign: "center" }}>
              שלחנו קישור כניסה אל <strong>{email}</strong>.
              <br />
              הקישור תקף ל-60 דקות.
            </p>
            <button
              className="btn-v3"
              onClick={() => { setSent(false); setEmail(""); }}
              style={{ width: "100%", justifyContent: "center", marginTop: 16 }}
            >
              כתובת אחרת
            </button>
          </div>
        ) : (
          <div style={cardStyle}>
            <div className="f-field">
              <label className="f-label">כתובת מייל</label>
              <input
                className="f-input"
                type="email"
                dir="ltr"
                value={email}
                onChange={e => setEmail(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter" && email) sendLink(); }}
                placeholder="name@example.com"
              />
            </div>

            {error && <div style={errorStyle}>{error}</div>}

            <button
              className="btn-v3 cp"
              onClick={sendLink}
              disabled={!email || loading}
              style={{ width: "100%", justifyContent: "center", marginTop: 6, opacity: email ? 1 : 0.5 }}
            >
              {loading ? "שולח…" : "שלחו לי קישור כניסה"}
            </button>

            <p style={{ fontSize: 11, color: "var(--ink4)", textAlign: "center", marginTop: 12, lineHeight: 1.6 }}>
              בלי סיסמאות. תקבלו מייל עם קישור שמכניס אתכם אוטומטית.
            </p>
          </div>
        )}

        <div style={{ ...cardStyle, marginTop: 14, background: "var(--cp-ll)", borderColor: "var(--cp-l)" }}>
          <div className="eyebrow" style={{ color: "var(--cp-d)" }}>ארבעה נושאים בלבד</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
            {MODULE_LIST.map(m => (
              <span key={m.id} className="tag" style={{ background: "#fff", borderColor: "var(--cp-l)" }}>
                <span aria-hidden>{m.icon}</span> {m.label}
              </span>
            ))}
          </div>
          <p style={{ fontSize: 11.5, color: "var(--cp-d)", lineHeight: 1.6, margin: "10px 0 0" }}>
            אין כאן צ׳אט. כל רישום הוא פריט מובנה עם הערה קצרה — כדי שהקשר יישאר ממוקד בילדה.
          </p>
        </div>
      </div>
    </div>
  );
}

const page: React.CSSProperties = {
  minHeight: "100vh", background: "var(--paper)",
  display: "flex", alignItems: "center", justifyContent: "center", padding: 20,
};
const cardStyle: React.CSSProperties = {
  background: "var(--surface)", borderRadius: "var(--r-xl)",
  padding: "1.5rem 1.35rem", border: "0.5px solid var(--line)",
  boxShadow: "0 2px 12px rgba(0,0,0,0.04)",
};
const errorStyle: React.CSSProperties = {
  margin: "4px 0 10px", padding: "8px 12px",
  background: "#FEF2F2", border: "1px solid #FCA5A5",
  borderRadius: "var(--r-md)", fontSize: 12, color: "#991B1B",
};
