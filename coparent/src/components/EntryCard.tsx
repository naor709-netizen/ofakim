"use client";

import { StatusPill } from "./ui";

export default function EntryCard({
  accent, lead, title, subtitle, statusLabel, statusTone, note, byline, actions,
}: {
  accent: string;
  lead?: React.ReactNode;
  title: string;
  subtitle?: string;
  statusLabel?: string;
  statusTone?: string;
  note?: string | null;
  byline?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div style={{
      display: "flex", gap: 11, alignItems: "flex-start",
      padding: "11px 13px", background: "var(--surface)",
      border: "0.5px solid var(--line)", borderRadius: "var(--r-md)",
      borderInlineStartWidth: 3, borderInlineStartColor: accent, borderInlineStartStyle: "solid",
    }}>
      {lead && (
        <div style={{
          flexShrink: 0, minWidth: 38, textAlign: "center",
          fontSize: 11.5, color: "var(--ink3)", fontFamily: "var(--font-mono)", paddingTop: 2,
        }}>
          {lead}
        </div>
      )}

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
          <span style={{ fontSize: 13.5, fontWeight: 500, color: "var(--ink)" }}>{title}</span>
          {statusLabel && <StatusPill label={statusLabel} tone={statusTone ?? accent} />}
        </div>

        {subtitle && (
          <div style={{ fontSize: 11.5, color: "var(--ink3)", marginTop: 2 }}>{subtitle}</div>
        )}

        {note && (
          <div style={{
            fontSize: 12, color: "var(--ink2)", marginTop: 6, lineHeight: 1.55,
            background: "var(--paper2)", borderRadius: 8, padding: "6px 9px",
            whiteSpace: "pre-wrap", wordBreak: "break-word",
          }}>
            {note}
          </div>
        )}

        {byline && (
          <div style={{ fontSize: 10.5, color: "var(--ink4)", marginTop: 6 }}>{byline}</div>
        )}
      </div>

      {actions && (
        <div style={{ flexShrink: 0, display: "flex", flexDirection: "column", gap: 4 }}>
          {actions}
        </div>
      )}
    </div>
  );
}

export function IconAction({
  label, title, onClick, tone,
}: {
  label: string;
  title: string;
  onClick: () => void;
  tone?: string;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      aria-label={title}
      style={{
        width: 28, height: 28, display: "grid", placeItems: "center",
        borderRadius: 8, border: "0.5px solid var(--line)",
        background: "var(--surface)", cursor: "pointer",
        fontSize: 12, color: tone ?? "var(--ink3)",
      }}
    >
      {label}
    </button>
  );
}
