'use client';

import { useCallback, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase-browser';
import { useSession } from '@/lib/session';
import { EmptyState, Field, PageHeader } from '@/components/ui';
import {
  APPOINTMENT_TYPES,
  DOMAIN_BY_ID,
  EXPENSE_CATEGORIES,
  PURCHASE_CATEGORIES,
  careKindLabel,
  labelOf,
  topicLabel,
} from '@/lib/vocab';
import {
  addDays,
  formatDateFull,
  formatDateTime,
  formatTime,
  toDateKey,
  todayKey,
} from '@/lib/dates';
import { downloadCsv, toCsv } from '@/lib/csv';
import type {
  Appointment,
  CareEntry,
  CustodyDay,
  Expense,
  Message,
  Purchase,
} from '@/lib/types';

type SectionId = 'custody' | 'care' | 'appointments' | 'purchases' | 'expenses' | 'messages';

const SECTIONS: { id: SectionId; label: string }[] = [
  { id: 'custody', label: 'לוח משמורת' },
  { id: 'care', label: 'יומן טיפול' },
  { id: 'appointments', label: 'תורים וטיפולים' },
  { id: 'purchases', label: 'רכישות' },
  { id: 'expenses', label: 'הוצאות' },
  { id: 'messages', label: 'הודעות' },
];

interface ReportData {
  from: string;
  to: string;
  generatedAt: string;
  custody: CustodyDay[];
  care: CareEntry[];
  appointments: Appointment[];
  purchases: Purchase[];
  expenses: Expense[];
  messages: Message[];
}

export default function ExportPage() {
  const { profile, parents, activeChild } = useSession();
  const [from, setFrom] = useState(() => toDateKey(addDays(new Date(), -30)));
  const [to, setTo] = useState(todayKey());
  const [selected, setSelected] = useState<Set<SectionId>>(
    () => new Set(SECTIONS.map((s) => s.id))
  );
  const [report, setReport] = useState<ReportData | null>(null);
  const [busy, setBusy] = useState(false);

  const parentName = useCallback(
    (id: string | null) => parents.find((p) => p.id === id)?.full_name ?? '—',
    [parents]
  );

  function toggle(id: SectionId) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function generate() {
    if (!activeChild || !profile?.family_id) return;
    setBusy(true);

    const sb = supabase();
    const startIso = new Date(`${from}T00:00:00`).toISOString();
    const endIso = new Date(`${to}T23:59:59.999`).toISOString();

    const want = (id: SectionId) => selected.has(id);

    const [custodyRes, careRes, apptRes, purchaseRes, expenseRes, msgRes] = await Promise.all([
      want('custody')
        ? sb
            .from('custody_days')
            .select('*')
            .eq('child_id', activeChild.id)
            .gte('date', from)
            .lte('date', to)
            .order('date')
        : Promise.resolve({ data: [] }),
      want('care')
        ? sb
            .from('care_entries')
            .select('*')
            .eq('child_id', activeChild.id)
            .gte('occurred_at', startIso)
            .lte('occurred_at', endIso)
            .order('occurred_at')
        : Promise.resolve({ data: [] }),
      want('appointments')
        ? sb
            .from('appointments')
            .select('*')
            .eq('child_id', activeChild.id)
            .gte('scheduled_at', startIso)
            .lte('scheduled_at', endIso)
            .order('scheduled_at')
        : Promise.resolve({ data: [] }),
      want('purchases')
        ? sb
            .from('purchases')
            .select('*')
            .eq('child_id', activeChild.id)
            .gte('created_at', startIso)
            .lte('created_at', endIso)
            .order('created_at')
        : Promise.resolve({ data: [] }),
      want('expenses')
        ? sb
            .from('expenses')
            .select('*')
            .eq('child_id', activeChild.id)
            .gte('spent_on', from)
            .lte('spent_on', to)
            .order('spent_on')
        : Promise.resolve({ data: [] }),
      want('messages')
        ? sb
            .from('messages')
            .select('*')
            .eq('family_id', profile.family_id)
            .gte('created_at', startIso)
            .lte('created_at', endIso)
            .order('created_at')
        : Promise.resolve({ data: [] }),
    ]);

    setReport({
      from,
      to,
      generatedAt: new Date().toISOString(),
      custody: (custodyRes.data as CustodyDay[]) ?? [],
      care: (careRes.data as CareEntry[]) ?? [],
      appointments: (apptRes.data as Appointment[]) ?? [],
      purchases: (purchaseRes.data as Purchase[]) ?? [],
      expenses: (expenseRes.data as Expense[]) ?? [],
      messages: (msgRes.data as Message[]) ?? [],
    });
    setBusy(false);
  }

  function exportExpensesCsv() {
    if (!report) return;
    const csv = toCsv(
      ['תאריך', 'פריט', 'קטגוריה', 'סכום', 'שילם', 'אחוז המשלם', 'חוב הצד השני', 'סטטוס', 'הערות'],
      report.expenses.map((e) => [
        e.spent_on,
        e.title,
        labelOf(EXPENSE_CATEGORIES, e.category),
        e.amount.toFixed(2),
        parentName(e.payer_id),
        `${e.split_payer_pct}%`,
        ((e.amount * (100 - e.split_payer_pct)) / 100).toFixed(2),
        e.settled ? 'סגור' : 'פתוח',
        e.notes ?? '',
      ])
    );
    downloadCsv(`הוצאות-${report.from}-עד-${report.to}.csv`, csv);
  }

  if (!activeChild) return <EmptyState icon="⎙" title="לא נבחרה ילדה" />;

  return (
    <>
      <div className="no-print">
        <PageHeader
          title="ייצוא ותיעוד"
          subtitle="הפקת מסמך מרוכז של כל מה שנרשם בטווח תאריכים"
        />

        <div className="card p-5 mb-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="מתאריך">
              <input
                className="field"
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
            </Field>
            <Field label="עד תאריך">
              <input
                className="field"
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
            </Field>
          </div>

          <Field label="מה לכלול">
            <div className="flex flex-wrap gap-1.5">
              {SECTIONS.map((s) => {
                const on = selected.has(s.id);
                return (
                  <button
                    key={s.id}
                    onClick={() => toggle(s.id)}
                    className="chip"
                    style={{
                      background: on ? 'var(--ink)' : 'var(--paper2)',
                      color: on ? '#fff' : 'var(--ink3)',
                      border: 'none',
                      cursor: 'pointer',
                      padding: '6px 14px',
                    }}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          </Field>

          <div className="flex gap-2 flex-wrap">
            <button
              className="btn btn-primary"
              onClick={generate}
              disabled={busy || selected.size === 0 || from > to}
            >
              {busy ? 'מפיק…' : 'הפקת מסמך'}
            </button>
            {report && (
              <>
                <button className="btn btn-ghost" onClick={() => window.print()}>
                  הדפסה / שמירה כ-PDF
                </button>
                {report.expenses.length > 0 && (
                  <button className="btn btn-ghost" onClick={exportExpensesCsv}>
                    ייצוא הוצאות ל-CSV
                  </button>
                )}
              </>
            )}
          </div>

          {from > to && (
            <div style={{ fontSize: 12.5, color: 'var(--alert)', marginTop: 10 }}>
              תאריך ההתחלה מאוחר מתאריך הסיום.
            </div>
          )}
        </div>
      </div>

      {report && (
        <ReportDocument
          report={report}
          childName={activeChild.name}
          parentName={parentName}
          sections={selected}
        />
      )}

      <style>{`
        @media print {
          .no-print { display: none !important; }
          header, nav { display: none !important; }
          body { background: #fff; font-size: 11pt; }
          main { padding: 0 !important; max-width: none !important; }
          .report { border: none !important; box-shadow: none !important; padding: 0 !important; }
          .report-section { break-inside: avoid-page; }
          .report table { font-size: 9.5pt; }
          @page { margin: 16mm; }
        }
      `}</style>
    </>
  );
}

function ReportDocument({
  report,
  childName,
  parentName,
  sections,
}: {
  report: ReportData;
  childName: string;
  parentName: (id: string | null) => string;
  sections: Set<SectionId>;
}) {
  const custodyTally = useMemo(() => {
    const map: Record<string, number> = {};
    report.custody.forEach((c) => {
      map[c.parent_id] = (map[c.parent_id] ?? 0) + 1;
    });
    return map;
  }, [report.custody]);

  const correctionFor = useMemo(() => {
    const map = new Map<string, CareEntry>();
    report.care.forEach((e) => {
      if (e.corrects_id) map.set(e.corrects_id, e);
    });
    return map;
  }, [report.care]);

  // Corrections print beneath the entry they replace, so they are not
  // also listed as rows of their own.
  const careByDate = useMemo(() => {
    const groups: { date: string; items: CareEntry[] }[] = [];
    report.care
      .filter((e) => !e.corrects_id)
      .forEach((entry) => {
        const key = toDateKey(new Date(entry.occurred_at));
        const last = groups[groups.length - 1];
        if (last?.date === key) last.items.push(entry);
        else groups.push({ date: key, items: [entry] });
      });
    return groups;
  }, [report.care]);

  const expenseTotals = useMemo(() => {
    const perParent: Record<string, number> = {};
    let total = 0;
    report.expenses.forEach((e) => {
      perParent[e.payer_id] = (perParent[e.payer_id] ?? 0) + e.amount;
      total += e.amount;
    });
    return { perParent, total };
  }, [report.expenses]);

  const has = (id: SectionId) => sections.has(id);

  return (
    <div className="card report p-7">
      <header style={{ borderBottom: '2px solid var(--ink)', paddingBottom: 14, marginBottom: 20 }}>
        <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>
          תיעוד הורות משותפת — {childName}
        </h1>
        <div style={{ fontSize: 13, color: 'var(--ink2)', marginTop: 6 }}>
          לתקופה שבין {formatDateFull(report.from)} ובין {formatDateFull(report.to)}
        </div>
        <div style={{ fontSize: 12, color: 'var(--ink3)', marginTop: 2 }}>
          הופק ב-{formatDateTime(report.generatedAt)}
        </div>
      </header>

      {has('custody') && (
        <Section title="לוח משמורת" count={report.custody.length}>
          {report.custody.length > 0 && (
            <>
              <div className="flex flex-wrap gap-4 mb-3" style={{ fontSize: 13 }}>
                {Object.entries(custodyTally).map(([pid, days]) => (
                  <span key={pid}>
                    <strong>{parentName(pid)}:</strong> {days} ימים
                  </span>
                ))}
              </div>
              <Table
                headers={['תאריך', 'יום', 'אצל', 'סוג', 'הערה']}
                rows={report.custody.map((c) => [
                  c.date,
                  formatDateFull(c.date).split(',')[0],
                  parentName(c.parent_id),
                  c.kind === 'regular' ? 'רגיל' : c.kind,
                  c.note ?? '',
                ])}
              />
            </>
          )}
        </Section>
      )}

      {has('care') && (
        <Section title="יומן טיפול" count={report.care.length}>
          {careByDate.map((group) => (
            <div key={group.date} className="mb-3">
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  padding: '5px 0',
                  borderBottom: '1px solid var(--line)',
                  marginBottom: 5,
                }}
              >
                {formatDateFull(group.date)}
              </div>
              <table style={tableStyle}>
                <tbody>
                  {group.items.map((entry) => {
                    const correction = correctionFor.get(entry.id) ?? null;
                    const superseded = Boolean(correction);
                    const struck: React.CSSProperties = superseded
                      ? { textDecoration: 'line-through', color: 'var(--ink3)' }
                      : {};

                    return (
                      <tr key={entry.id}>
                        <td style={{ ...cellStyle, width: 48, fontWeight: 600, ...struck }}>
                          {formatTime(entry.occurred_at)}
                        </td>
                        <td style={{ ...cellStyle, width: 90, color: 'var(--ink3)' }}>
                          {DOMAIN_BY_ID[entry.domain].short}
                        </td>
                        <td style={{ ...cellStyle, width: 150, ...struck }}>
                          {careKindLabel(entry.domain, entry.kind)}
                        </td>
                        <td style={{ ...cellStyle, ...struck }}>
                          {entry.detail ?? ''}
                          {correction && (
                            <div
                              style={{
                                textDecoration: 'none',
                                color: 'var(--ink)',
                                marginTop: 3,
                                paddingInlineStart: 8,
                                borderInlineStart: '2px solid var(--warn)',
                              }}
                            >
                              <strong>
                                {correction.is_retraction ? 'בוטל' : 'תוקן'} על ידי{' '}
                                {parentName(correction.parent_id)} ב-
                                {formatDateTime(correction.created_at)}:
                              </strong>{' '}
                              {correction.is_retraction
                                ? correction.detail ?? ''
                                : `${careKindLabel(correction.domain, correction.kind)} · ${formatTime(
                                    correction.occurred_at
                                  )}${correction.detail ? ` · ${correction.detail}` : ''}`}
                            </div>
                          )}
                        </td>
                        <td style={{ ...cellStyle, width: 100, color: 'var(--ink3)' }}>
                          {parentName(entry.parent_id)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ))}
        </Section>
      )}

      {has('appointments') && (
        <Section title="תורים וטיפולים" count={report.appointments.length}>
          <Table
            headers={['מועד', 'נושא', 'סוג', 'ספק/מקום', 'מי לקח', 'סטטוס']}
            rows={report.appointments.map((a) => [
              formatDateTime(a.scheduled_at),
              a.title,
              labelOf(APPOINTMENT_TYPES, a.type),
              [a.provider, a.location].filter(Boolean).join(' · '),
              a.taking_id ? parentName(a.taking_id) : 'לא סוכם',
              a.status === 'done' ? 'בוצע' : a.status === 'cancelled' ? 'בוטל' : 'מתוכנן',
            ])}
          />
        </Section>
      )}

      {has('purchases') && (
        <Section title="רכישות" count={report.purchases.length}>
          <Table
            headers={['נוצר', 'פריט', 'קטגוריה', 'מידה', 'ביקש', 'סטטוס', 'קנה']}
            rows={report.purchases.map((p) => [
              toDateKey(new Date(p.created_at)),
              p.title,
              labelOf(PURCHASE_CATEGORIES, p.category),
              p.size ?? '',
              parentName(p.requested_by),
              p.status === 'bought' ? 'נרכש' : 'פתוח',
              p.bought_by ? parentName(p.bought_by) : '',
            ])}
          />
        </Section>
      )}

      {has('expenses') && (
        <Section title="הוצאות" count={report.expenses.length}>
          {report.expenses.length > 0 && (
            <>
              <Table
                headers={['תאריך', 'פריט', 'קטגוריה', 'סכום', 'שילם', 'חלוקה', 'להחזר', 'סטטוס']}
                rows={report.expenses.map((e) => [
                  e.spent_on,
                  e.title,
                  labelOf(EXPENSE_CATEGORIES, e.category),
                  `${e.amount.toFixed(2)} ₪`,
                  parentName(e.payer_id),
                  `${e.split_payer_pct}/${100 - e.split_payer_pct}`,
                  `${((e.amount * (100 - e.split_payer_pct)) / 100).toFixed(2)} ₪`,
                  e.settled ? 'סגור' : 'פתוח',
                ])}
              />
              <div
                className="mt-3 pt-3"
                style={{ borderTop: '1px solid var(--ink)', fontSize: 13 }}
              >
                <div style={{ fontWeight: 700, marginBottom: 4 }}>
                  סך הוצאות בתקופה: {expenseTotals.total.toFixed(2)} ₪
                </div>
                {Object.entries(expenseTotals.perParent).map(([pid, sum]) => (
                  <div key={pid} style={{ color: 'var(--ink2)' }}>
                    שולם על ידי {parentName(pid)}: {sum.toFixed(2)} ₪
                  </div>
                ))}
              </div>
            </>
          )}
        </Section>
      )}

      {has('messages') && (
        <Section title="הודעות" count={report.messages.length}>
          <div className="space-y-2">
            {report.messages.map((m) => (
              <div
                key={m.id}
                style={{
                  borderInlineStart: '3px solid var(--line)',
                  paddingInlineStart: 10,
                  paddingBlock: 3,
                }}
              >
                <div style={{ fontSize: 11.5, color: 'var(--ink3)' }}>
                  {formatDateTime(m.created_at)} · {parentName(m.author_id)} ·{' '}
                  {topicLabel(m.topic)}
                </div>
                <div style={{ fontSize: 13, whiteSpace: 'pre-wrap', marginTop: 1 }}>{m.body}</div>
              </div>
            ))}
          </div>
        </Section>
      )}

      <footer
        style={{
          marginTop: 24,
          paddingTop: 12,
          borderTop: '1px solid var(--line)',
          fontSize: 11,
          color: 'var(--ink3)',
          lineHeight: 1.7,
        }}
      >
        מסמך זה הופק אוטומטית מתוך הרישומים במערכת. כל רישום נשמר עם חותמת זמן ועם
        שם ההורה שביצע אותו. הודעות ורישומי יומן הטיפול אינם ניתנים לעריכה או
        למחיקה — תיקון נעשה בהוספת רישום חדש, ושני הרישומים מוצגים כאן זה לצד זה.
        רכישות, הוצאות וימי משמורת כן ניתנים למחיקה בידי מי שיצר אותם, ולכן ייתכן
        שרשומות שנמחקו בקטגוריות אלה אינן מופיעות במסמך.
      </footer>
    </div>
  );
}

function Section({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <section className="report-section mb-6">
      <h2
        style={{
          fontSize: 15,
          fontWeight: 700,
          margin: '0 0 8px',
          display: 'flex',
          alignItems: 'baseline',
          gap: 8,
        }}
      >
        {title}
        <span style={{ fontSize: 12, fontWeight: 400, color: 'var(--ink3)' }}>
          {count} רשומות
        </span>
      </h2>
      {count === 0 ? (
        <div style={{ fontSize: 12.5, color: 'var(--ink4)' }}>אין רישומים בתקופה זו.</div>
      ) : (
        children
      )}
    </section>
  );
}

const tableStyle: React.CSSProperties = {
  width: '100%',
  borderCollapse: 'collapse',
  fontSize: 12.5,
};

const cellStyle: React.CSSProperties = {
  padding: '4px 6px',
  textAlign: 'right',
  verticalAlign: 'top',
  borderBottom: '1px solid var(--line2)',
};

function Table({ headers, rows }: { headers: string[]; rows: string[][] }) {
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={tableStyle}>
        <thead>
          <tr>
            {headers.map((h) => (
              <th
                key={h}
                style={{
                  ...cellStyle,
                  fontWeight: 700,
                  borderBottom: '1.5px solid var(--ink)',
                  whiteSpace: 'nowrap',
                }}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((c, j) => (
                <td key={j} style={cellStyle}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
