'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { supabase, isConfigured } from '@/lib/supabase-browser';
import SetupNotice from '@/components/SetupNotice';
import { ErrorText, Field } from '@/components/ui';

type Mode = 'signin' | 'signup';

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);

    const sb = supabase();

    try {
      if (mode === 'signup') {
        if (fullName.trim().length < 2) {
          setError('נא להזין שם מלא.');
          return;
        }

        const { data, error: signUpError } = await sb.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { full_name: fullName.trim() } },
        });

        if (signUpError) {
          setError(translateError(signUpError.message));
          return;
        }

        if (!data.session) {
          setNotice('נשלח אליכם מייל לאימות הכתובת. אשרו אותו ואז התחברו.');
          setMode('signin');
          return;
        }

        // Session is live — create the profile row now.
        if (data.user) {
          await sb.from('profiles').insert({
            id: data.user.id,
            full_name: fullName.trim(),
            email: email.trim(),
          });
        }
      } else {
        const { error: signInError } = await sb.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (signInError) {
          setError(translateError(signInError.message));
          return;
        }
      }

      router.push(params.get('next') || '/');
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-5">
      <div className="w-full" style={{ maxWidth: 400 }}>
        <div className="text-center mb-7">
          <div
            className="w-14 h-14 rounded-2xl mx-auto mb-3.5 flex items-center justify-center text-white font-bold"
            style={{ background: 'linear-gradient(135deg, var(--pa), var(--pb))', fontSize: 22 }}
          >
            מ
          </div>
          <h1 style={{ fontSize: 21, fontWeight: 700, margin: 0 }}>משותף</h1>
          <p style={{ color: 'var(--ink3)', fontSize: 13.5, margin: '5px 0 0' }}>
            מרחב אחד לכל מה שנוגע לילדה
          </p>
        </div>

        <div className="card p-6">
          <div className="flex gap-1 mb-5 p-1 rounded-xl" style={{ background: 'var(--paper2)' }}>
            {(['signin', 'signup'] as Mode[]).map((m) => (
              <button
                key={m}
                onClick={() => {
                  setMode(m);
                  setError('');
                  setNotice('');
                }}
                className="flex-1 py-2 rounded-lg transition-all"
                style={{
                  fontSize: 13.5,
                  fontWeight: 600,
                  border: 'none',
                  cursor: 'pointer',
                  background: mode === m ? 'var(--surface)' : 'transparent',
                  color: mode === m ? 'var(--ink)' : 'var(--ink3)',
                  boxShadow: mode === m ? 'var(--shadow-sm)' : 'none',
                }}
              >
                {m === 'signin' ? 'כניסה' : 'הרשמה'}
              </button>
            ))}
          </div>

          <ErrorText>{error}</ErrorText>
          {notice && (
            <div
              style={{
                background: 'var(--pa-l)',
                color: 'var(--pa)',
                borderRadius: 'var(--r-md)',
                padding: '9px 13px',
                fontSize: 13,
                marginBottom: 14,
              }}
            >
              {notice}
            </div>
          )}

          <form onSubmit={submit}>
            {mode === 'signup' && (
              <Field label="שם מלא">
                <input
                  className="field"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="השם שיוצג לצד השני"
                  autoComplete="name"
                />
              </Field>
            )}

            <Field label="אימייל">
              <input
                className="field"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                style={{ direction: 'ltr', textAlign: 'left' }}
                autoComplete="email"
              />
            </Field>

            <Field label="סיסמה" hint={mode === 'signup' ? 'לפחות 6 תווים' : undefined}>
              <input
                className="field"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ direction: 'ltr', textAlign: 'left' }}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              />
            </Field>

            <button type="submit" className="btn btn-primary w-full" disabled={busy}>
              {busy ? 'רגע…' : mode === 'signin' ? 'כניסה' : 'יצירת חשבון'}
            </button>
          </form>
        </div>

        <p
          style={{
            textAlign: 'center',
            fontSize: 12,
            color: 'var(--ink4)',
            marginTop: 18,
            lineHeight: 1.7,
          }}
        >
          כל מה שנכתב כאן נשמר לשני הצדדים ואינו ניתן למחיקה או לעריכה.
        </p>
      </div>
    </div>
  );
}

function translateError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return 'אימייל או סיסמה שגויים.';
  if (m.includes('already registered') || m.includes('already been registered'))
    return 'כתובת המייל כבר רשומה. עברו ללשונית "כניסה".';
  if (m.includes('email not confirmed')) return 'יש לאשר את המייל שנשלח לפני הכניסה.';
  if (m.includes('password')) return 'הסיסמה חייבת להכיל לפחות 6 תווים.';
  if (m.includes('rate limit') || m.includes('too many'))
    return 'יותר מדי ניסיונות. נסו שוב בעוד מספר דקות.';
  return message;
}

export default function LoginPage() {
  if (!isConfigured) return <SetupNotice />;
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
