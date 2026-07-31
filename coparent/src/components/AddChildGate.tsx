'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase-browser';
import { useSession } from '@/lib/session';
import { ErrorText, Field } from './ui';

export default function AddChildGate() {
  const { profile, family, parents, refresh } = useSession();
  const [name, setName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const waitingForCoParent = parents.length < 2;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile?.family_id) return;
    setError('');
    setBusy(true);

    try {
      const { error: insertError } = await supabase()
        .from('children')
        .insert({
          family_id: profile.family_id,
          name: name.trim(),
          birth_date: birthDate || null,
        });

      if (insertError) {
        setError('השמירה נכשלה. נסו שוב.');
        return;
      }

      await refresh();
    } finally {
      setBusy(false);
    }
  }

  function copyCode() {
    if (!family) return;
    void navigator.clipboard.writeText(family.join_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-5">
      <div className="w-full" style={{ maxWidth: 440 }}>
        {waitingForCoParent && family && (
          <div className="card p-5 mb-4">
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>
              שלחו את הקוד לצד השני
            </div>
            <p style={{ fontSize: 13, color: 'var(--ink3)', margin: '0 0 12px' }}>
              עם הקוד הזה הצד השני נכנס לאותו מרחב ורואה את אותו מידע.
            </p>
            <button
              onClick={copyCode}
              className="w-full flex items-center justify-center gap-3 py-3 rounded-xl"
              style={{
                background: 'var(--paper2)',
                border: '1px dashed var(--line)',
                cursor: 'pointer',
              }}
            >
              <span
                style={{
                  fontSize: 24,
                  fontWeight: 700,
                  letterSpacing: '0.3em',
                  direction: 'ltr',
                  color: 'var(--ink)',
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

        <div className="card p-6">
          <h1 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 5px' }}>מי הילדה?</h1>
          <p style={{ color: 'var(--ink3)', fontSize: 13.5, margin: '0 0 18px' }}>
            השם הזה יופיע בכל המערכת. אפשר להוסיף עוד ילדים בהגדרות.
          </p>

          <ErrorText>{error}</ErrorText>

          <form onSubmit={submit}>
            <Field label="שם">
              <input
                className="field"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="שם פרטי"
                required
              />
            </Field>

            <Field label="תאריך לידה" hint="לא חובה — עוזר להציג גיל ומידות">
              <input
                className="field"
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
              />
            </Field>

            <button className="btn btn-primary w-full" disabled={busy || name.trim().length < 1}>
              {busy ? 'שומר…' : 'המשך'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
