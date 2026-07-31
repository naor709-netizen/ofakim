'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase-browser';
import { useSession, parentColor, parentTint } from '@/lib/session';
import { Chip, EmptyState, Field, Modal, PageHeader } from '@/components/ui';
import { EXPENSE_CATEGORIES, labelOf } from '@/lib/vocab';
import { formatDate, todayKey } from '@/lib/dates';
import type { Expense, Profile } from '@/lib/types';

export default function ExpensesPage() {
  const { profile, parents, coParent, activeChild } = useSession();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [showSettled, setShowSettled] = useState(false);

  const load = useCallback(async () => {
    if (!activeChild) return;
    const { data } = await supabase()
      .from('expenses')
      .select('*')
      .eq('child_id', activeChild.id)
      .order('spent_on', { ascending: false });
    setExpenses((data as Expense[]) ?? []);
    setLoading(false);
  }, [activeChild]);

  useEffect(() => {
    void load();
  }, [load]);

  const open = useMemo(() => expenses.filter((e) => !e.settled), [expenses]);
  const settled = useMemo(() => expenses.filter((e) => e.settled), [expenses]);

  /**
   * Net position from the signed-in parent's point of view.
   * Positive means the co-parent owes them.
   */
  const balance = useMemo(() => {
    if (!profile) return 0;
    return open.reduce((sum, e) => {
      const owedByOther = (e.amount * (100 - e.split_payer_pct)) / 100;
      return e.payer_id === profile.id ? sum + owedByOther : sum - owedByOther;
    }, 0);
  }, [open, profile]);

  const totals = useMemo(() => {
    const map: Record<string, number> = {};
    open.forEach((e) => {
      map[e.payer_id] = (map[e.payer_id] ?? 0) + e.amount;
    });
    return map;
  }, [open]);

  async function settleAll() {
    if (open.length === 0) return;
    const now = new Date().toISOString();
    await supabase()
      .from('expenses')
      .update({ settled: true, settled_at: now })
      .in('id', open.map((e) => e.id));
    void load();
  }

  async function remove(id: string) {
    await supabase().from('expenses').delete().eq('id', id);
    setExpenses((prev) => prev.filter((e) => e.id !== id));
  }

  if (!activeChild) return <EmptyState icon="₪" title="לא נבחרה ילדה" />;

  return (
    <>
      <PageHeader
        title="הוצאות"
        subtitle={`מה הוצא עבור ${activeChild.name}, ומי חייב למי`}
        action={
          <button className="btn btn-primary btn-sm" onClick={() => setAddOpen(true)}>
            + הוצאה
          </button>
        }
      />

      <BalanceCard
        balance={balance}
        coParent={coParent}
        totals={totals}
        parents={parents}
        onSettle={settleAll}
        canSettle={open.length > 0}
      />

      {loading ? (
        <div className="card p-8 text-center" style={{ color: 'var(--ink4)' }}>טוען…</div>
      ) : open.length === 0 ? (
        <EmptyState
          icon="₪"
          title="אין הוצאות פתוחות"
          hint="כל הוצאה נרשמת עם סכום, קטגוריה וחלוקה — כך המאזן תמיד מחושב ולא מוערך."
        />
      ) : (
        <div className="card divide-y" style={{ borderColor: 'var(--line2)' }}>
          {open.map((e) => (
            <ExpenseRow
              key={e.id}
              expense={e}
              parents={parents}
              currentUserId={profile?.id}
              onRemove={remove}
            />
          ))}
        </div>
      )}

      {settled.length > 0 && (
        <div className="mt-6">
          <button
            onClick={() => setShowSettled((v) => !v)}
            className="flex items-center gap-2 mb-3"
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              fontSize: 13.5,
              fontWeight: 600,
              color: 'var(--ink3)',
              padding: 0,
            }}
          >
            <span style={{ fontSize: 11 }}>{showSettled ? '▾' : '◂'}</span>
            סגורות ({settled.length})
          </button>

          {showSettled && (
            <div className="card divide-y" style={{ borderColor: 'var(--line2)', opacity: 0.7 }}>
              {settled.map((e) => (
                <ExpenseRow key={e.id} expense={e} parents={parents} currentUserId={profile?.id} />
              ))}
            </div>
          )}
        </div>
      )}

      {addOpen && <AddExpenseDialog onClose={() => setAddOpen(false)} onSaved={load} />}
    </>
  );
}

