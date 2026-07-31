'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase-browser';
import { useSession, parentColor, parentTint } from '@/lib/session';
import { Chip, Field, Modal, PageHeader, ParentBadge } from '@/components/ui';
import { ageFromBirthDate } from '@/lib/dates';
import type { Child } from '@/lib/types';

export default function SettingsPage() {
  const { profile, family, parents, coParent, children: kids, refresh } = useSession();
  const [copied, setCopied] = useState(false);
  const [editingChild, setEditingChild] = useState<Child | null>(null);
  const [addChildOpen, setAddChildOpen] = useState(false);

  function copyCode() {
    if (!family) return;
    void navigator.clipboard.writeText(family.join_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <>
      <PageHeader title="הגדרות" subtitle="פרטי המרחב, ההורים והילדים" />

      {/* Parents */}
      <section className="card p-5 mb-4">
        <h2 style={{ fontSize: 14.5, fontWeight: 700, margin: '0 0 14px' }}>הורים</h2>

        <div className="space-y-3">
          {parents.map((p) => (
            <div key={p.id} className="flex items-center gap-3">
              <ParentBadge parent={p} size={36} />
              <div className="flex-1 min-w-0">
                <div style={{ fontSize: 14, fontWeight: 600 }}>
                  {p.full_name}
                  {p.id === profile?.id && (
                    <span style={{ color: 'var(--ink4)', fontWeight: 400 }}> (אתה)</span>
                  )}
                </div>
                <div style={{ fontSize: 12, color: 'var(--ink3)', direction: 'ltr', textAlign: 'right' }}>
                  {p.email}
                </div>
              </div>
              <Chip color={parentColor(p)} tint={parentTint(p)} dot>
                {p.accent === 'a' ? 'צבע ראשון' : 'צבע שני'}
              </Chip>
            </div>
          ))}
        </div>

        {!coParent && family && (
          <div
            className="mt-4 pt-4"
            style={{ borderTop: '1px solid var(--line2)' }}
          >
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 3 }}>
              הצד השני עדיין לא הצטרף
            </div>
            <p style={{ fontSize: 12.5, color: 'var(--ink3)', margin: '0 0 10px' }}>
              שלחו את הקוד. הוא נכנס בלשונית &quot;הצטרפות בקוד&quot; אחרי ההרשמה.
            </p>
            <button
              onClick={copyCode}
              className="flex items-center gap-3 px-4 py-2.5 rounded-xl"
              style={{
                background: 'var(--paper2)',
                border: '1px dashed var(--line)',
                cursor: 'pointer',
              }}
            >
              <span
                style={{
                  fontSize: 18,
                  fontWeight: 700,
                  letterSpacing: '0.25em',
                  direction: 'ltr',
                }}
              >
                {family.join_code}
              </span>
              <span style={{ fontSize: 12, color: copied ? 'var(--ok)' : 'var(--ink3)' }}>
                {copied ? 'הועתק' : 'העתקה'}
              </span>
            </button>
          </div>
        )}
      </section>

      {/* Children */}
      <section className="card p-5 mb-4">
        <div className="flex items-center justify-between mb-4">
          <h2 style={{ fontSize: 14.5, fontWeight: 700, margin: 0 }}>ילדים</h2>
          <button className="btn btn-ghost btn-sm" onClick={() => setAddChildOpen(true)}>
            + הוספה
          </button>
        </div>

        <div className="space-y-3">
          {kids.map((c) => {
            const age = ageFromBirthDate(c.birth_date);
            return (
              <button
                key={c.id}
                onClick={() => setEditingChild(c)}
                className="w-full text-right flex items-start gap-3 p-3 rounded-xl transition-colors"
                style={{
                  background: 'var(--paper)',
                  border: '1px solid var(--line2)',
                  cursor: 'pointer',
                }}
              >
                <div className="flex-1 min-w-0">
                  <div style={{ fontSize: 14, fontWeight: 600 }}>
                    {c.name}
                    {age && (
                      <span style={{ color: 'var(--ink3)', fontWeight: 400 }}> · בת {age}</span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {c.allergies.length > 0 && (
                      <Chip color="var(--alert)" tint="#FBEAE8" dot>
                        אלרגיות: {c.allergies.join(', ')}
                      </Chip>
                    )}
                    {c.food_dislikes.length > 0 && (
                      <Chip>לא אוהבת: {c.food_dislikes.join(', ')}</Chip>
                    )}
                    {Object.entries(c.sizes).map(([k, v]) => (
                      <Chip key={k}>
                        {k}: {v}
                      </Chip>
                    ))}
                  </div>

                  {c.medical_notes && (
                    <div style={{ fontSize: 12.5, color: 'var(--ink3)', marginTop: 6 }}>
                      {c.medical_notes}
                    </div>
                  )}
                </div>
                <span style={{ fontSize: 12, color: 'var(--ink4)' }}>עריכה</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="card p-5">
        <h2 style={{ fontSize: 14.5, fontWeight: 700, margin: '0 0 8px' }}>על המרחב הזה</h2>
        <p style={{ fontSize: 13, color: 'var(--ink2)', margin: 0, lineHeight: 1.8 }}>
          כל מה שנרשם כאן גלוי לשני ההורים באופן מיידי. הודעות ורישומי יומן הטיפול
          נשמרים כרשומה קבועה ואינם ניתנים לעריכה או למחיקה בידי אף אחד מהצדדים —
          מה שנכתב, נשאר. טעות ביומן הטיפול מתוקנת בהוספת תיקון או ביטול, והרישום
          המקורי נשאר גלוי לצד התיקון. רכישות, הוצאות וימי משמורת ניתנים למחיקה
          בידי מי שיצר אותם.
        </p>
      </section>

      {editingChild && (
        <ChildDialog
          child={editingChild}
          onClose={() => setEditingChild(null)}
          onSaved={() => {
            setEditingChild(null);
            void refresh();
          }}
        />
      )}

      {addChildOpen && (
        <ChildDialog
          child={null}
          onClose={() => setAddChildOpen(false)}
          onSaved={() => {
            setAddChildOpen(false);
            void refresh();
          }}
        />
      )}
    </>
  );
}

function ChildDialog({
  child,
  onClose,
  onSaved,
}: {
  child: Child | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { profile } = useSession();
  const [name, setName] = useState(child?.name ?? '');
  const [birthDate, setBirthDate] = useState(child?.birth_date ?? '');
  const [allergies, setAllergies] = useState((child?.allergies ?? []).join(', '));
  const [likes, setLikes] = useState((child?.food_likes ?? []).join(', '));
  const [dislikes, setDislikes] = useState((child?.food_dislikes ?? []).join(', '));
  const [clothingSize, setClothingSize] = useState(child?.sizes?.['ביגוד'] ?? '');
  const [shoeSize, setShoeSize] = useState(child?.sizes?.['נעליים'] ?? '');
  const [medicalNotes, setMedicalNotes] = useState(child?.medical_notes ?? '');
  const [busy, setBusy] = useState(false);

  const toList = (s: string) =>
    s
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean);

  async function save() {
    if (!profile?.family_id) return;
    setBusy(true);

    const sizes: Record<string, string> = {};
    if (clothingSize.trim()) sizes['ביגוד'] = clothingSize.trim();
    if (shoeSize.trim()) sizes['נעליים'] = shoeSize.trim();

    const payload = {
      name: name.trim(),
      birth_date: birthDate || null,
      allergies: toList(allergies),
      food_likes: toList(likes),
      food_dislikes: toList(dislikes),
      sizes,
      medical_notes: medicalNotes.trim() || null,
    };

    const sb = supabase();
    if (child) {
      await sb.from('children').update(payload).eq('id', child.id);
    } else {
      await sb.from('children').insert({ ...payload, family_id: profile.family_id });
    }

    setBusy(false);
    onSaved();
  }

  return (
    <Modal open onClose={onClose} title={child ? `עריכת ${child.name}` : 'הוספת ילד/ה'}>
      <Field label="שם">
        <input className="field" value={name} onChange={(e) => setName(e.target.value)} />
      </Field>

      <Field label="תאריך לידה">
        <input
          className="field"
          type="date"
          value={birthDate}
          onChange={(e) => setBirthDate(e.target.value)}
        />
      </Field>

      <Field label="אלרגיות" hint="מופרד בפסיקים — מוצג בבירור בכל המערכת">
        <input
          className="field"
          value={allergies}
          onChange={(e) => setAllergies(e.target.value)}
          placeholder="בוטנים, ביצים"
        />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="אוכל שאוהבת">
          <input
            className="field"
            value={likes}
            onChange={(e) => setLikes(e.target.value)}
            placeholder="מופרד בפסיקים"
          />
        </Field>
        <Field label="אוכל שלא אוהבת">
          <input
            className="field"
            value={dislikes}
            onChange={(e) => setDislikes(e.target.value)}
            placeholder="מופרד בפסיקים"
          />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="מידת ביגוד">
          <input
            className="field"
            value={clothingSize}
            onChange={(e) => setClothingSize(e.target.value)}
          />
        </Field>
        <Field label="מידת נעליים">
          <input
            className="field"
            value={shoeSize}
            onChange={(e) => setShoeSize(e.target.value)}
          />
        </Field>
      </div>

      <Field label="הערות רפואיות" hint="תרופות קבועות, רגישויות, מה שחשוב שהצד השני יידע">
        <textarea
          className="field"
          rows={3}
          value={medicalNotes}
          onChange={(e) => setMedicalNotes(e.target.value)}
          style={{ resize: 'vertical' }}
        />
      </Field>

      <button
        className="btn btn-primary w-full"
        disabled={busy || name.trim().length < 1}
        onClick={save}
      >
        {busy ? 'שומר…' : 'שמירה'}
      </button>
    </Modal>
  );
}
