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
  addRoutine, createEntry, deleteEntry, listEntries, listRoutines, removeRoutine, toggleRoutine,
  formatTime, kindLabel, statusLabel, statusTone, todayKey,
  MODULES, type CpEntry, type CpRoutine,
} from "@/lib/coparent";

const DEF = MODULES.hygiene;

export default function HygienePage() {
  const { ctx } = useCoParent();
  const { toast } = useToast();
  const [day, setDay] = useState(todayKey());
  const [open, setOpen] = useState(false);
  const [manage, setManage] = useState(false);
  const [kind, setKind] = useState(DEF.kinds[0].id);
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState(DEF.defaultStatus);
  const [time, setTime] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const [newRoutine, setNewRoutine] = useState("");
  const [newCadence, setNewCadence] = useState<"daily" | "weekly">("daily");

  const query = useCallback(async () => {
    const [routines, entries] = await Promise.all([
      listRoutines(ctx.family.id),
      listEntries(ctx.family.id, { module: "hygiene", from: day, to: day }),
    ]);
    return { routines, entries };
  }, [ctx.family.id, day]);

  const { data, reload: load } = useLiveQuery<{ routines: CpRoutine[]; entries: CpEntry[] }>(
    ctx.family.id, day, query, { routines: [], entries: [] }
  );
  const { routines, entries } = data;

  async function tick(routine: CpRoutine, next: string) {
    const existing = entries.find(e => e.routine_id === routine.id);
    const { error } = await toggleRoutine(ctx, routine, day, existing, next);
    if (error) toast("העדכון נכשל: " + error, "error");
    load();
  }

  async function saveExtra() {
    if (!title.trim()) return;
    setBusy(true);
    const { error } = await createEntry(ctx, {
      module: "hygiene",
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
    setTitle(""); setNote(""); setTime(""); setStatus(DEF.defaultStatus);
    load();
  }

  async function addNewRoutine() {
    if (!newRoutine.trim()) return;
    const { error } = await addRoutine(ctx.family.id, newRoutine, newCadence, routines.length);
    if (error) { toast("ההוספה נכשלה: " + error, "error"); return; }
    setNewRoutine("");
    load();
  }

  const extras = entries.filter(e => !e.routine_id);

  return (
    <>
      <DayNav day={day} onChange={setDay} />

      <SectionTitle
        action={
          <button className="btn-v3 ghost" style={{ fontSize: 11.5 }} onClick={() => setManage(true)}>
            עריכת השגרה
          </button>
        }
      >
        שגרה יומית
      </SectionTitle>

      <Card style={{ padding: routines.length ? 8 : 16, marginBottom: 18 }}>
        {routines.length === 0 ? (
          <EmptyState icon="🛁" text="אין עדיין משימות בשגרה. הוסיפו את הראשונה בעריכת השגרה." />
        ) : (
          <div style={{ display: "grid", gap: 4 }}>
            {routines.map(routine => {
              const entry = entries.find(e => e.routine_id === routine.id);
              return (
                <div
                  key={routine.id}
                  style={{
                    display: "flex", alignItems: "center", gap: 8,
                    padding: "8px 8px", borderRadius: 10,
                    background: entry?.status === "done" ? DEF.tint : "transparent",
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 500 }}>{routine.label}</div>
                    {routine.cadence === "weekly" && (
                      <div style={{ fontSize: 10.5, color: "var(--ink4)" }}>שבועי</div>
                    )}
                    {entry && (
                      <div style={{ fontSize: 10.5, color: "var(--ink4)", marginTop: 1 }}>
                        {entry.created_by_name}
                      </div>
                    )}
                  </div>
                  <div style={{ display: "flex", gap: 4 }}>
                    {DEF.statuses.map(s => {
                      const active = entry?.status === s.id;
                      const tone = statusTone("hygiene", s.id);
                      return (
                        <button
                          key={s.id}
                          onClick={() => tick(routine, s.id)}
                          style={{
                            padding: "5px 9px", fontSize: 11, fontWeight: 500,
                            borderRadius: 8, cursor: "pointer",
                            border: `1px solid ${active ? tone : "var(--line)"}`,
                            background: active ? tone : "var(--surface)",
                            color: active ? "#fff" : "var(--ink3)",
                          }}
                        >
                          {s.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <SectionTitle>רישומים נוספים</SectionTitle>
      <div style={{ display: "grid", gap: 8, marginBottom: 14 }}>
        {extras.length === 0 ? (
          <Card><EmptyState icon="🪥" text="אין רישומים נוספים ליום הזה." /></Card>
        ) : (
          extras.map(entry => (
            <EntryCard
              key={entry.id}
              accent={DEF.color}
              lead={formatTime(entry.occurred_at) || "—"}
              title={entry.title}
              subtitle={kindLabel("hygiene", entry.kind)}
              statusLabel={statusLabel("hygiene", entry.status)}
              statusTone={statusTone("hygiene", entry.status)}
              note={entry.note}
              byline={`נרשם על ידי ${entry.created_by_name}`}
              actions={
                entry.created_by === ctx.me.user_id
                  ? <IconAction label="✕" title="מחיקה" onClick={async () => { await deleteEntry(entry.id); load(); }} />
                  : undefined
              }
            />
          ))
        )}
      </div>

      <AddButton label="הוספת רישום היגיינה" color={DEF.color} onClick={() => setOpen(true)} />

      <Sheet open={open} title="רישום היגיינה" onClose={() => setOpen(false)}>
        <div className="f-field">
          <label className="f-label">סוג</label>
          <ChipPicker options={DEF.kinds} value={kind} onChange={setKind} accent={DEF.color} />
        </div>
        <div className="f-field">
          <label className="f-label">תיאור</label>
          <input
            className="f-input"
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="לדוגמה: מקלחת לפני השינה"
          />
        </div>
        <div className="f-field">
          <label className="f-label">סטטוס</label>
          <ChipPicker options={DEF.statuses} value={status} onChange={setStatus} accent={DEF.color} />
        </div>
        <div className="f-field">
          <label className="f-label">שעה <span style={{ opacity: 0.7 }}>(לא חובה)</span></label>
          <input className="f-input" type="time" value={time} onChange={e => setTime(e.target.value)} />
        </div>
        <NoteInput value={note} onChange={setNote} />
        <button
          className="btn-v3 cp"
          onClick={saveExtra}
          disabled={busy || !title.trim()}
          style={{ width: "100%", justifyContent: "center" }}
        >
          {busy ? "שומר…" : "שמירה"}
        </button>
      </Sheet>

      <Sheet open={manage} title="עריכת השגרה" onClose={() => setManage(false)}>
        <p style={{ fontSize: 12, color: "var(--ink3)", lineHeight: 1.6, margin: "0 0 14px" }}>
          השגרה משותפת לשניכם. שינוי כאן משפיע על הרשימה בשני הבתים.
        </p>

        <div style={{ display: "grid", gap: 6, marginBottom: 16 }}>
          {routines.map(r => (
            <div key={r.id} style={{
              display: "flex", alignItems: "center", gap: 8,
              padding: "9px 11px", background: "var(--paper2)", borderRadius: 10,
            }}>
              <span style={{ flex: 1, fontSize: 13 }}>{r.label}</span>
              <span className="tag">{r.cadence === "daily" ? "יומי" : "שבועי"}</span>
              <IconAction
                label="✕"
                title="הסרה מהשגרה"
                onClick={async () => { await removeRoutine(r.id); load(); }}
              />
            </div>
          ))}
        </div>

        <div className="f-field">
          <label className="f-label">משימה חדשה</label>
          <input
            className="f-input"
            value={newRoutine}
            onChange={e => setNewRoutine(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter") addNewRoutine(); }}
            placeholder="לדוגמה: מריחת קרם לחות"
          />
        </div>
        <div className="f-field">
          <label className="f-label">תדירות</label>
          <ChipPicker
            options={[{ id: "daily", label: "יומי" }, { id: "weekly", label: "שבועי" }]}
            value={newCadence}
            onChange={v => setNewCadence(v as "daily" | "weekly")}
            accent={DEF.color}
          />
        </div>
        <button
          className="btn-v3 cp"
          onClick={addNewRoutine}
          disabled={!newRoutine.trim()}
          style={{ width: "100%", justifyContent: "center" }}
        >
          הוספה לשגרה
        </button>
      </Sheet>
    </>
  );
}