function BalanceCard({
  balance,
  coParent,
  totals,
  parents,
  onSettle,
  canSettle,
}: {
  balance: number;
  coParent: Profile | null;
  totals: Record<string, number>;
  parents: Profile[];
  onSettle: () => void;
  canSettle: boolean;
}) {
  const settledUp = Math.abs(balance) < 0.01;
  const owedToMe = balance > 0;

  return (
    <div className="card p-5 mb-4">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div style={{ fontSize: 12.5, color: 'var(--ink3)', marginBottom: 4 }}>מאזן פתוח</div>
          {settledUp ? (
            <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--ok)' }}>מאוזן</div>
          ) : (
            <>
              <div
                style={{
                  fontSize: 26,
                  fontWeight: 700,
                  color: owedToMe ? 'var(--ok)' : 'var(--warn)',
                  lineHeight: 1.2,
                }}
              >
                {Math.abs(balance).toLocaleString('he-IL', {
                  style: 'currency',
                  currency: 'ILS',
                  maximumFractionDigits: 2,
                })}
              </div>
              <div style={{ fontSize: 13, color: 'var(--ink2)', marginTop: 2 }}>
                {owedToMe
                  ? `${coParent?.full_name.split(' ')[0] ?? 'הצד השני'} חייב/ת לך`
                  : `אתה חייב ל${coParent?.full_name.split(' ')[0] ?? 'צד השני'}`}
              </div>
            </>
          )}
        </div>

        <div className="flex flex-col items-end gap-2">
          <div className="flex gap-2 flex-wrap justify-end">
            {parents.map((p) => (
              <Chip key={p.id} color={parentColor(p)} tint={parentTint(p)}>
                {p.full_name.split(' ')[0]}: {(totals[p.id] ?? 0).toFixed(0)} ₪
              </Chip>
            ))}
          </div>
          {canSettle && (
            <button className="btn btn-ghost btn-sm" onClick={onSettle}>
              סגירת מאזן
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function ExpenseRow({
  expense,
  parents,
  currentUserId,
  onRemove,
}: {
  expense: Expense;
  parents: Profile[];
  currentUserId?: string;
  onRemove?: (id: string) => void;
}) {
  const payer = parents.find((p) => p.id === expense.payer_id) ?? null;
  const owedByOther = (expense.amount * (100 - expense.split_payer_pct)) / 100;

  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span style={{ fontSize: 14, fontWeight: 600 }}>{expense.title}</span>
          <Chip>{labelOf(EXPENSE_CATEGORIES, expense.category)}</Chip>
        </div>
        <div style={{ fontSize: 11.5, color: 'var(--ink3)', marginTop: 3 }}>
          שילם/ה {payer?.full_name ?? '—'} · {formatDate(expense.spent_on)}
          {expense.split_payer_pct !== 50 && ` · חלוקה ${expense.split_payer_pct}/${100 - expense.split_payer_pct}`}
        </div>
        {expense.notes && (
          <div style={{ fontSize: 12, color: 'var(--ink3)', marginTop: 2 }}>{expense.notes}</div>
        )}
      </div>

      <div className="text-left shrink-0">
        <div style={{ fontSize: 15, fontWeight: 700 }}>{expense.amount.toFixed(2)} ₪</div>
        {!expense.settled && owedByOther > 0 && (
          <div style={{ fontSize: 11, color: 'var(--ink3)' }}>
            מתוכם {owedByOther.toFixed(2)} להחזר
          </div>
        )}
      </div>

      {onRemove && expense.payer_id === currentUserId && (
        <button
          onClick={() => onRemove(expense.id)}
          aria-label="מחיקה"
          style={{
            background: 'none',
            border: 'none',
            color: 'var(--ink4)',
            cursor: 'pointer',
            fontSize: 16,
            padding: 2,
          }}
        >
          ×
        </button>
      )}
    </div>
  );
}

function AddExpenseDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { profile, activeChild } = useSession();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('other');
  const [amount, setAmount] = useState('');
  const [splitPct, setSplitPct] = useState(50);
  const [spentOn, setSpentOn] = useState(todayKey());
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!profile?.family_id || !activeChild) return;
    setBusy(true);

    await supabase().from('expenses').insert({
      family_id: profile.family_id,
      child_id: activeChild.id,
      payer_id: profile.id,
      title: title.trim(),
      category,
      amount: Number(amount),
      split_payer_pct: splitPct,
      spent_on: spentOn,
      notes: notes.trim() || null,
    });

    setBusy(false);
    onSaved();
    onClose();
  }

  const value = Number(amount);

  return (
    <Modal open onClose={onClose} title="הוצאה חדשה">
      <Field label="על מה">
        <input
          className="field"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="למשל: מעיל חורף"
          autoFocus
        />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="סכום">
          <input
            className="field"
            type="number"
            min={0}
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="₪"
          />
        </Field>
        <Field label="תאריך">
          <input
            className="field"
            type="date"
            value={spentOn}
            onChange={(e) => setSpentOn(e.target.value)}
          />
        </Field>
      </div>

      <Field label="קטגוריה">
        <select className="field" value={category} onChange={(e) => setCategory(e.target.value)}>
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </Field>

      <Field
        label={`חלוקה — החלק שלי: ${splitPct}%`}
        hint={
          value > 0
            ? `הצד השני חייב ${((value * (100 - splitPct)) / 100).toFixed(2)} ₪`
            : 'ברירת מחדל: חצי-חצי'
        }
      >
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={splitPct}
          onChange={(e) => setSplitPct(Number(e.target.value))}
          style={{ width: '100%', accentColor: 'var(--pa)' }}
        />
      </Field>

      <Field label="הערות">
        <input
          className="field"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="לא חובה"
        />
      </Field>

      <button
        className="btn btn-primary w-full"
        disabled={busy || title.trim().length < 2 || !(value > 0)}
        onClick={save}
      >
        {busy ? 'שומר…' : 'שמירה'}
      </button>
    </Modal>
  );
}
