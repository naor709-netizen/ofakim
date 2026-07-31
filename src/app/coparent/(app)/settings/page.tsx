"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useCoParent } from "@/components/coparent/Shell";
import { Card, SectionTitle } from "@/components/coparent/ui";
import { IconAction } from "@/components/coparent/EntryCard";
import { useToast } from "@/components/Toast";
import { otherParent, signOut, updateFamily, updateMyName } from "@/lib/coparent";

export default function CoParentSettingsPage() {
  const { ctx, refresh } = useCoParent();
  const { toast } = useToast();
  const router = useRouter();

  const [childName, setChildName] = useState(ctx.family.child_name);
  const [birthdate, setBirthdate] = useState(ctx.family.child_birthdate ?? "");
  const [dietaryNotes, setDietaryNotes] = useState(ctx.family.dietary_notes ?? "");
  const [allergies, setAllergies] = useState<string[]>(ctx.family.allergies);
  const [newAllergy, setNewAllergy] = useState("");
  const [myName, setMyName] = useState(ctx.me.display_name);
  const [busy, setBusy] = useState(false);

  const partner = otherParent(ctx);

  async function saveChild() {
    setBusy(true);
    const { error } = await updateFamily(ctx.family.id, {
      child_name: childName.trim() || ctx.family.child_name,
      child_birthdate: birthdate || null,
      allergies,
      dietary_notes: dietaryNotes.trim() || null,
    });
    setBusy(false);
    if (error) { toast("השמירה נכשלה: " + error, "error"); return; }
    await refresh();
    toast("נשמר", "success");
  }

  async function saveMyName() {
    if (!myName.trim()) return;
    setBusy(true);
    const { error } = await updateMyName(ctx.family.id, myName);
    setBusy(false);
    if (error) { toast("השמירה נכשלה: " + error, "error"); return; }
    await refresh();
    toast("נשמר", "success");
  }

  function addAllergy() {
    const value = newAllergy.trim();
    if (!value || allergies.includes(value)) { setNewAllergy(""); return; }
    setAllergies([...allergies, value]);
    setNewAllergy("");
  }

  return (
    <>
      <SectionTitle>פרטי הילדה</SectionTitle>
      <Card style={{ marginBottom: 18 }}>
        <div className="f-field">
          <label className="f-label">שם</label>
          <input className="f-input" value={childName} onChange={e => setChildName(e.target.value)} />
        </div>
        <div className="f-field">
          <label className="f-label">תאריך לידה</label>
          <input className="f-input" type="date" value={birthdate} onChange={e => setBirthdate(e.target.value)} />
        </div>

        <div className="f-field">
          <label className="f-label">אלרגיות ומזונות אסורים</label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
            {allergies.length === 0 && (
              <span style={{ fontSize: 12, color: "var(--ink4)" }}>לא הוגדרו</span>
            )}
            {allergies.map(a => (
              <span key={a} className="tag danger" style={{ gap: 6 }}>
                {a}
                <button
                  onClick={() => setAllergies(allergies.filter(x => x !== a))}
                  aria-label={`הסרת ${a}`}
                  style={{ background: "none", border: "none", cursor: "pointer", color: "inherit", padding: 0, fontSize: 11 }}
                >
                  ✕
                </button>
              </span>
            ))}
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <input
              className="f-input"
              style={{ flex: 1 }}
              value={newAllergy}
              onChange={e => setNewAllergy(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addAllergy(); } }}
              placeholder="לדוגמה: בוטנים"
            />
            <button className="btn-v3" onClick={addAllergy}>הוספה</button>
          </div>
        </div>

        <div className="f-field">
          <label className="f-label">הנחיות תזונה קבועות</label>
          <textarea
            className="f-input"
            rows={3}
            value={dietaryNotes}
            onChange={e => setDietaryNotes(e.target.value)}
            placeholder="לדוגמה: לא לתת ממתקים אחרי 18:00"
            style={{ resize: "vertical", fontFamily: "inherit" }}
          />
        </div>

        <button className="btn-v3 cp" onClick={saveChild} disabled={busy} style={{ width: "100%", justifyContent: "center" }}>
          {busy ? "שומר…" : "שמירת פרטי הילדה"}
        </button>
        <p style={{ fontSize: 10.5, color: "var(--ink4)", margin: "10px 0 0", lineHeight: 1.6 }}>
          הפרטים משותפים — שני ההורים רואים ויכולים לעדכן אותם.
        </p>
      </Card>

      <SectionTitle>ההורים במרחב</SectionTitle>
      <Card style={{ marginBottom: 18 }}>
        <div style={{ display: "grid", gap: 8, marginBottom: 14 }}>
          {ctx.members.map(m => (
            <div key={m.user_id} style={{
              display: "flex", alignItems: "center", gap: 10,
              padding: "10px 12px", background: "var(--paper2)", borderRadius: 10,
            }}>
              <span style={{ fontSize: 18 }} aria-hidden>{m.user_id === ctx.me.user_id ? "🙋" : "👤"}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 500 }}>
                  {m.display_name}
                  {m.user_id === ctx.me.user_id && (
                    <span style={{ fontSize: 11, color: "var(--ink4)", fontWeight: 400 }}> · זה אתם</span>
                  )}
                </div>
                <div style={{ fontSize: 11, color: "var(--ink4)" }} dir="ltr">{m.email}</div>
              </div>
            </div>
          ))}
        </div>

        {!partner && (
          <div style={{
            background: "var(--cp-ll)", border: "1px solid var(--cp-l)",
            borderRadius: "var(--r-md)", padding: 12, marginBottom: 14,
          }}>
            <div style={{ fontSize: 12, color: "var(--cp-d)", marginBottom: 8, lineHeight: 1.6 }}>
              קוד ההזמנה להורה השני. הוא נכנס ל-<span dir="ltr">/coparent</span>, בוחר ״הצטרפות עם קוד״ ומזין אותו.
            </div>
            <div style={{
              fontFamily: "var(--font-mono)", fontSize: 20, letterSpacing: "0.3em",
              textAlign: "center", padding: 10, background: "#fff",
              borderRadius: "var(--r-md)", color: "var(--cp-dd)",
            }}>
              {ctx.family.invite_code}
            </div>
          </div>
        )}

        <div className="f-field">
          <label className="f-label">איך לקרוא לך במרחב</label>
          <div style={{ display: "flex", gap: 6 }}>
            <input
              className="f-input"
              style={{ flex: 1 }}
              value={myName}
              onChange={e => setMyName(e.target.value)}
            />
            <button className="btn-v3" onClick={saveMyName} disabled={busy || !myName.trim()}>שמירה</button>
          </div>
        </div>
      </Card>

      <Card>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 500 }}>יציאה מהחשבון</div>
            <div style={{ fontSize: 11, color: "var(--ink4)" }}>הנתונים נשמרים ויחכו לכניסה הבאה</div>
          </div>
          <IconAction
            label="⏻"
            title="יציאה"
            onClick={async () => { await signOut(); router.replace("/coparent/login"); }}
          />
        </div>
      </Card>
    </>
  );
}
