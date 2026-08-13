"use client";

/**
 * Shown when the calendar couldn't be fetched. A resident should never be
 * left staring at an empty week wondering whether the city cancelled
 * everything or the site is broken.
 */
export function LoadError({ onRetry }: { onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="card"
      style={{
        marginTop: "var(--s4)",
        padding: "var(--s4)",
        background: "var(--warning-ll)",
        borderColor: "var(--warning)",
      }}
    >
      <p style={{ fontWeight: 700, color: "var(--warning)", margin: 0, fontSize: "var(--t-sm)" }}>
        לא הצלחנו לטעון את האירועים
      </p>
      <p style={{ color: "var(--ink2)", fontSize: "var(--t-sm)", margin: "6px 0 0" }}>
        ייתכן שאין חיבור לאינטרנט, או שהשירות זמנית לא זמין. מה שמוצג כאן עשוי להיות חלקי.
      </p>
      <button
        type="button"
        className="btn sm"
        style={{ marginTop: "var(--s3)" }}
        onClick={onRetry ?? (() => window.location.reload())}
      >
        ניסיון חוזר
      </button>
    </div>
  );
}
