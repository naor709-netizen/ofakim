"use client";

import { useCallback, useState } from "react";
import { useCoParent } from "@/components/coparent/Shell";
import { useLiveQuery } from "@/components/coparent/useLiveQuery";
import EntryCard, { IconAction } from "@/components/coparent/EntryCard";
import {
  AddButton, Card, ChipPicker, DayNav, EmptyState, NoteInput, SectionTitle, Sheet,
} from "@/components/coparent/ui";
import { useToast } from "@/components/Toast";
import {
  createEntry, deleteEntry, listEntries,
  formatTime, kindLabel, statusLabel, statusTone, todayKey,
  MODULES, type CpEntry,
} from "@/lib/coparent";

const DEF = MODULES.nutrition;

export default function NutritionPage() {
  const { ctx } = useCoParent();
  const { toast } = useToast();
  const [day, setDay] = useState(todayKey());
  const [open, setOpen] = useState(false);

  const [kind, setKind] = useState(DEF.kinds[0].id);
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState(DEF.defaultStatus);
  const [time, setTime] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const query = useCallback(
    () => listEntries(ctx.family.id, { module: "nutrition", from: day, to: day }),
    [ctx.family.id, day]
  );
  const { data: entries, reload: load } = useLiveQuery<CpEntry[]>(ctx.family.id, day, query, []);

  function reset() {
    setKind(DEF.kinds[0].id);
    setTitle("");
    setStatus(DEF.defaultStatus);
    setTime("");
    setNote("");
  }

  async function save() {
    if (!title.trim()) return;
    setBusy(true);
    const { error } = await createEntry(ctx, {
      module: "nutrition",
      kind,
      title: title.trim(),
      detail: null,
      status,
      quantity: null,
      cost: null,
      occurred_on: day,
      occurred_at: time || null,
      routine_id: null,
      assigned_to: null,
      note: note.trim() || null,
    });
    setBusy(false);
    if (error) { toast("שמירה נכשלה: " + error, "error"); return; }
    setOpen(false);
    reset();
    load();
  }

  async function remove(entry: CpEntry) {
    const { error } = await deleteEntry(entry.id);
    if (error) toast("אפשר למחוק רק רישום שאתם יצרתם", "error");
    else load();
  }

  const sorted = [...entries].sort((a, b) =>
    (a.occurred_at ?? "99:99").localeCompare(b.occurred_at ?? "99:99")
  );

  return (
    <>
      <DayNav day={day} onChange={setDay} />

      {ctx.family.allergies.length > 0 && (
        <div style={{
          display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center",
          padding: "9px 12px", marginBottom: 14,
          background: "#FEF2F2", border: "1px solid #FCA5A5",
          borderRadius: "var(--r-md)",
        }}>
          <span style={{ fontSize: 11.5, fontWeight: 600, color: "#991B1B" }}>⚠ אסור לתת:</span>
          {ctx.family.allergies.map(a => <span key={a} className="tag danger">{a}</span>)}
        </div>
      )}

      <SectionTitle>מה {ctx.family.child_name} אכלה ושתתה</SectionTitle>

      <div style={{ display: "grid", gap: 8, marginBottom: 14 }}>
        {sorted.length === 0 ? (
          <Card><EmptyState icon="🍎" text="אין רישום תזונה ליום הזה." /></Card>
        ) : (
          sorted.map(entry => (
            <EntryCard
              key={entry.id}
              accent={DEF.color}
              lead={formatTime(entry.occurred_at) || "—"}
              title={entry.title}
              subtitle={kindLabel("nutrition", entry.kind)}
              statusLabel={statusLabel("nutrition", entry.status)}
              statusTone={statusTone("nutrition", entry.status)}
              note={entry.note}
              byline={`נרשם על ידי ${entry.created_by_name}`}
              actions={
                entry.created_by === ctx.me.user_id
                  ? <IconAction label="✕" title="מחיקה" onClick={() => remove(entry)} />
                  : undefined
              }
            />
          ))
        )}
      </div>

      <AddButton label="הוספת רישום תזונה" color={DEF.color} onClick={() => setOpen(true)} />

      {ctx.family.dietary_notes && (
        <Card style={{ marginTop: 16 }}>
          <div className="eyebrow">הנחיות תזונה קבועות</div>
          <p style={{ fontSize: 12.5, color: "var(--ink2)", lineHeight: 1.7, margin: "8px 0 0", whiteSpace: "pre-wrap" }}>
            {ctx.family.dietary_notes}
          </p>
        </Card>
      )}

      <Sheet open={open} title="רישום תזונה" onClose={() => setOpen(false)}>
        <div className="f-field">
          <label className="f-label">סוג</label>
          <ChipPicker options={DEF.kinds} value={kind} onChange={setKind} accent={DEF.color} />
        </div>

        <div className="f-field">
          <label className="f-label">מה בדיוק</label>
          <input
            className="f-input"
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder={kind === "drink" ? "לדוגמה: מים, חלב" : "לדוגמה: פסטה עם רוטב עגבניות"}
          />
        </div>

        <div className="f-field">
          <label className="f-label">כמה {kind === "drink" ? "שתתה" : "אכלה"}</label>
          <ChipPicker options={DEF.statuses} value={status} onChange={setStatus} accent={DEF.color} />
        </div>

        <div className="f-field">
          <label className="f-label">שעה <span style={{ opacity: 0.7 }}>(לא חובה)</span></label>
          <input className="f-input" type="time" value={time} onChange={e => setTime(e.target.value)} />
        </div>

        <NoteInput value={note} onChange={setNote} />

        <button
          className="btn-v3 cp"
          onClick={save}
          disabled={busy || !title.trim()}
          style={{ width: "100%", justifyContent: "center" }}
        >
          {busy ? "שומר…" : "שמירה"}
        </button>
      </Sheet>
    </>
  );
}
