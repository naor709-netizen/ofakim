'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase-browser';
import { useSession, parentColor, parentTint } from '@/lib/session';
import { Chip, EmptyState, ParentBadge } from '@/components/ui';
import { CARE_DOMAINS, careKindLabel, topicLabel, MESSAGE_TOPICS } from '@/lib/vocab';
import {
  ageFromBirthDate,
  formatDateTime,
  formatTime,
  relativeTime,
  todayKey,
} from '@/lib/dates';
import type { Appointment, CareEntry, CustodyDay, Expense, Message, Purchase } from '@/lib/types';

export default function DashboardPage() {
  const { profile, parents, coParent, activeChild } = useSession();
  const [today, setToday] = useState<CustodyDay | null>(null);
  const [tomorrow, setTomorrow] = useState<CustodyDay | null>(null);
  const [entries, setEntries] = useState<CareEntry[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);

  const familyId = profile?.family_id ?? null;

  const load = useCallback(async () => {
    if (!activeChild || !familyId) return;
    const sb = supabase();
    const day = todayKey();
    const next = new Date();
    next.setDate(next.getDate() + 1);
    const nextKey = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(
      next.getDate()
    ).padStart(2, '0')}`;

    const [custodyRes, careRes, apptRes, purchaseRes, expenseRes, msgRes] = await Promise.all([
      sb.from('custody_days').select('*').eq('child_id', activeChild.id).in('date', [day, nextKey]),
      sb
        .from('care_entries')
        .select('*')
        .eq('child_id', activeChild.id)
        .gte('occurred_at', new Date(`${day}T00:00:00`).toISOString())
        .order('occurred_at', { ascending: false }),
      sb
        .from('appointments')
        .select('*')
        .eq('child_id', activeChild.id)
        .eq('status', 'scheduled')
        .gte('scheduled_at', new Date().toISOString())
        .order('scheduled_at')
        .limit(3),
      sb.from('purchases').select('*').eq('child_id', activeChild.id).eq('status', 'needed'),
      sb.from('expenses').select('*').eq('child_id', activeChild.id).eq('settled', false),
      sb
        .from('messages')
        .select('*')
        .eq('family_id', familyId)
        .order('created_at', { ascending: false })
        .limit(3),
    ]);

    const custody = (custodyRes.data as CustodyDay[]) ?? [];
    setToday(custody.find((c) => c.date === day) ?? null);
    setTomorrow(custody.find((c) => c.date === nextKey) ?? null);
    setEntries((careRes.data as CareEntry[]) ?? []);
    setAppointments((apptRes.data as Appointment[]) ?? []);
    setPurchases((purchaseRes.data as Purchase[]) ?? []);
    setExpenses((expenseRes.data as Expense[]) ?? []);
    setMessages((msgRes.data as Message[]) ?? []);
    setLoading(false);
  }, [activeChild, familyId]);

  useEffect(() => {
    void load();
  }, [load]);

  const balance = useMemo(() => {
    if (!profile) return 0;
    return expenses.reduce((sum, e) => {
      const owed = (e.amount * (100 - e.split_payer_pct)) / 100;
      return e.payer_id === profile.id ? sum + owed : sum - owed;
    }, 0);
  }, [expenses, profile]);

  // A retracted entry no longer counts as logged, and a correction
  // stands in for the entry it replaced.
  const effectiveEntries = useMemo(() => {
    const superseded = new Set(
      entries.filter((e) => e.corrects_id).map((e) => e.corrects_id as string)
    );
    return entries.filter((e) => !superseded.has(e.id) && !e.is_retraction);
  }, [entries]);

  const doneToday = useMemo(
    () => new Set(effectiveEntries.map((e) => `${e.domain}:${e.kind}`)),
    [effectiveEntries]
  );

  if (!activeChild) return <EmptyState icon="◈" title="לא נבחרה ילדה" />;

  const todayParent = parents.find((p) => p.id === today?.parent_id) ?? null;
  const tomorrowParent = parents.find((p) => p.id === tomorrow?.parent_id) ?? null;
  const urgentPurchases = purchases.filter((p) => p.urgency === 'urgent');
  const age = ageFromBirthDate(activeChild.birth_date);

  return (
    <>
      <div className="mb-5">
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>
          {greeting()}, {profile?.full_name.split(' ')[0]}
        </h1>
        <p style={{ color: 'var(--ink3)', fontSize: 13.5, margin: '3px 0 0' }}>
          {activeChild.name}
          {age && ` · בת ${age}`}
          {!coParent && ' · הצד השני עדיין לא הצטרף'}
        </p>
      </div>

      {/* Who has her, today and tomorrow */}
      <div className="grid gap-3 mb-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
        <CustodyCard label="היום" parent={todayParent} note={today?.note ?? null} />
        <CustodyCard label="מחר" parent={tomorrowParent} note={tomorrow?.note ?? null} />
      </div>

      {loading ? (
        <div className="card p-8 text-center" style={{ color: 'var(--ink4)' }}>טוען…</div>
      ) : (
        <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>
          {/* Today's care */}
          <section className="card p-5">
            <SectionHead title="הטיפול היום" href="/care" action="פתיחת היומן" />

            <div className="space-y-3">
              {CARE_DOMAINS.map((domain) => {
                const domainEntries = effectiveEntries.filter((e) => e.domain === domain.id);
                return (
                  <div key={domain.id}>
                    <div className="flex items-center gap-2 mb-1.5">
                      <span
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: 999,
                          background: domain.color,
                        }}
                      />
                      <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink2)' }}>
                        {domain.label}
                      </span>
                      <span style={{ fontSize: 12, color: 'var(--ink4)' }}>
                        {domainEntries.length > 0 ? `${domainEntries.length} רישומים` : 'אין רישום'}
                      </span>
                    </div>

                    {domainEntries.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pr-4">
                        {domainEntries.slice(0, 4).map((e) => (
                          <span
                            key={e.id}
                            className="chip"
                            style={{ background: domain.tint, color: domain.color, fontSize: 11.5 }}
                          >
                            {careKindLabel(e.domain, e.kind)} · {formatTime(e.occurred_at)}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <MissingRoutine done={doneToday} />
          </section>

          {/* Upcoming appointments */}
          <section className="card p-5">
            <SectionHead title="תורים קרובים" href="/care" action="הכל" />
            {appointments.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--ink4)', margin: 0 }}>אין תורים מתוכננים.</p>
            ) : (
              <div className="space-y-2.5">
                {appointments.map((a) => {
                  const taker = parents.find((p) => p.id === a.taking_id) ?? null;
                  return (
                    <div key={a.id} className="flex items-start gap-2.5">
                      <span
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: 999,
                          background: 'var(--treatment)',
                          marginTop: 7,
                        }}
                      />
                      <div className="flex-1 min-w-0">
                        <div style={{ fontSize: 13.5, fontWeight: 600 }}>{a.title}</div>
                        <div style={{ fontSize: 12, color: 'var(--ink3)' }}>
                          {formatDateTime(a.scheduled_at)}
                        </div>
                      </div>
                      {taker ? (
                        <Chip color={parentColor(taker)} tint={parentTint(taker)}>
                          {taker.full_name.split(' ')[0]}
                        </Chip>
                      ) : (
                        <Chip color="var(--warn)" tint="#F6EBD8">
                          לא סוכם
                        </Chip>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Purchases */}
          <section className="card p-5">
            <SectionHead title="רכישות פתוחות" href="/purchases" action="הכל" />
            {purchases.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--ink4)', margin: 0 }}>אין פריטים ברשימה.</p>
            ) : (
              <>
                <div className="flex items-baseline gap-2 mb-3">
                  <span style={{ fontSize: 26, fontWeight: 700 }}>{purchases.length}</span>
                  <span style={{ fontSize: 13, color: 'var(--ink3)' }}>פריטים</span>
                  {urgentPurchases.length > 0 && (
                    <Chip color="var(--alert)" tint="#FBEAE8" dot>
                      {urgentPurchases.length} דחופים
                    </Chip>
                  )}
                </div>
                <div className="space-y-1.5">
                  {purchases.slice(0, 4).map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center gap-2"
                      style={{ fontSize: 13, color: 'var(--ink2)' }}
                    >
                      <span style={{ color: 'var(--purchases)' }}>◇</span>
                      {p.title}
                      {p.size && (
                        <span style={{ color: 'var(--ink4)', fontSize: 12 }}>· {p.size}</span>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>

          {/* Balance */}
          <section className="card p-5">
            <SectionHead title="מאזן הוצאות" href="/expenses" action="הכל" />
            {Math.abs(balance) < 0.01 ? (
              <div>
                <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--ok)' }}>מאוזן</div>
                <p style={{ fontSize: 13, color: 'var(--ink3)', margin: '2px 0 0' }}>
                  אין החזרים פתוחים.
                </p>
              </div>
            ) : (
              <div>
                <div
                  style={{
                    fontSize: 26,
                    fontWeight: 700,
                    color: balance > 0 ? 'var(--ok)' : 'var(--warn)',
                  }}
                >
                  {Math.abs(balance).toFixed(2)} ₪
                </div>
                <p style={{ fontSize: 13, color: 'var(--ink3)', margin: '2px 0 0' }}>
                  {balance > 0
                    ? `${coParent?.full_name.split(' ')[0] ?? 'הצד השני'} חייב/ת לך`
                    : `אתה חייב ל${coParent?.full_name.split(' ')[0] ?? 'צד השני'}`}
                  {' · '}
                  {expenses.length} הוצאות פתוחות
                </p>
              </div>
            )}
          </section>

          {/* Recent messages */}
          <section className="card p-5" style={{ gridColumn: '1 / -1' }}>
            <SectionHead title="הודעות אחרונות" href="/messages" action="לשיחה" />
            {messages.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--ink4)', margin: 0 }}>אין הודעות עדיין.</p>
            ) : (
              <div className="space-y-3">
                {messages.map((m) => {
                  const author = parents.find((p) => p.id === m.author_id) ?? null;
                  const spec = MESSAGE_TOPICS.find((t) => t.id === m.topic);
                  return (
                    <div key={m.id} className="flex items-start gap-2.5">
                      <ParentBadge parent={author} size={26} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            style={{ fontSize: 12.5, fontWeight: 600, color: parentColor(author) }}
                          >
                            {author?.full_name.split(' ')[0] ?? '—'}
                          </span>
                          <span
                            className="chip"
                            style={{
                              background: spec?.tint,
                              color: spec?.color,
                              fontSize: 10.5,
                              padding: '1px 7px',
                            }}
                          >
                            {topicLabel(m.topic)}
                          </span>
                          <span style={{ fontSize: 11, color: 'var(--ink4)' }}>
                            {relativeTime(m.created_at)}
                          </span>
                        </div>
                        <div
                          style={{
                            fontSize: 13.5,
                            color: 'var(--ink2)',
                            marginTop: 2,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                          }}
                        >
                          {m.body}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </>
  );
}

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'בוקר טוב';
  if (h < 17) return 'צהריים טובים';
  if (h < 21) return 'ערב טוב';
  return 'לילה טוב';
}

function CustodyCard({
  label,
  parent,
  note,
}: {
  label: string;
  parent: { id: string; full_name: string; accent: 'a' | 'b' } | null;
  note: string | null;
}) {
  return (
    <div
      className="card p-4"
      style={{
        background: parent ? parentTint(parent) : 'var(--surface)',
        borderColor: parent ? `${parentColor(parent)}33` : 'var(--line)',
      }}
    >
      <div style={{ fontSize: 12, color: 'var(--ink3)', marginBottom: 6 }}>{label}</div>
      {parent ? (
        <div className="flex items-center gap-2.5">
          <ParentBadge parent={parent as never} size={32} />
          <div>
            <div style={{ fontSize: 15, fontWeight: 700, color: parentColor(parent) }}>
              {parent.full_name}
            </div>
            {note && <div style={{ fontSize: 12, color: 'var(--ink3)' }}>{note}</div>}
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <span style={{ fontSize: 14, color: 'var(--ink4)' }}>לא סומן</span>
          <Link
            href="/calendar"
            className="no-underline"
            style={{ fontSize: 12.5, color: 'var(--pa)', fontWeight: 600 }}
          >
            סימון בלוח
          </Link>
        </div>
      )}
    </div>
  );
}

function SectionHead({ title, href, action }: { title: string; href: string; action: string }) {
  return (
    <div className="flex items-center justify-between mb-3.5">
      <h2 style={{ fontSize: 14.5, fontWeight: 700, margin: 0 }}>{title}</h2>
      <Link
        href={href}
        className="no-underline"
        style={{ fontSize: 12.5, color: 'var(--ink3)', fontWeight: 500 }}
      >
        {action} ←
      </Link>
    </div>
  );
}

/** Surfaces the routine items that have not been logged yet today. */
function MissingRoutine({ done }: { done: Set<string> }) {
  const routine = [
    { key: 'hygiene:teeth_morning', label: 'צחצוח בוקר' },
    { key: 'hygiene:teeth_evening', label: 'צחצוח ערב' },
    { key: 'hygiene:shower', label: 'מקלחת' },
    { key: 'nutrition:breakfast', label: 'ארוחת בוקר' },
    { key: 'nutrition:dinner', label: 'ארוחת ערב' },
  ];

  const missing = routine.filter((r) => !done.has(r.key));
  if (missing.length === 0) {
    return (
      <div
        className="mt-4 pt-3 flex items-center gap-2"
        style={{ borderTop: '1px solid var(--line2)', fontSize: 12.5, color: 'var(--ok)' }}
      >
        ✓ כל הפעולות השגרתיות תועדו היום
      </div>
    );
  }

  return (
    <div className="mt-4 pt-3" style={{ borderTop: '1px solid var(--line2)' }}>
      <div style={{ fontSize: 12, color: 'var(--ink3)', marginBottom: 6 }}>עדיין לא תועד היום</div>
      <div className="flex flex-wrap gap-1.5">
        {missing.map((m) => (
          <Link
            key={m.key}
            href="/care"
            className="chip no-underline"
            style={{
              background: 'var(--paper2)',
              color: 'var(--ink3)',
              border: '1px dashed var(--line)',
              fontSize: 11.5,
            }}
          >
            {m.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
