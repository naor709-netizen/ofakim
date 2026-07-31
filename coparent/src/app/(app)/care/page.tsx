'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase-browser';
import { useSession, parentColor, parentTint } from '@/lib/session';
import { Chip, EmptyState, Field, Modal, PageHeader, ParentBadge } from '@/components/ui';
import { CARE_DOMAINS, DOMAIN_BY_ID, careKindLabel, APPOINTMENT_TYPES, labelOf } from '@/lib/vocab';
import {
  addDays,
  formatDateFull,
  formatDateTime,
  formatTime,
  relativeTime,
  toDateKey,
  todayKey,
} from '@/lib/dates';
import type { Appointment, CareDomain, CareEntry } from '@/lib/types';

type Tab = CareDomain | 'upcoming';

export default function CarePage() {
  const { profile, parents, activeChild } = useSession();
  const [tab, setTab] = useState<Tab>('nutrition');
  const [date, setDate] = useState(todayKey());
  const [entries, setEntries] = useState<CareEntry[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [logging, setLogging] = useState<{ domain: CareDomain; kind: string } | null>(null);
  const [correcting, setCorrecting] = useState<{
    entry: CareEntry;
    mode: 'correct' | 'retract';
  } | null>(null);
  const [apptOpen, setApptOpen] = useState(false);

  const load = useCallback(async () => {
    if (!activeChild) return;
    const sb = supabase();

    const dayStart = new Date(`${date}T00:00:00`).toISOString();
    const dayEnd = new Date(`${date}T23:59:59.999`).toISOString();

    const [entriesRes, apptRes] = await Promise.all([
      sb
        .from('care_entries')
        .select('*')
        .eq('child_id', activeChild.id)
        .gte('occurred_at', dayStart)
        .lte('occurred_at', dayEnd)
        .order('occurred_at', { ascending: false }),
      sb
        .from('appointments')
        .select('*')
        .eq('child_id', activeChild.id)
        .eq('status', 'scheduled')
        .gte('scheduled_at', new Date().toISOString())
        .order('scheduled_at')
        .limit(30),
    ]);

    setEntries((entriesRes.data as CareEntry[]) ?? []);
    setAppointments((apptRes.data as Appointment[]) ?? []);
    setLoading(false);
  }, [activeChild, date]);

  useEffect(() => {
    void load();
  }, [load]);

  // Live updates so the other parent's entries appear without a refresh.
  useEffect(() => {
    if (!activeChild) return;
    const channel = supabase()
      .channel(`care-${activeChild.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'care_entries', filter: `child_id=eq.${activeChild.id}` },
        () => void load()
      )
      .subscribe();

    return () => {
      void supabase().removeChannel(channel);
    };
  }, [activeChild, load]);

  const byDomain = useMemo(() => {
    const map: Record<CareDomain, CareEntry[]> = {
      nutrition: [],
      hygiene: [],
      treatment: [],
    };
    entries.forEach((e) => map[e.domain]?.push(e));
    return map;
  }, [entries]);

  async function logEntry(
    domain: CareDomain,
    kind: string,
    detail: string,
    time: string,
    opts?: { correctsId?: string; isRetraction?: boolean }
  ) {
    if (!profile?.family_id || !activeChild) return;

    const occurredAt = new Date(`${date}T${time || '12:00'}:00`).toISOString();

    const { data } = await supabase()
      .from('care_entries')
      .insert({
        family_id: profile.family_id,
        child_id: activeChild.id,
        parent_id: profile.id,
        domain,
        kind,
        occurred_at: occurredAt,
        detail: detail.trim() || null,
        corrects_id: opts?.correctsId ?? null,
        is_retraction: opts?.isRetraction ?? false,
      })
      .select()
      .maybeSingle();

    if (data) setEntries((prev) => [data as CareEntry, ...prev]);
  }

  if (!activeChild) return <EmptyState icon="✚" title="לא נבחרה ילדה" />;

  const isToday = date === todayKey();

  return (
    <>
      <PageHeader
        title="יומן טיפול"
        subtitle={`מה נעשה עבור ${activeChild.name}, ומתי`}
      />

      <div className="flex gap-1 mb-4 overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
        {CARE_DOMAINS.map((d) => (
          <button
            key={d.id}
            onClick={() => setTab(d.id)}
            className="px-4 py-2 rounded-xl whitespace-nowrap transition-all"
            style={{
              fontSize: 13.5,
              fontWeight: tab === d.id ? 600 : 500,
              border: `1px solid ${tab === d.id ? d.color : 'var(--line)'}`,
              background: tab === d.id ? d.tint : 'var(--surface)',
              color: tab === d.id ? d.color : 'var(--ink3)',
              cursor: 'pointer',
            }}
          >
            {d.label}
            {byDomain[d.id].length > 0 && (
              <span style={{ opacity: 0.6, marginInlineStart: 5 }}>{byDomain[d.id].length}</span>
            )}
          </button>
        ))}
        <button
          onClick={() => setTab('upcoming')}
          className="px-4 py-2 rounded-xl whitespace-nowrap transition-all"
          style={{
            fontSize: 13.5,
            fontWeight: tab === 'upcoming' ? 600 : 500,
            border: `1px solid ${tab === 'upcoming' ? 'var(--ink)' : 'var(--line)'}`,
            background: tab === 'upcoming' ? 'var(--paper2)' : 'var(--surface)',
            color: tab === 'upcoming' ? 'var(--ink)' : 'var(--ink3)',
            cursor: 'pointer',
          }}
        >
          תורים קרובים
          {appointments.length > 0 && (
            <span style={{ opacity: 0.6, marginInlineStart: 5 }}>{appointments.length}</span>
          )}
        </button>
      </div>

      {tab === 'upcoming' ? (
        <UpcomingAppointments
          appointments={appointments}
          onAdd={() => setApptOpen(true)}
          onChanged={load}
        />
      ) : (
        <>
          <div className="card p-3 mb-4 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setDate(toDateKey(addDays(new Date(`${date}T12:00`), -1)))}
              >
                ›
              </button>
              <input
                type="date"
                className="field"
                value={date}
                max={todayKey()}
                onChange={(e) => setDate(e.target.value)}
                style={{ width: 'auto', padding: '6px 10px', fontSize: 13 }}
              />
              <button
                className="btn btn-ghost btn-sm"
                disabled={isToday}
                onClick={() => setDate(toDateKey(addDays(new Date(`${date}T12:00`), 1)))}
              >
                ‹
              </button>
            </div>
            <div style={{ fontSize: 13, color: 'var(--ink3)' }}>
              {isToday ? 'היום' : formatDateFull(date)}
            </div>
          </div>

          <QuickLog
            domain={tab as CareDomain}
            onPick={(kind) => setLogging({ domain: tab as CareDomain, kind })}
          />

          <DayLog
            entries={byDomain[tab as CareDomain]}
            loading={loading}
            parents={parents}
            currentUserId={profile?.id}
            onCorrect={(entry) => setCorrecting({ entry, mode: 'correct' })}
            onRetract={(entry) => setCorrecting({ entry, mode: 'retract' })}
          />
        </>
      )}

      {logging && (
        <LogDialog
          domain={logging.domain}
          kind={logging.kind}
          date={date}
          onClose={() => setLogging(null)}
          onSave={logEntry}
        />
      )}

      {correcting && (
        <CorrectionDialog
          entry={correcting.entry}
          mode={correcting.mode}
          onClose={() => setCorrecting(null)}
          onSave={logEntry}
        />
      )}

      {apptOpen && <AppointmentDialog onClose={() => setApptOpen(false)} onSaved={load} />}
    </>
  );
}

function QuickLog({
  domain,
  onPick,
}: {
  domain: CareDomain;
  onPick: (kind: string) => void;
}) {
  const spec = DOMAIN_BY_ID[domain];
  return (
    <div className="card p-4 mb-4">
      <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--ink3)', marginBottom: 10 }}>
        רישום מהיר
      </div>
      <div className="flex flex-wrap gap-2">
        {spec.kinds.map((k) => (
          <button
            key={k.id}
            onClick={() => onPick(k.id)}
            className="px-3.5 py-2 rounded-xl transition-all"
            style={{
              fontSize: 13,
              fontWeight: 500,
              border: `1px solid ${spec.color}33`,
              background: spec.tint,
              color: spec.color,
              cursor: 'pointer',
            }}
          >
            + {k.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function DayLog({
  entries,
  loading,
  parents,
  currentUserId,
  onCorrect,
  onRetract,
}: {
  entries: CareEntry[];
  loading: boolean;
  parents: { id: string; full_name: string; accent: 'a' | 'b' }[];
  currentUserId?: string;
  onCorrect: (entry: CareEntry) => void;
  onRetract: (entry: CareEntry) => void;
}) {
  // A correction renders underneath the entry it supersedes, not as a
  // row of its own, so the log reads as "this, changed to that".
  const correctionFor = useMemo(() => {
    const map = new Map<string, CareEntry>();
    entries.forEach((e) => {
      if (e.corrects_id) map.set(e.corrects_id, e);
    });
    return map;
  }, [entries]);

  const topLevel = useMemo(() => entries.filter((e) => !e.corrects_id), [entries]);

  if (loading) {
    return <div className="card p-8 text-center" style={{ color: 'var(--ink4)' }}>טוען…</div>;
  }

  if (topLevel.length === 0) {
    return (
      <EmptyState
        icon="○"
        title="אין רישומים ליום הזה"
        hint="השתמשו ברישום המהיר למעלה. כל רישום נשמר עם שעה ועם שם ההורה שרשם אותו."
      />
    );
  }

  return (
    <div className="card divide-y" style={{ borderColor: 'var(--line2)' }}>
      {topLevel.map((entry) => {
        const parent = parents.find((p) => p.id === entry.parent_id) ?? null;
        const spec = DOMAIN_BY_ID[entry.domain];
        const mine = entry.parent_id === currentUserId;
        const correction = correctionFor.get(entry.id) ?? null;
        const superseded = Boolean(correction);

        return (
          <div key={entry.id} className="px-4 py-3">
            <div className="flex items-start gap-3">
              <div
                className="rounded-lg flex items-center justify-center shrink-0"
                style={{
                  width: 42,
                  padding: '4px 0',
                  background: superseded ? 'var(--paper2)' : spec.tint,
                  color: superseded ? 'var(--ink4)' : spec.color,
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                {formatTime(entry.occurred_at)}
              </div>

              <div className="flex-1 min-w-0" style={{ opacity: superseded ? 0.55 : 1 }}>
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    style={{
                      fontSize: 14,
                      fontWeight: 600,
                      textDecoration: superseded ? 'line-through' : 'none',
                    }}
                  >
                    {careKindLabel(entry.domain, entry.kind)}
                  </span>
                  {correction?.is_retraction && (
                    <Chip color="var(--alert)" tint="#FBEAE8">
                      בוטל
                    </Chip>
                  )}
                  {correction && !correction.is_retraction && (
                    <Chip color="var(--warn)" tint="#F6EBD8">
                      תוקן
                    </Chip>
                  )}
                </div>

                {entry.detail && (
                  <div
                    style={{
                      fontSize: 13,
                      color: 'var(--ink2)',
                      marginTop: 2,
                      textDecoration: superseded ? 'line-through' : 'none',
                    }}
                  >
                    {entry.detail}
                  </div>
                )}

                <div className="flex items-center gap-1.5 mt-1.5">
                  <ParentBadge parent={parent as never} size={16} />
                  <span style={{ fontSize: 11.5, color: 'var(--ink3)' }}>
                    {parent?.full_name ?? 'לא ידוע'}
                  </span>
                </div>
              </div>

              {mine && !superseded && (
                <div className="flex flex-col gap-1 shrink-0">
                  <button
                    onClick={() => onCorrect(entry)}
                    className="btn btn-ghost btn-sm"
                    style={{ padding: '3px 9px', fontSize: 12 }}
                  >
                    תיקון
                  </button>
                  <button
                    onClick={() => onRetract(entry)}
                    className="btn btn-ghost btn-sm"
                    style={{ padding: '3px 9px', fontSize: 12, color: 'var(--alert)' }}
                  >
                    ביטול
                  </button>
                </div>
              )}
            </div>

            {correction && (
              <CorrectionRow
                correction={correction}
                parents={parents}
                domain={entry.domain}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function CorrectionRow({
  correction,
  parents,
  domain,
}: {
  correction: CareEntry;
  parents: { id: string; full_name: string; accent: 'a' | 'b' }[];
  domain: CareDomain;
}) {
  const author = parents.find((p) => p.id === correction.parent_id) ?? null;
  const spec = DOMAIN_BY_ID[domain];
  const retracted = correction.is_retraction;

  return (
    <div
      className="flex items-start gap-3 mt-2.5 pt-2.5"
      style={{
        borderTop: '1px dashed var(--line)',
        marginInlineStart: 12,
        paddingInlineStart: 12,
      }}
    >
      <div
        className="rounded-lg flex items-center justify-center shrink-0"
        style={{
          width: 42,
          padding: '4px 0',
          background: retracted ? '#FBEAE8' : spec.tint,
          color: retracted ? 'var(--alert)' : spec.color,
          fontSize: 12,
          fontWeight: 700,
        }}
      >
        {retracted ? '—' : formatTime(correction.occurred_at)}
      </div>

      <div className="flex-1 min-w-0">
        <div style={{ fontSize: 12, color: 'var(--ink3)', marginBottom: 1 }}>
          {retracted ? 'בוטל על ידי' : 'תוקן על ידי'} {author?.full_name ?? '—'} ·{' '}
          {relativeTime(correction.created_at)}
        </div>
        {!retracted && (
          <div style={{ fontSize: 14, fontWeight: 600 }}>
            {careKindLabel(correction.domain, correction.kind)}
          </div>
        )}
        {correction.detail && (
          <div style={{ fontSize: 13, color: 'var(--ink2)', marginTop: 1 }}>
            {correction.detail}
          </div>
        )}
      </div>
    </div>
  );
}

function LogDialog({
  domain,
  kind,
  date,
  onClose,
  onSave,
}: {
  domain: CareDomain;
  kind: string;
  date: string;
  onClose: () => void;
  onSave: (domain: CareDomain, kind: string, detail: string, time: string) => Promise<void>;
}) {
  const spec = DOMAIN_BY_ID[domain];
  const kindSpec = spec.kinds.find((k) => k.id === kind);
  const [detail, setDetail] = useState('');
  const [time, setTime] = useState(() => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  });
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    await onSave(domain, kind, detail, time);
    setBusy(false);
    onClose();
  }

  return (
    <Modal open onClose={onClose} title={kindSpec?.label ?? kind} width={420}>
      <Field label="שעה">
        <input
          className="field"
          type="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
        />
      </Field>

      <Field label="פירוט" hint={`נשמר לצפיית שני ההורים · ${formatDateFull(date)}`}>
        <textarea
          className="field"
          rows={3}
          value={detail}
          onChange={(e) => setDetail(e.target.value)}
          placeholder={kindSpec?.hint}
          autoFocus
          style={{ resize: 'vertical' }}
        />
      </Field>

      <button
        className="btn w-full"
        disabled={busy}
        onClick={save}
        style={{ background: spec.color, color: '#fff' }}
      >
        {busy ? 'שומר…' : 'רישום'}
      </button>
    </Modal>
  );
}

/**
 * Corrections and retractions are new rows, never edits. The original
 * stays in the log, so both parents can see what changed.
 */
function CorrectionDialog({
  entry,
  mode,
  onClose,
  onSave,
}: {
  entry: CareEntry;
  mode: 'correct' | 'retract';
  onClose: () => void;
  onSave: (
    domain: CareDomain,
    kind: string,
    detail: string,
    time: string,
    opts?: { correctsId?: string; isRetraction?: boolean }
  ) => Promise<void>;
}) {
  const spec = DOMAIN_BY_ID[entry.domain];
  const [kind, setKind] = useState(entry.kind);
  const [detail, setDetail] = useState(mode === 'correct' ? (entry.detail ?? '') : '');
  const [time, setTime] = useState(formatTime(entry.occurred_at));
  const [busy, setBusy] = useState(false);

  const retract = mode === 'retract';

  async function save() {
    setBusy(true);
    await onSave(
      entry.domain,
      retract ? entry.kind : kind,
      detail,
      retract ? formatTime(entry.occurred_at) : time,
      { correctsId: entry.id, isRetraction: retract }
    );
    setBusy(false);
    onClose();
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={retract ? 'ביטול רישום' : 'תיקון רישום'}
      width={440}
    >
      <div
        className="mb-4 p-3 rounded-xl"
        style={{ background: 'var(--paper2)', fontSize: 13 }}
      >
        <div style={{ color: 'var(--ink3)', fontSize: 11.5, marginBottom: 2 }}>הרישום המקורי</div>
        <div style={{ fontWeight: 600 }}>
          {careKindLabel(entry.domain, entry.kind)} · {formatTime(entry.occurred_at)}
        </div>
        {entry.detail && <div style={{ color: 'var(--ink2)' }}>{entry.detail}</div>}
      </div>

      <p style={{ fontSize: 12.5, color: 'var(--ink3)', margin: '0 0 16px', lineHeight: 1.7 }}>
        {retract
          ? 'הרישום המקורי יישאר ביומן ויסומן כמבוטל. כתבו למה — כך הצד השני יודע מה קרה.'
          : 'הרישום המקורי יישאר ביומן, והתיקון יופיע מתחתיו. אי אפשר למחוק רישום.'}
      </p>

      {!retract && (
        <>
          <Field label="סוג">
            <select className="field" value={kind} onChange={(e) => setKind(e.target.value)}>
              {spec.kinds.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.label}
                </option>
              ))}
            </select>
          </Field>

          <Field label="שעה">
            <input
              className="field"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </Field>
        </>
      )}

      <Field label={retract ? 'סיבת הביטול' : 'פירוט מתוקן'}>
        <textarea
          className="field"
          rows={3}
          value={detail}
          onChange={(e) => setDetail(e.target.value)}
          placeholder={retract ? 'למשל: נרשם בטעות על היום הלא נכון' : undefined}
          autoFocus
          style={{ resize: 'vertical' }}
        />
      </Field>

      <button
        className="btn w-full"
        disabled={busy || (retract && detail.trim().length < 2)}
        onClick={save}
        style={{ background: retract ? 'var(--alert)' : spec.color, color: '#fff' }}
      >
        {busy ? 'שומר…' : retract ? 'ביטול הרישום' : 'שמירת התיקון'}
      </button>
    </Modal>
  );
}

function UpcomingAppointments({
  appointments,
  onAdd,
  onChanged,
}: {
  appointments: Appointment[];
  onAdd: () => void;
  onChanged: () => void;
}) {
  const { parents } = useSession();

  async function markDone(id: string) {
    await supabase().from('appointments').update({ status: 'done' }).eq('id', id);
    onChanged();
  }

  async function cancel(id: string) {
    await supabase().from('appointments').update({ status: 'cancelled' }).eq('id', id);
    onChanged();
  }

  return (
    <>
      <div className="flex justify-end mb-3">
        <button className="btn btn-primary btn-sm" onClick={onAdd}>
          + תור חדש
        </button>
      </div>

      {appointments.length === 0 ? (
        <EmptyState
          icon="◷"
          title="אין תורים מתוכננים"
          hint="רשמו כאן תורים לרופא, טיפולים או אבחונים — שני ההורים יראו מי לוקח ומתי."
        />
      ) : (
        <div className="space-y-2">
          {appointments.map((a) => {
            const taker = parents.find((p) => p.id === a.taking_id) ?? null;
            return (
              <div key={a.id} className="card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span style={{ fontSize: 15, fontWeight: 600 }}>{a.title}</span>
                      <Chip color="var(--treatment)" tint="var(--treatment-l)">
                        {labelOf(APPOINTMENT_TYPES, a.type)}
                      </Chip>
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--ink2)' }}>
                      {formatDateTime(a.scheduled_at)}
                      {a.location && ` · ${a.location}`}
                      {a.provider && ` · ${a.provider}`}
                    </div>
                    {a.notes && (
                      <div style={{ fontSize: 12.5, color: 'var(--ink3)', marginTop: 4 }}>
                        {a.notes}
                      </div>
                    )}
                    <div className="mt-2">
                      {taker ? (
                        <Chip color={parentColor(taker)} tint={parentTint(taker)} dot>
                          לוקח/ת: {taker.full_name}
                        </Chip>
                      ) : (
                        <Chip color="var(--warn)" tint="#F6EBD8" dot>
                          עדיין לא סוכם מי לוקח
                        </Chip>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5 shrink-0">
                    <button className="btn btn-ghost btn-sm" onClick={() => markDone(a.id)}>
                      בוצע
                    </button>
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={() => cancel(a.id)}
                      style={{ color: 'var(--alert)' }}
                    >
                      ביטול
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

function AppointmentDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { profile, parents, activeChild } = useSession();
  const [title, setTitle] = useState('');
  const [type, setType] = useState('doctor');
  const [date, setDate] = useState(todayKey());
  const [time, setTime] = useState('09:00');
  const [location, setLocation] = useState('');
  const [provider, setProvider] = useState('');
  const [takingId, setTakingId] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!profile?.family_id || !activeChild) return;
    setBusy(true);

    await supabase()
      .from('appointments')
      .insert({
        family_id: profile.family_id,
        child_id: activeChild.id,
        title: title.trim(),
        type,
        scheduled_at: new Date(`${date}T${time}:00`).toISOString(),
        location: location.trim() || null,
        provider: provider.trim() || null,
        taking_id: takingId || null,
        notes: notes.trim() || null,
        created_by: profile.id,
      });

    setBusy(false);
    onSaved();
    onClose();
  }

  return (
    <Modal open onClose={onClose} title="תור חדש">
      <Field label="נושא">
        <input
          className="field"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="למשל: ביקורת שיניים"
          autoFocus
        />
      </Field>

      <Field label="סוג">
        <select className="field" value={type} onChange={(e) => setType(e.target.value)}>
          {APPOINTMENT_TYPES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="תאריך">
          <input
            className="field"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </Field>
        <Field label="שעה">
          <input
            className="field"
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="מקום">
          <input
            className="field"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="לא חובה"
          />
        </Field>
        <Field label="שם הרופא/מטפל">
          <input
            className="field"
            value={provider}
            onChange={(e) => setProvider(e.target.value)}
            placeholder="לא חובה"
          />
        </Field>
      </div>

      <Field label="מי לוקח" hint="אפשר להשאיר ריק ולסכם בהמשך">
        <select className="field" value={takingId} onChange={(e) => setTakingId(e.target.value)}>
          <option value="">עדיין לא סוכם</option>
          {parents.map((p) => (
            <option key={p.id} value={p.id}>
              {p.full_name}
            </option>
          ))}
        </select>
      </Field>

      <Field label="הערות">
        <textarea
          className="field"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="לא חובה"
          style={{ resize: 'vertical' }}
        />
      </Field>

      <button
        className="btn btn-primary w-full"
        disabled={busy || title.trim().length < 2}
        onClick={save}
      >
        {busy ? 'שומר…' : 'שמירה'}
      </button>
    </Modal>
  );
}
