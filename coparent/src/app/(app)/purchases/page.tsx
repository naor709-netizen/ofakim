'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase-browser';
import { useSession, parentColor, parentTint } from '@/lib/session';
import { Chip, EmptyState, Field, Modal, PageHeader } from '@/components/ui';
import { PURCHASE_CATEGORIES, URGENCY, labelOf } from '@/lib/vocab';
import { relativeTime, todayKey } from '@/lib/dates';
import type { Purchase } from '@/lib/types';

export default function PurchasesPage() {
  const { profile, parents, activeChild } = useSession();
  const [items, setItems] = useState<Purchase[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [buying, setBuying] = useState<Purchase | null>(null);
  const [showBought, setShowBought] = useState(false);

  const load = useCallback(async () => {
    if (!activeChild) return;
    const { data } = await supabase()
      .from('purchases')
      .select('*')
      .eq('child_id', activeChild.id)
      .order('created_at', { ascending: false });
    setItems((data as Purchase[]) ?? []);
    setLoading(false);
  }, [activeChild]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!activeChild) return;
    const channel = supabase()
      .channel(`purchases-${activeChild.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'purchases', filter: `child_id=eq.${activeChild.id}` },
        () => void load()
      )
      .subscribe();
    return () => {
      void supabase().removeChannel(channel);
    };
  }, [activeChild, load]);

  const { needed, bought } = useMemo(() => {
    const order = { urgent: 0, normal: 1, low: 2 } as const;
    return {
      needed: items
        .filter((i) => i.status === 'needed')
        .sort((a, b) => order[a.urgency] - order[b.urgency]),
      bought: items.filter((i) => i.status === 'bought'),
    };
  }, [items]);

  async function remove(id: string) {
    await supabase().from('purchases').delete().eq('id', id);
    setItems((prev) => prev.filter((i) => i.id !== id));
  }

  if (!activeChild) return <EmptyState icon="◇" title="לא נבחרה ילדה" />;

  return (
    <>
      <PageHeader
        title="רכישות"
        subtitle={`מה ${activeChild.name} צריכה, ומי קונה`}
        action={
          <button className="btn btn-primary btn-sm" onClick={() => setAddOpen(true)}>
            + פריט חדש
          </button>
        }
      />

      {loading ? (
        <div className="card p-8 text-center" style={{ color: 'var(--ink4)' }}>טוען…</div>
      ) : needed.length === 0 ? (
        <EmptyState
          icon="◇"
          title="אין פריטים פתוחים"
          hint="הוסיפו כאן מה שצריך לקנות — מידה, דחיפות והערות. הצד השני רואה את הרשימה מיד."
        />
      ) : (
        <div className="space-y-2">
          {needed.map((item) => {
            const requester = parents.find((p) => p.id === item.requested_by) ?? null;
            const urgency = URGENCY.find((u) => u.id === item.urgency);

            return (
              <div key={item.id} className="card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span style={{ fontSize: 15, fontWeight: 600 }}>{item.title}</span>
                      <Chip color="var(--purchases)" tint="var(--purchases-l)">
                        {labelOf(PURCHASE_CATEGORIES, item.category)}
                      </Chip>
                      {item.urgency !== 'normal' && urgency && (
                        <Chip color={urgency.color} tint="var(--paper2)" dot>
                          {urgency.label}
                        </Chip>
                      )}
                    </div>

                    {item.size && (
                      <div style={{ fontSize: 13, color: 'var(--ink2)' }}>מידה: {item.size}</div>
                    )}
                    {item.notes && (
                      <div style={{ fontSize: 12.5, color: 'var(--ink3)', marginTop: 3 }}>
                        {item.notes}
                      </div>
                    )}

                    <div style={{ fontSize: 11.5, color: 'var(--ink4)', marginTop: 6 }}>
                      ביקש/ה {requester?.full_name ?? '—'} · {relativeTime(item.created_at)}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5 shrink-0">
                    <button className="btn btn-primary btn-sm" onClick={() => setBuying(item)}>
                      נקנה
                    </button>
                    {item.requested_by === profile?.id && (
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => remove(item.id)}
                        style={{ color: 'var(--alert)' }}
                      >
                        הסרה
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {bought.length > 0 && (
        <div className="mt-6">
          <button
            onClick={() => setShowBought((v) => !v)}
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
            <span style={{ fontSize: 11 }}>{showBought ? '▾' : '◂'}</span>
            נרכשו ({bought.length})
          </button>

          {showBought && (
            <div className="card divide-y" style={{ borderColor: 'var(--line2)' }}>
              {bought.map((item) => {
                const buyer = parents.find((p) => p.id === item.bought_by) ?? null;
                return (
                  <div key={item.id} className="flex items-center gap-3 px-4 py-3">
                    <span style={{ color: 'var(--ok)', fontSize: 14 }}>✓</span>
                    <div className="flex-1 min-w-0">
                      <div style={{ fontSize: 14, color: 'var(--ink2)' }}>
                        {item.title}
                        {item.size && ` · ${item.size}`}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink4)' }}>
                        נקנה על ידי {buyer?.full_name ?? '—'}
                        {item.bought_at && ` · ${relativeTime(item.bought_at)}`}
                      </div>
                    </div>
                    {buyer && (
                      <Chip color={parentColor(buyer)} tint={parentTint(buyer)}>
                        {buyer.full_name.split(' ')[0]}
                      </Chip>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {addOpen && <AddDialog onClose={() => setAddOpen(false)} onSaved={load} />}
      {buying && (
        <MarkBoughtDialog
          item={buying}
          onClose={() => setBuying(null)}
          onSaved={() => {
            setBuying(null);
            void load();
          }}
        />
      )}
    </>
  );
}

function AddDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { profile, activeChild } = useSession();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('clothing');
  const [size, setSize] = useState('');
  const [urgency, setUrgency] = useState<'low' | 'normal' | 'urgent'>('normal');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!profile?.family_id || !activeChild) return;
    setBusy(true);

    await supabase().from('purchases').insert({
      family_id: profile.family_id,
      child_id: activeChild.id,
      title: title.trim(),
      category,
      size: size.trim() || null,
      notes: notes.trim() || null,
      urgency,
      requested_by: profile.id,
    });

    setBusy(false);
    onSaved();
    onClose();
  }

  return (
    <Modal open onClose={onClose} title="פריט חדש">
      <Field label="מה צריך">
        <input
          className="field"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="למשל: נעלי ספורט"
          autoFocus
        />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="קטגוריה">
          <select
            className="field"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {PURCHASE_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="מידה">
          <input
            className="field"
            value={size}
            onChange={(e) => setSize(e.target.value)}
            placeholder="לא חובה"
          />
        </Field>
      </div>

      <Field label="דחיפות">
        <div className="flex gap-1.5">
          {URGENCY.map((u) => (
            <button
              key={u.id}
              onClick={() => setUrgency(u.id)}
              className="flex-1 py-2 rounded-lg"
              style={{
                fontSize: 13,
                fontWeight: urgency === u.id ? 600 : 500,
                border: `1px solid ${urgency === u.id ? u.color : 'var(--line)'}`,
                background: urgency === u.id ? 'var(--paper2)' : 'var(--surface)',
                color: urgency === u.id ? u.color : 'var(--ink3)',
                cursor: 'pointer',
              }}
            >
              {u.label}
            </button>
          ))}
        </div>
      </Field>

      <Field label="הערות" hint="צבע, דגם, איפה קונים — כל מה שחוסך שאלה">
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
        {busy ? 'שומר…' : 'הוספה'}
      </button>
    </Modal>
  );
}

/**
 * Closing a purchase optionally opens an expense, so the money side is
 * captured at the moment it is known rather than reconstructed later.
 */
function MarkBoughtDialog({
  item,
  onClose,
  onSaved,
}: {
  item: Purchase;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { profile } = useSession();
  const [logExpense, setLogExpense] = useState(true);
  const [amount, setAmount] = useState('');
  const [splitPct, setSplitPct] = useState(50);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!profile?.family_id) return;
    setBusy(true);

    const sb = supabase();

    await sb
      .from('purchases')
      .update({
        status: 'bought',
        bought_by: profile.id,
        bought_at: new Date().toISOString(),
      })
      .eq('id', item.id);

    const value = Number(amount);
    if (logExpense && value > 0) {
      await sb.from('expenses').insert({
        family_id: profile.family_id,
        child_id: item.child_id,
        payer_id: profile.id,
        title: item.title,
        category: item.category === 'toys' ? 'other' : item.category,
        amount: value,
        split_payer_pct: splitPct,
        spent_on: todayKey(),
        purchase_id: item.id,
      });
    }

    setBusy(false);
    onSaved();
  }

  return (
    <Modal open onClose={onClose} title={`${item.title} — נקנה`} width={420}>
      <label className="flex items-center gap-2.5 mb-4" style={{ cursor: 'pointer' }}>
        <input
          type="checkbox"
          checked={logExpense}
          onChange={(e) => setLogExpense(e.target.checked)}
          style={{ width: 16, height: 16, accentColor: 'var(--pa)' }}
        />
        <span style={{ fontSize: 14 }}>לרשום גם כהוצאה</span>
      </label>

      {logExpense && (
        <>
          <Field label="סכום ששולם">
            <input
              className="field"
              type="number"
              min={0}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="₪"
              autoFocus
            />
          </Field>

          <Field
            label={`חלוקה — החלק שלי: ${splitPct}%`}
            hint={
              amount
                ? `הצד השני חייב ${((Number(amount) * (100 - splitPct)) / 100).toFixed(2)} ₪`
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
        </>
      )}

      <button
        className="btn btn-primary w-full"
        disabled={busy || (logExpense && !(Number(amount) > 0))}
        onClick={save}
      >
        {busy ? 'שומר…' : 'אישור'}
      </button>
    </Modal>
  );
}
