"use client";

import Link from "next/link";
import Image from "next/image";

/**
 * The public header. One header across every resident-facing page, so the
 * way back is always in the same place.
 */
export function SiteHeader({
  action,
}: {
  action?: { href: string; label: string };
}) {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link
          href="/"
          style={{ display: "flex", alignItems: "center", gap: "var(--s3)", textDecoration: "none", color: "inherit", minWidth: 0 }}
        >
          <Image src="/logo-ofakim.png" alt="" width={36} height={36} style={{ objectFit: "contain", height: "auto", flexShrink: 0 }} />
          <span style={{ minWidth: 0 }}>
            <span style={{ display: "block", fontWeight: 700, fontSize: "var(--t-sm)", lineHeight: 1.25 }}>
              לוח האירועים של אופקים
            </span>
            <span style={{ display: "block", fontSize: "var(--t-xs)", color: "var(--ink3)" }}>
              חינוך ונוער · עיריית אופקים
            </span>
          </span>
        </Link>

        {action && (
          <Link href={action.href} className="btn sm" style={{ marginInlineStart: "auto", flexShrink: 0 }}>
            {action.label}
          </Link>
        )}
      </div>
    </header>
  );
}
