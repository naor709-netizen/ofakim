"use client";

import { useCallback, useMemo, useState } from "react";
import { useCoParent } from "@/components/coparent/Shell";
import { useLiveQuery } from "@/components/coparent/useLiveQuery";
import EntryCard, { IconAction } from "@/components/coparent/EntryCard";
import {
  AddButton, Card, ChipPicker, EmptyState, NoteInput, SectionTitle, Sheet,
} from "@/components/coparent/ui";
import { useToast } from "@/components/Toast";
import {
  createEntry, deleteEntry, listEntries, updateEntry,
  formatDateShort, kindLabel, memberName, statusLabel, statusTone, todayKey,
  MODULES, type CpEntry,
} from "@/lib/coparent";

const DEF = MODULES.purchases;

export default function PurchasesPage() {
  const { ctx } = useCoParent();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);

  const [kind, setKind] = useState(DEF.kinds[0].id);
  const [title, setTitle] = useState("");
  const [quantity, setQuantity] = useState("");
  const [cost, setCost] = useState("");
  const [mine, setMine] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const query = useCallback(
    () => listEntries(ctx.family.id, { module: "purchases" }),
    [ctx.family.id]
  );
  const { data: entries, reload: load } = useLiveQuery<CpEntry[]>(
    ctx.family.id, "purchases", query, []
  );

  async function save() {
    if (!title.trim()) return;
    setBusy(true);
    const { error } = await createEntry(ctx, {
      module: "purchases",
      kind,
      title: title.trim(),
      detail: null,
      status: mine ? "claimed" : "needed",
      quantity: quantity.trim() || null,
      cost: cost ? Number(cost) : null,
      occurred_on: todayKey(),
      occurred_at: null,
      routine_id: null,
      assigned_to: mine ? ctx.me.user_id : null,
      note: note.trim() || null,
    });
    setBusy(false);
    if (error) { toast("שמירה נכשלה: " + error, "error"); return; }
    setOpen(false);
    setTitle(""); setQuantity(""); setCost(""); setNote(""); setMine(false);
    load();
  }

  async function claim(entry: CpEntry) {
    const { error } = await updateEntry(entry.id, {
      status: "claimed",
      assigned_to: ctx.me.user_id,
    });
    if (error) toast("העדכון נכשל: " + error, "error");
    load();
  }

  async function markBought(entry: CpEntry) {
    const { error } = await updateEntry(entry.id, {
      status: "bought",
      assigned_to: entry.assigned_to ?? ctx.me.user_id,
      occurred_on: todayKey(),
    });
    if (error) toast("העדכון נכשל: " + error, "error");
    load();
  }

  const open_ = entries.filter(e => e.status !== "bought");
  const bought = entries.filter(e => e.status === "bought");

  const monthTotals = useMemo(() => {
    const month = todayKey().slice(0, 7);
    const totals = new Map<string, number>();
    for (const e of bought) {
      if (!e.cost || !e.occurred_on.startsWith(month)) continue;
      const who = e.assigned_to ?? e.created_by;
      totals.set(who, (totals.get(who) ?? 0) + Number(e.cost));
    }
    return totals;
  }, [bought]);

  return (
    <>
      <SectionTitle>ממתין לרכישה</SectionTitle>
      <div style={{ display: "grid", gap: 8, marginBottom: 14 }}>
        {open_.length === 0 ? (
          <Card><EmptyState icon="🛒" text="אין פריטים ממתינים. הוסיפו פריט כשמשהו נגמר או חסר." /></Card>
        ) : (
          open_.map(entry => (
            <EntryCard
              key={entry.id}
              accent={DEF.color}
              title={entry.title}
              subtitle={[
                kindLabel("purchases", entry.kind),
                entry.quantity,
                entry.assigned_to ? `לקח על עצמו: ${memberName(ctx, entry.assigned_to)}` : null,
              ].filter(Boolean).join(" · ")}
              statusLabel={statusLabel("purchases", entry.status)}
              statusTone={statusTone("purchases", entry.status)}
              note={entry.note}
              byline={`ביקש/ה ${entry.created_by_name}`}
              actions={
                <>
                  {entry.status === "needed" && (
                    <IconAction label="✋" title="אני לוקח/ת על עצמי" onClick={() => claim(entry)} tone={DEF.color} />
                  )}
                  <IconAction label="✓" title="נרכש" onClick={() => markBought(entry)} tone="#1D7A4F" />
                  {entry.created_by === ctx.me.user_id && (
                    <IconAction label="✕" title="מחיקה" onClick={async () => { await deleteEntry(entry.id); load(); }} />
                  )}
                </>
              }
            />
          ))
        )}
      </div>

      <AddButton label="הוספת פריט לרכישה" color={DEF.color} onClick={() => setOpen(true)} />

      {monthTotals.size > 0 && (
        <Card style={{ marginTop: 18 }}>
          <div className="eyebrow">הוצאות החודש</div>
          <div style={{ display: "grid", gap: 6, marginTop: 10 }}>
            {ctx.members.map(m => (
              <div key={m.user_id} style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                <span>{m.display_name}</span>
                <span className="num" style={{ fontWeight: 600 }}>
                  {(monthTotals.get(m.user_id) ?? 0).toLocaleString("he-IL")} ₪
                </span>
              </div>
            ))}
          </div>
          <p style={{ fontSize: 10.5, color: "var(--ink4)", margin: "10px 0 0", lineHeight: 1.6 }}>
            מחושב מהסכומים שהוזנו בפריטים שסומנו כנרכשו החודש.
          </p>
        </Card>
      )}

      {bought.length > 0 && (
        <>
          <SectionTitle>נרכש לאחרונה</SectionTitle>
          <div style={{ display: "grid", gap: 8 }}>
            {bought.slice(0, 12).map(entry => (
              <EntryCard
                key={entry.id}
                accent="#1D7A4F"
                lead={formatDateShort(entry.occurred_on)}
                title={entry.title}
                subtitle={[
                  kindLabel("purchases", entry.kind),
                  entry.quantity,
                  entry.cost ? `${Number(entry.cost).toLocaleString("he-IL")} ₪` : null,
                ].filter(Boolean).join(" · ")}
                statusLabel="נרכש"
                statusTone="#1D7A4F"
                note={entry.note}
                byline={`נרכש על ידי ${memberName(ctx, entry.assigned_to) || entry.created_by_name}`}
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

      <Sheet open={open} title="פריט לרכישה" onClose={() => setOpen(false)}>
        <div className="f-field">
          <label className="f-label">קטגוריה</label>
          <ChipPicker options={DEF.kinds} value={kind} onChange={setKind} accent={DEF.color} />
        </div>
        <div className="f-field">
          <label className="f-label">מה צריך</label>
          <input
            className="f-input"
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="לדוגמה: נעלי ספורט מידה 32"
          />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <div className="f-field">
            <label className="f-label">כמות <span style={{ opacity: 0.7 }}>(לא חובה)</span></label>
            <input
              className="f-input"
              value={quantity}
              onChange={e => setQuantity(e.target.value)}
              placeholder="זוג אחד"
            />
          </div>
          <div className="f-field">
            <label className="f-label">עלות משוערת ₪ <span style={{ opacity: 0.7 }}>(לא חובה)</span></label>
            <input
              className="f-input"
              type="number"
              inputMode="decimal"
              min={0}
              value={cost}
              onChange={e => setCost(e.target.value)}
              placeholder="0"
            />
          </div>
        </div>
        <label style={{
          display: "flex", alignItems: "center", gap: 9, marginBottom: 12,
          fontSize: 13, cursor: "pointer",
        }}>
          <input type="checkbox" checked={mine} onChange={e => setMine(e.target.checked)} />
          אני לוקח/ת על עצמי את הרכישה
        </label>
        <NoteInput value={note} onChange={setNote} />
        <button
          className="btn-v3 cp"
          onClick={save}
          disabled={busy || !title.trim()}
          style={{ width: "100%", justifyContent: "center" }}
        >
          {busy ? "שומר…" : "הוספה לרשימה"}
        </button>
      </Sheet>
    </>
  );
}
