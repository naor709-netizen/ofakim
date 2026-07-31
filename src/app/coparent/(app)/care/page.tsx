"use client";

import { useCallback, useState } from "react";
import { useCoParent } from "@/components/coparent/Shell";
import { useLiveQuery } from "@/components/coparent/useLiveQuery";
import EntryCard, { IconAction } from "@/components/coparent/EntryCard";
import {
  AddButton, Card, ChipPicker, EmptyState, NoteInput, SectionTitle, Sheet,
} from "@/components/coparent/ui";
import { useToast } from "@/components/Toast";
import {
  createEntry, deleteEntry, listEntries, updateEntry,
  formatDateShort, formatTime, kindLabel, memberName, statusLabel, statusTone, todayKey,
  MODULES, type CpEntry,
} from "@/lib/coparent";

const DEF = MODULES.care;

export default function CarePage() {
  const { ctx } = useCoParent();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);

  const [kind, setKind] = useState(DEF.kinds[0].id);
  const [title, setTitle] = useState("");
  const [provider, setProvider] = useState("");
  const [date, setDate] = useState(todayKey());
  const [time, setTime] = useState("");
  const [escort, setEscort] = useState<string>("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const query = useCallback(
    () => listEntries(ctx.family.id, { module: "care" }),
    [ctx.family.id]
  );
  const { data: entries, reload: load } = useLiveQuery<CpEntry[]>(ctx.family.id, "care", query, []);

  async function save() {
    if (!title.trim()) return;
    setBusy(true);
    const { error } = await createEntry(ctx, {
      module: "care",
      kind,
      title: title.trim(),
      detail: provider.trim() || null,
      status: date >= todayKey() ? "scheduled" : "done",
      quantity: null,
      cost: null,
      occurred_on: date,
      occurred_at: time || null,
      routine_id: null,
      assigned_to: escort || null,
      note: note.trim() || null,
    });
    setBusy(false);
    if (error) { toast("שמירה נכשלה: " + error, "error"); return; }
    setOpen(false);
    setTitle(""); setProvider(""); setTime(""); setNote(""); setEscort(""); setDate(todayKey());
    load();
  }

  async function setStatus(entry: CpEntry, status: string) {
    const { error } = await updateEntry(entry.id, { status });
    if (error) toast("העדכון נכשל: " + error, "error");
    load();
  }

  const today = todayKey();
  const upcoming = entries
    .filter(e => e.status === "scheduled" && e.occurred_on >= today)
    .sort((a, b) => a.occurred_on.localeCompare(b.occurred_on));
  const past = entries.filter(e => !(e.status === "scheduled" && e.occurred_on >= today));

  function subtitleFor(entry: CpEntry) {
    return [
      kindLabel("care", entry.kind),
      entry.detail,
      entry.occurred_at ? formatTime(entry.occurred_at) : null,
      entry.assigned_to ? `מלווה: ${memberName(ctx, entry.assigned_to)}` : null,
    ].filter(Boolean).join(" · ");
  }

  return (
    <>
      <SectionTitle>תורים קרובים</SectionTitle>
      <div style={{ display: "grid", gap: 8, marginBottom: 14 }}>
        {upcoming.length === 0 ? (
          <Card><EmptyState icon="🩺" text="אין תורים קרובים." /></Card>
        ) : (
          upcoming.map(entry => (
            <EntryCard
              key={entry.id}
              accent={DEF.color}
              lead={formatDateShort(entry.occurred_on)}
              title={entry.title}
              subtitle={subtitleFor(entry)}
              statusLabel={statusLabel("care", entry.status)}
              statusTone={statusTone("care", entry.status)}
              note={entry.note}
              byline={`נקבע על ידי ${entry.created_by_name}`}
              actions={
                <>
                  <IconAction label="✓" title="התקיים" onClick={() => setStatus(entry, "done")} tone="#1D7A4F" />
                  <IconAction label="⊘" title="בוטל" onClick={() => setStatus(entry, "cancelled")} tone="#B4472F" />
                  {entry.created_by === ctx.me.user_id && (
                    <IconAction label="✕" title="מחיקה" onClick={async () => { await deleteEntry(entry.id); load(); }} />
                  )}
                </>
              }
            />
          ))
        )}
      </div>

      <AddButton label="הוספת תור או טיפול" color={DEF.color} onClick={() => setOpen(true)} />

      {past.length > 0 && (
        <>
          <SectionTitle>היסטוריה</SectionTitle>
          <div style={{ display: "grid", gap: 8 }}>
            {past.slice(0, 15).map(entry => (
              <EntryCard
                key={entry.id}
                accent="var(--ink4)"
                lead={formatDateShort(entry.occurred_on)}
                title={entry.title}
                subtitle={subtitleFor(entry)}
                statusLabel={statusLabel("care", entry.status)}
                statusTone={statusTone("care", entry.status)}
                note={entry.note}
                byline={`נרשם על ידי ${entry.created_by_name}`}
                actions={
                  entry.created_by === ctx.me.user_id
                    ? <IconAction label="✕" title="מחיקה" onClick={async () => { await deleteEntry(entry.id); load(); }} />
                    : undefined
                }
              />
            ))}
          </div>
        </>
      )}

      <Sheet open={open} title="תור או טיפול" onClose={() => setOpen(false)}>
        <div className="f-field">
          <label className="f-label">סוג</label>
          <ChipPicker options={DEF.kinds} value={kind} onChange={setKind} accent={DEF.color} />
        </div>
        <div className="f-field">
          <label className="f-label">כותרת</label>
          <input
            className="f-input"
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="לדוגמה: בדיקת שיניים תקופתית"
          />
        </div>
        <div className="f-field">
          <label className="f-label">מטפל/ת או מקום <span style={{ opacity: 0.7 }}>(לא חובה)</span></label>
          <input
            className="f-input"
            value={provider}
            onChange={e => setProvider(e.target.value)}
            placeholder="לדוגמה: ד״ר לוי, מרפאת כללית"
          />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <div className="f-field">
            <label className="f-label">תאריך</label>
            <input className="f-input" type="date" value={date} onChange={e => setDate(e.target.value)} />
          </div>
          <div className="f-field">
            <label className="f-label">שעה <span style={{ opacity: 0.7 }}>(לא חובה)</span></label>
            <input className="f-input" type="time" value={time} onChange={e => setTime(e.target.value)} />
          </div>
        </div>
        <div className="f-field">
          <label className="f-label">מי מלווה</label>
          <ChipPicker
            options={[
              { id: "", label: "טרם סוכם" },
              ...ctx.members.map(m => ({ id: m.user_id, label: m.display_name })),
            ]}
            value={escort}
            onChange={setEscort}
            accent={DEF.color}
          />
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
