'use client';

import { useEffect, type ReactNode } from 'react';
import { parentColor, parentTint, initials } from '@/lib/session';
import type { Profile } from '@/lib/types';

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 mb-5 flex-wrap">
      <div>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0, letterSpacing: '-0.01em' }}>
          {title}
        </h1>
        {subtitle && (
          <p style={{ color: 'var(--ink3)', fontSize: 13.5, margin: '3px 0 0' }}>{subtitle}</p>
        )}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({ icon, title, hint }: { icon: string; title: string; hint?: string }) {
  return (
    <div className="card flex flex-col items-center justify-center text-center px-6 py-12">
      <div style={{ fontSize: 30, opacity: 0.3, marginBottom: 10 }}>{icon}</div>
      <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--ink2)' }}>{title}</div>
      {hint && (
        <div style={{ fontSize: 13, color: 'var(--ink3)', marginTop: 5, maxWidth: 340 }}>{hint}</div>
      )}
    </div>
  );
}

export function Chip({
  children,
  color = 'var(--ink3)',
  tint = 'var(--paper2)',
  dot = false,
}: {
  children: ReactNode;
  color?: string;
  tint?: string;
  dot?: boolean;
}) {
  return (
    <span className="chip" style={{ background: tint, color }}>
      {dot && (
        <span
          style={{ width: 6, height: 6, borderRadius: 999, background: color, display: 'block' }}
        />
      )}
      {children}
    </span>
  );
}

export function ParentBadge({ parent, size = 24 }: { parent: Profile | null; size?: number }) {
  if (!parent) {
    return (
      <span
        className="rounded-full flex items-center justify-center shrink-0"
        style={{
          width: size,
          height: size,
          background: 'var(--paper2)',
          color: 'var(--ink4)',
          fontSize: size * 0.42,
          fontWeight: 700,
        }}
      >
        ?
      </span>
    );
  }
  return (
    <span
      className="rounded-full flex items-center justify-center shrink-0"
      style={{
        width: size,
        height: size,
        background: parentColor(parent),
        color: '#fff',
        fontSize: size * 0.42,
        fontWeight: 700,
      }}
      title={parent.full_name}
    >
      {initials(parent.full_name)}
    </span>
  );
}

export function ParentChip({ parent }: { parent: Profile | null }) {
  if (!parent) return <Chip>לא שויך</Chip>;
  return (
    <Chip color={parentColor(parent)} tint={parentTint(parent)}>
      {parent.full_name}
    </Chip>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  width = 520,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  width?: number;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-5"
      style={{ background: 'rgba(22, 24, 29, 0.4)' }}
      onClick={onClose}
    >
      <div
        className="card w-full overflow-y-auto"
        style={{
          maxWidth: width,
          maxHeight: '88vh',
          boxShadow: 'var(--shadow-lg)',
          borderBottomLeftRadius: 0,
          borderBottomRightRadius: 0,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="sticky top-0 flex items-center justify-between px-5 py-4"
          style={{ background: 'var(--surface)', borderBottom: '1px solid var(--line2)' }}
        >
          <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>{title}</h2>
          <button
            onClick={onClose}
            aria-label="סגירה"
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              fontSize: 20,
              color: 'var(--ink3)',
              lineHeight: 1,
              padding: 4,
            }}
          >
            ×
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <div className="mb-4">
      <label className="label">{label}</label>
      {children}
      {hint && (
        <div style={{ fontSize: 11.5, color: 'var(--ink3)', marginTop: 4 }}>{hint}</div>
      )}
    </div>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <div
      style={{
        background: '#FBEAE8',
        color: 'var(--alert)',
        border: '1px solid #F0CFCB',
        borderRadius: 'var(--r-md)',
        padding: '9px 13px',
        fontSize: 13,
        marginBottom: 14,
      }}
    >
      {children}
    </div>
  );
}
