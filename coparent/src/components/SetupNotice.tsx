export default function SetupNotice() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="card max-w-lg w-full p-7">
        <h1 style={{ fontSize: 20, fontWeight: 700, margin: '0 0 8px' }}>נדרשת הגדרה ראשונית</h1>
        <p style={{ color: 'var(--ink2)', margin: '0 0 18px', fontSize: 14 }}>
          המערכת עדיין לא מחוברת ל-Supabase. כדי להפעיל אותה:
        </p>
        <ol style={{ color: 'var(--ink2)', fontSize: 14, paddingInlineStart: 20, margin: 0 }}>
          <li style={{ marginBottom: 8 }}>
            פתחו פרויקט חדש ב-<strong>supabase.com</strong>.
          </li>
          <li style={{ marginBottom: 8 }}>
            הריצו את הקובץ <code style={codeStyle}>supabase/schema.sql</code> ב-SQL Editor.
          </li>
          <li style={{ marginBottom: 8 }}>
            צרו קובץ <code style={codeStyle}>.env.local</code> והעתיקו אליו את הערכים מתוך{' '}
            <code style={codeStyle}>.env.example</code>:
          </li>
        </ol>
        <pre
          style={{
            background: 'var(--paper2)',
            border: '1px solid var(--line)',
            borderRadius: 'var(--r-md)',
            padding: 14,
            fontSize: 12.5,
            direction: 'ltr',
            textAlign: 'left',
            overflowX: 'auto',
            margin: '14px 0 0',
          }}
        >{`NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...`}</pre>
        <p style={{ color: 'var(--ink3)', fontSize: 13, margin: '14px 0 0' }}>
          לאחר מכן הפעילו מחדש את השרת (<code style={codeStyle}>npm run dev</code>).
        </p>
      </div>
    </div>
  );
}

const codeStyle: React.CSSProperties = {
  background: 'var(--paper2)',
  padding: '1px 6px',
  borderRadius: 5,
  fontSize: 12.5,
  direction: 'ltr',
  display: 'inline-block',
};
