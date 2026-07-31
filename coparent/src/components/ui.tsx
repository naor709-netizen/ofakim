"use client";

import { useEffect } from "react";
import { NOTE_MAX, formatDay, shiftDay, todayKey, type CpOption } from "@/lib/coparent";

export const card: React.CSSProperties = {
  background: "var(--surface)",
  border: "0.5px solid var(--line)",
  borderRadius: "var(--r-lg)",
  padding: 16,
};

export function Card({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return <div style={{ ...card, ...style }}>{children}</div>;
}

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div style={{
      display: "flex", alignItems: "center", justifyContent: "space-between",
      gap: 10, marginBottom: 10,
    }}>
      <h2 style={{ fontSize: 14, fontWeight: 600, margin: 0, color: "var(--ink)" }}>{children}</h2>
      {action}
    </div>
  );
}

export function EmptyState({ icon, text }: { icon: string; text: string }) {
  return (
    <div style={{ textAlign: "center", padding: "28px 16px", color: "var(--ink3)" }}>
      <div style={{ fontSize: 30, marginBottom: 8, opacity: 0.7 }} aria-hidden>{icon}</div>
      <div style={{ fontSize: 13, lineHeight: 1.6 }}>{text}</div>
    </div>
  );
}

export function DayNav({ day, onChange }: { day: string; onChange: (day: string) => void }) {
  const isToday = day === todayKey();
  return (
    <div style={{
      display: "flex", alignItems: "center", justifyContent: "space-between",
      gap: 8, marginBottom: 14,
    }}>
      {/* RTL timeline: the past sits to the right, the future to the left. */}
      <button className="btn-v3" onClick={() => onChange(shiftDay(day, -1))}>יום קודם</button>
      <div style={{ textAlign: "center", flex: 1 }}>
        <div style={{ fontSize: 14, fontWeight: 600 }}>{formatDay(day)}</div>
        {!isToday && (
          <button
            onClick={() => onChange(todayKey())}
            style={{
              marginTop: 2, background: "none", border: "none", padding: 0,
              fontSize: 11, color: "var(--cp)", cursor: "pointer",
            }}
          >
            חזרה להיום
          </button>
        )}
      </div>
      <button className="btn-v3" onClick={() => onChange(shiftDay(day, 1))}>יום הבא</button>
    </div>
  );
}

export function ChipPicker({
  options, value, onChange, accent,
}: {
  options: CpOption[];
  value: string;
  onChange: (id: string) => void;
  accent: string;
}) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
      {options.map(o => {
        const active = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            onClick={() => onChange(o.id)}
            style={{
              padding: "7px 12px", fontSize: 12.5, fontWeight: 500,
              borderRadius: 99, cursor: "pointer",
              border: `1px solid ${active ? accent : "var(--line)"}`,
              background: active ? accent : "var(--surface)",
              color: active ? "#fff" : "var(--ink2)",
            }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function StatusPill({ label, tone }: { label: string; tone: string }) {
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", padding: "2px 9px",
      borderRadius: 99, fontSize: 11, fontWeight: 500,
      color: tone, background: `${tone}14`, border: `1px solid ${tone}33`,
      whiteSpace: "nowrap",
    }}>
      {label}
    </span>
  );
}

export function NoteInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="f-field">
      <label className="f-label">
        הערה קצרה <span style={{ opacity: 0.7 }}>(לא חובה)</span>
      </label>
      <textarea
        className="f-input"
        value={value}
        maxLength={NOTE_MAX}
        rows={2}
        onChange={e => onChange(e.target.value)}
        placeholder="רק מה שרלוונטי לילדה"
        style={{ resize: "vertical", fontFamily: "inherit" }}
      />
      <div style={{ fontSize: 10.5, color: "var(--ink4)", textAlign: "left" }}>
        {value.length}/{NOTE_MAX}
      </div>
    </div>
  );
}

export function Sheet({
  open, title, onClose, children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) { if (e.key === "Escape") onClose(); }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed", inset: 0, zIndex: 200,
        background: "rgba(14,46,48,0.45)",
        display: "flex", alignItems: "flex-end", justifyContent: "center",
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: "var(--surface)", width: "100%", maxWidth: 560,
          borderRadius: "20px 20px 0 0", padding: "18px 18px 24px",
          maxHeight: "88vh", overflowY: "auto",
        }}
      >
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          marginBottom: 14,
        }}>
          <h3 style={{ fontSize: 15, fontWeight: 600, margin: 0 }}>{title}</h3>
          <button className="btn-v3 ghost" onClick={onClose} aria-label="סגירה">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function AddButton({ label, color, onClick }: { label: string; color: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      style={{
        width: "100%", padding: "12px", borderRadius: "var(--r-md)",
        border: `1px dashed ${color}66`, background: `${color}0F`,
        color, fontSize: 13, fontWeight: 500, cursor: "pointer",
      }}
    >
      + {label}
    </button>
  );
}

export function ByLine({ name, at }: { name: string; at?: string }) {
  return (
    <div style={{ fontSize: 10.5, color: "var(--ink4)" }}>
      {name}{at ? ` · ${at}` : ""}
    </div>
  );
}
