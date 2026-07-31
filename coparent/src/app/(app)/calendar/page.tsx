'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase-browser';
import { useSession, parentColor, parentTint } from '@/lib/session';
import { Chip, EmptyState, Field, Modal, PageHeader, ParentBadge } from '@/components/ui';
import { CUSTODY_KINDS } from '@/lib/vocab';
import {
  HE_DAYS_SHORT,
  HE_MONTHS,
  formatDateFull,
  fromDateKey,
  monthGrid,
  toDateKey,
  todayKey,
} from '@/lib/dates';
import type { CustodyDay, CustodyKind, Profile } from '@/lib/types';

export default function CalendarPage() {
  const { profile, parents, activeChild } = useSession();
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [days, setDays] = useState<Record<string, CustodyDay>>({});
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<string | null>(null);
  const [patternOpen, setPatternOpen] = useState(false);

  const load = useCallback(async () => {
    if (!activeChild) return;

    // Pull a generous window so month paging feels instant.
    const from = toDateKey(new Date(cursor.year, cursor.month - 1, 1));
    const to = toDateKey(new Date(cursor.year, cursor.month + 2, 0));

    const { data } = await supabase()
      .from('custody_days')
      .select('*')
      .eq('child_id', activeChild.id)
      .gte('date', from)
      .lte('date', to);

    const map: Record<string, CustodyDay> = {};
    (data as CustodyDay[] | null)?.forEach((d) => {
      map[d.date] = d;
    });
    setDays(map);
    setLoading(false);
  }, [activeChild, cursor]);

  useEffect(() => {
    void load();
  }, [load]);

  const cells = useMemo(() => monthGrid(cursor.year, cursor.month), [cursor]);
  const today = todayKey();

  const counts = useMemo(() => {
    const result: Record<string, number> = {};
    cells.forEach((key) => {
      if (!key) return;
      const d = days[key];
      if (d) result[d.parent_id] = (result[d.parent_id] ?? 0) + 1;
    });
    return result;
  }, [cells, days]);

  async function assign(date: string, parentId: string | null, kind: CustodyKind, note: string) {
    if (!activeChild || !profile?.family_id) return;

    const sb = supabase();

    if (!parentId) {
      await sb.from('custody_days').delete().eq('child_id', activeChild.id).eq('date', date);
      setDays((prev) => {
        const next = { ...prev };
        delete next[date];
        return next;
      });
      return;
    }

    const { data } = await sb
      .from('custody_days')
      .upsert(
        {
          family_id: profile.family_id,
          child_id: activeChild.id,
          date,
          parent_id: parentId,
          kind,
          note: note.trim() || null,
          created_by: profile.id,
        },
        { onConflict: 'child_id,date' }
      )
      .select()
      .maybeSingle();

    if (data) setDays((prev) => ({ ...prev, [date]: data as CustodyDay }));
  }

  function shift(delta: number) {
    setCursor((c) => {
      const d = new Date(c.year, c.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  }

  if (!activeChild) return <EmptyState icon="▤" title="לא נבחרה ילדה" />;

  return (
    <>
      <PageHeader
        title="לוח משמורת"
        subtitle={`אצל מי ${activeChild.name} בכל יום`}
        action={
          <button className="btn btn-ghost btn-sm" onClick={() => setPatternOpen(true)}>
            הגדרת מחזור קבוע
          </button>
        }
      />

      <div className="card p-4 mb-4">
        <div className="flex items-center justify-between mb-4">
          <button className="btn btn-ghost btn-sm" onClick={() => shift(-1)} aria-label="חודש קודם">
            ›
          </button>
          <div className="text-center">
            <div style={{ fontSize: 16, fontWeight: 700 }}>
              {HE_MONTHS[cursor.month]} {cursor.year}
            </div>
            <div className="flex gap-2 justify-center mt-1.5">
              {parents.map((p) => (
                <span key={p.id} style={{ fontSize: 11.5, color: parentColor(p) }}>
                  {p.full_name.split(' ')[0]}: {counts[p.id] ?? 0} ימים
                </span>
              ))}
            </div>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => shift(1)} aria-label="חודש הבא">
            ‹
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 mb-1">
          {HE_DAYS_SHORT.map((d, i) => (
            <div
              key={i}
              className="text-center"
              style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--ink3)', padding: '4px 0' }}
            >
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1" style={{ opacity: loading ? 0.5 : 1 }}>
          {cells.map((key, i) => {
            if (!key) return <div key={i} />;
            const entry = days[key];
            const parent = parents.find((p) => p.id === entry?.parent_id) ?? null;
            const isToday = key === today;
            const dayNum = fromDateKey(key).getDate();

            return (
              <button
                key={key}
                onClick={() => setEditing(key)}
                className="relative flex flex-col items-center justify-center rounded-lg transition-all"
                style={{
                  aspectRatio: '1',
                  minHeight: 46,
                  border: isToday ? '2px solid var(--ink)' : '1px solid var(--line2)',
                  background: parent ? parentTint(parent) : 'var(--surface)',
                  color: parent ? parentColor(parent) : 'var(--ink3)',
                  cursor: 'pointer',
                  fontWeight: parent ? 600 : 400,
                }}
              >
                <span style={{ fontSize: 14 }}>{dayNum}</span>
                {parent && (
                  <span style={{ fontSize: 9.5, opacity: 0.8, lineHeight: 1 }}>
                    {parent.full_name.split(' ')[0]}
                  </span>
                )}
                {entry?.kind && entry.kind !== 'regular' && (
                  <span
                    className="absolute top-1 left-1"
                    style={{
                      width: 5,
                      height: 5,
                      borderRadius: 999,
                      background: 'var(--warn)',
                    }}
                  />
                )}
                {entry?.note && (
                  <span
                    className="absolute top-1 right-1"
                    style={{ fontSize: 8, opacity: 0.7 }}
                  >
                    ✎
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 items-center" style={{ fontSize: 12 }}>
        {parents.map((p) => (
          <Chip key={p.id} color={parentColor(p)} tint={parentTint(p)} dot>
            {p.full_name}
          </Chip>
        ))}
        <Chip color="var(--warn)" tint="#F6EBD8" dot>
          חריגה מהמחזור
        </Chip>
      </div>

      {editing && (
        <DayEditor
          date={editing}
          entry={days[editing] ?? null}
          parents={parents}
          onClose={() => setEditing(null)}
          onSave={assign}
        />
      )}

      {patternOpen && (
        <PatternDialog
          parents={parents}
          onClose={() => setPatternOpen(false)}
          onApplied={() => {
            setPatternOpen(false);
            void load();
          }}
        />
      )}
    </>
  );
}

function DayEditor({
  date,
  entry,
  parents,
  onClose,
  onSave,
}: {
  date: string;
  entry: CustodyDay | null;
  parents: Profile[];
  onClose: () => void;
  onSave: (
    date: string,
    parentId: string | null,
    kind: CustodyKind,
    note: string
  ) => Promise<void>;
}) {
  const [parentId, setParentId] = useState(entry?.parent_id ?? '');
  const [kind, setKind] = useState<CustodyKind>(entry?.kind ?? 'regular');
  const [note, setNote] = useState(entry?.note ?? '');
  const [busy, setBusy] = useState(false);

  async function save(clear = false) {
    setBusy(true);
    await onSave(date, clear ? null : parentId || null, kind, note);
    setBusy(false);
    onClose();
  }

  return (
    <Modal open onClose={onClose} title={formatDateFull(date)} width={420}>
      <Field label="אצל מי">
        <div className="grid grid-cols-2 gap-2">
          {parents.map((p) => {
            const selected = parentId === p.id;
            return (
              <button
                key={p.id}
                onClick={() => setParentId(p.id)}
                className="flex items-center gap-2 px-3 py-2.5 rounded-xl transition-all"
                style={{
                  border: `1.5px solid ${selected ? parentColor(p) : 'var(--line)'}`,
                  background: selected ? parentTint(p) : 'var(--surface)',
                  color: selected ? parentColor(p) : 'var(--ink2)',
                  fontSize: 13.5,
                  fontWeight: selected ? 600 : 500,
                  cursor: 'pointer',
                }}
              >
                <ParentBadge parent={p} size={22} />
                {p.full_name.split(' ')[0]}
              </button>
            );
          })}
        </div>
      </Field>

      <Field label="סוג">
        <div className="flex gap-1.5 flex-wrap">
          {CUSTODY_KINDS.map((k) => (
            <button
              key={k.id}
              onClick={() => setKind(k.id)}
              className="chip"
              style={{
                background: kind === k.id ? 'var(--ink)' : 'var(--paper2)',
                color: kind === k.id ? '#fff' : 'var(--ink2)',
                border: 'none',
                cursor: 'pointer',
                padding: '5px 13px',
              }}
            >
              {k.label}
            </button>
          ))}
        </div>
      </Field>

      <Field label="הערה" hint="למשל: איסוף מהגן ב-16:00">
        <input
          className="field"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="לא חובה"
        />
      </Field>

      <div className="flex gap-2">
        <button className="btn btn-primary flex-1" disabled={busy || !parentId} onClick={() => save()}>
          שמירה
        </button>
        {entry && (
          <button
            className="btn btn-ghost"
            disabled={busy}
            onClick={() => save(true)}
            style={{ color: 'var(--alert)' }}
          >
            ניקוי
          </button>
        )}
      </div>
    </Modal>
  );
}

/**
 * Bulk-assigns a repeating custody pattern across a date range, so a
 * standard alternating-week arrangement does not have to be tapped in
 * day by day.
 */
function PatternDialog({
  parents,
  onClose,
  onApplied,
}: {
  parents: Profile[];
  onClose: () => void;
  onApplied: () => void;
}) {
  const { profile, activeChild } = useSession();
  const [mode, setMode] = useState<'alternating' | 'weekdays'>('alternating');
  const [startParent, setStartParent] = useState(parents[0]?.id ?? '');
  const [from, setFrom] = useState(todayKey());
  const [weeks, setWeeks] = useState(12);
  const [weekdayMap, setWeekdayMap] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);

  async function apply() {
    if (!profile?.family_id || !activeChild) return;
    setBusy(true);

    const rows: Omit<CustodyDay, 'id' | 'created_at'>[] = [];
    const start = fromDateKey(from);
    const otherParent = parents.find((p) => p.id !== startParent)?.id ?? startParent;

    for (let i = 0; i < weeks * 7; i++) {
      const d = new Date(start);
      d.setDate(d.getDate() + i);
      const key = toDateKey(d);

      let parentId: string | undefined;

      if (mode === 'alternating') {
        const weekIndex = Math.floor(i / 7);
        parentId = weekIndex % 2 === 0 ? startParent : otherParent;
      } else {
        parentId = weekdayMap[d.getDay()];
      }

      if (!parentId) continue;

      rows.push({
        family_id: profile.family_id,
        child_id: activeChild.id,
        date: key,
        parent_id: parentId,
        kind: 'regular',
        note: null,
        created_by: profile.id,
      });
    }

    // Chunked so a long range does not exceed the request size limit.
    for (let i = 0; i < rows.length; i += 200) {
      await supabase()
        .from('custody_days')
        .upsert(rows.slice(i, i + 200), { onConflict: 'child_id,date' });
    }

    setBusy(false);
    onApplied();
  }

  return (
    <Modal open onClose={onClose} title="הגדרת מחזור קבוע" width={480}>
      <p style={{ fontSize: 13, color: 'var(--ink3)', margin: '0 0 16px' }}>
        המחזור ימלא את הימים בטווח שתבחרו. ימים שכבר סומנו ידנית — יידרסו.
      </p>

      <Field label="סוג מחזור">
        <div className="flex gap-1.5">
          {([
            ['alternating', 'שבוע-שבוע'],
            ['weekdays', 'לפי ימים בשבוע'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setMode(id)}
              className="chip"
              style={{
                background: mode === id ? 'var(--ink)' : 'var(--paper2)',
                color: mode === id ? '#fff' : 'var(--ink2)',
                border: 'none',
                cursor: 'pointer',
                padding: '6px 14px',
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </Field>

      {mode === 'alternating' ? (
        <Field label="השבוע הראשון אצל">
          <select
            className="field"
            value={startParent}
            onChange={(e) => setStartParent(e.target.value)}
          >
            {parents.map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name}
              </option>
            ))}
          </select>
        </Field>
      ) : (
        <Field label="שיוך ימים" hint="ימים שלא תשייכו יישארו ריקים">
          <div className="space-y-1.5">
            {HE_DAYS_SHORT.map((label, dayIndex) => (
              <div key={dayIndex} className="flex items-center gap-2">
                <span style={{ width: 62, fontSize: 13, color: 'var(--ink2)' }}>יום {label}</span>
                <div className="flex gap-1 flex-1">
                  {parents.map((p) => {
                    const selected = weekdayMap[dayIndex] === p.id;
                    return (
                      <button
                        key={p.id}
                        onClick={() =>
                          setWeekdayMap((m) => {
                            const next = { ...m };
                            if (selected) delete next[dayIndex];
                            else next[dayIndex] = p.id;
                            return next;
                          })
                        }
                        className="flex-1 py-1.5 rounded-lg"
                        style={{
                          fontSize: 12,
                          fontWeight: selected ? 600 : 500,
                          border: `1px solid ${selected ? parentColor(p) : 'var(--line)'}`,
                          background: selected ? parentTint(p) : 'var(--surface)',
                          color: selected ? parentColor(p) : 'var(--ink3)',
                          cursor: 'pointer',
                        }}
                      >
                        {p.full_name.split(' ')[0]}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </Field>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Field label="מתאריך">
          <input
            className="field"
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </Field>
        <Field label="למשך (שבועות)">
          <input
            className="field"
            type="number"
            min={1}
            max={52}
            value={weeks}
            onChange={(e) => setWeeks(Math.min(52, Math.max(1, Number(e.target.value) || 1)))}
          />
        </Field>
      </div>

      <button className="btn btn-primary w-full" disabled={busy} onClick={apply}>
        {busy ? 'מחיל…' : `החלה על ${weeks} שבועות`}
      </button>
    </Modal>
  );
}
