'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase-browser';
import { useSession } from '@/lib/session';
import { ErrorText, Field } from './ui';

export default function Onboarding() {
  const { profile, refresh } = useSession();
  const [tab, setTab] = useState<'create' | 'join'>('create');
  const [familyName, setFamilyName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function createFamily(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setError('');
    setBusy(true);

    try {
      // create_family() also links this profile, in one transaction.
      const { error: rpcError } = await supabase().rpc('create_family', {
        family_name: familyName.trim(),
      });

      if (rpcError) {
        setError('לא הצלחנו ליצור את המרחב. נסו שוב.');
        return;
      }

      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function joinFamily(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setError('');
    setBusy(true);

    try {
      // The lookup happens before this profile is a member, which RLS on
      // families forbids — so it goes through a definer function.
      const { data: matched, error: rpcError } = await supabase().rpc('join_family_by_code', {
        code: joinCode.trim().toUpperCase(),
      });

      if (rpcError?.message.includes('full')) {
        setError('למרחב הזה כבר מחוברים שני הורים.');
        return;
      }

      if (rpcError || !matched) {
        setError('קוד לא נמצא. בדקו שהעתקתם אותו במלואו.');
        return;
      }

      await refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-5">
      <div className="w-full" style={{ maxWidth: 440 }}>
        <div className="text-center mb-6">
          <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>
            שלום {profile?.full_name.split(' ')[0]}
          </h1>
          <p style={{ color: 'var(--ink3)', fontSize: 13.5, margin: '6px 0 0', lineHeight: 1.7 }}>
            כדי להתחיל, צרו מרחב משותף ושלחו את הקוד לצד השני —
            <br />
            או הצטרפו למרחב שכבר נוצר.
          </p>
        </div>

        <div className="card p-6">
          <div className="flex gap-1 mb-5 p-1 rounded-xl" style={{ background: 'var(--paper2)' }}>
            {([
              ['create', 'יצירת מרחב'],
              ['join', 'הצטרפות בקוד'],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                onClick={() => {
                  setTab(id);
                  setError('');
                }}
                className="flex-1 py-2 rounded-lg transition-all"
                style={{
                  fontSize: 13.5,
                  fontWeight: 600,
                  border: 'none',
                  cursor: 'pointer',
                  background: tab === id ? 'var(--surface)' : 'transparent',
                  color: tab === id ? 'var(--ink)' : 'var(--ink3)',
                  boxShadow: tab === id ? 'var(--shadow-sm)' : 'none',
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <ErrorText>{error}</ErrorText>

          {tab === 'create' ? (
            <form onSubmit={createFamily}>
              <Field label="שם המרחב" hint="לשימוש פנימי בלבד — אפשר לשנות בהמשך">
                <input
                  className="field"
                  value={familyName}
                  onChange={(e) => setFamilyName(e.target.value)}
                  placeholder="למשל: ההורים של נועה"
                />
              </Field>
              <button className="btn btn-primary w-full" disabled={busy}>
                {busy ? 'יוצר…' : 'יצירת מרחב'}
              </button>
            </form>
          ) : (
            <form onSubmit={joinFamily}>
              <Field label="קוד הצטרפות" hint="6 תווים שקיבלתם מהצד השני">
                <input
                  className="field"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="ABC123"
                  maxLength={6}
                  style={{
                    direction: 'ltr',
                    textAlign: 'center',
                    letterSpacing: '0.35em',
                    fontSize: 19,
                    fontWeight: 600,
                  }}
                />
              </Field>
              <button className="btn btn-primary w-full" disabled={busy || joinCode.length < 6}>
                {busy ? 'מצטרף…' : 'הצטרפות'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
