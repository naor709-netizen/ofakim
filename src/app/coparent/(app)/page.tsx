"use client";

import { useCallback } from "react";
import Link from "next/link";
import { useCoParent } from "@/components/coparent/Shell";
import { useLiveQuery } from "@/components/coparent/useLiveQuery";
import { Card, EmptyState, SectionTitle } from "@/components/coparent/ui";
import {
  listEntries, listRecent, listRoutines,
  formatDateShort, formatDay, formatTime, kindLabel, statusLabel, statusTone,
  todayKey, otherParent, MODULES,
  type CpEntry, type CpRoutine,
} from "@/lib/coparent";

interface Overview {
  todayEntries: CpEntry[];
  purchases: CpEntry[];
  care: CpEntry[];
  routines: CpRoutine[];
  recent: CpEntry[];
}

const EMPTY_OVERVIEW: Overview = {
  todayEntries: [], purchases: [], care: [], routines: [], recent: [],
};

export default function CoParentTodayPage() {
  const { ctx } = useCoParent();
  const today = todayKey();

  const query = useCallback(async () => {
    const [todayEntries, purchases, care, routines, recent] = await Promise.all([
      listEntries(ctx.family.id, { from: today, to: today }),
      listEntries(ctx.family.id, { module: "purchases" }),
      listEntries(ctx.family.id, { module: "care", from: today }),
      listRoutines(ctx.family.id),
      listRecent(ctx.family.id, 8),
    ]);
    return { todayEntries, purchases, care, routines, recent };
  }, [ctx.family.id, today]);

  const { data } = useLiveQuery<Overview>(ctx.family.id, today, query, EMPTY_OVERVIEW);
  const { todayEntries, purchases, care, routines, recent } = data;

  const meals = todayEntries.filter(e => e.module === "nutrition");
  const dailyRoutines = routines.filter(r => r.cadence === "daily");
  const doneToday = todayEntries.filter(
    e => e.module === "hygiene" && e.routine_id && e.status === "done"
  ).length;
  const openPurchases = purchases.filter(p => p.status !== "bought");
  const nextAppointments = care
    .filter(e => e.status === "scheduled")
    .sort((a, b) => a.occurred_on.localeCompare(b.occurred_on))
    .slice(0, 2);

  const partner = otherParent(ctx);

  return (
    <>
      {!partner && (
        <Card style={{ background: "var(--cp-ll)", borderColor: "var(--cp-l)", marginBottom: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: "var(--cp-dd)", marginBottom: 4 }}>
            ההורה השני עדיין לא הצטרף
          </div>
          <p style={{ fontSize: 12, color: "var(--cp-d)", margin: "0 0 10px", lineHeight: 1.6 }}>
            העבירו את קוד ההזמנה. מרגע ההצטרפות שניכם רואים בדיוק את אותו מידע.
          </p>
          <div style={{
            fontFamily: "var(--font-mono)", fontSize: 22, letterSpacing: "0.3em",
            textAlign: "center", padding: "10px", background: "#fff",
            borderRadius: "var(--r-md)", border: "1px solid var(--cp-l)", color: "var(--cp-dd)",
          }}>
            {ctx.family.invite_code}
          </div>
        </Card>
      )}

      {ctx.family.allergies.length > 0 && (
        <Card style={{ background: "#FEF2F2", borderColor: "#FCA5A5", marginBottom: 16 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: "#991B1B", marginBottom: 6 }}>
            ⚠ אלרגיות ומזונות אסורים
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {ctx.family.allergies.map(a => (
              <span key={a} className="tag danger">{a}</span>
            ))}
          </div>
        </Card>
      )}

      <SectionTitle>{formatDay(today)}</SectionTitle>
      <div style={{
        display: "grid", gap: 10, marginBottom: 22,
        gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
      }}>
        <SummaryTile
          module="nutrition"
          value={meals.length ? `${meals.length} רישומים` : "אין רישום"}
          hint={meals.length ? meals.slice(0, 2).map(m => kindLabel("nutrition", m.kind)).join(" · ") : "טרם נרשם היום"}
        />
        <SummaryTile
          module="hygiene"
          value={dailyRoutines.length ? `${doneToday}/${dailyRoutines.length}` : "—"}
          hint={dailyRoutines.length ? "משימות יומיות שבוצעו" : "אין שגרה מוגדרת"}
        />
        <SummaryTile
          module="purchases"
          value={openPurchases.length ? `${openPurchases.length} פתוחים` : "הכל נרכש"}
          hint={openPurchases.length ? openPurchases.slice(0, 2).map(p => p.title).join(" · ") : "אין פריטים ממתינים"}
        />
        <SummaryTile
          module="care"
          value={nextAppointments.length ? formatDateShort(nextAppointments[0].occurred_on) : "אין תור"}
          hint={
            nextAppointments.length
              ? `${kindLabel("care", nextAppointments[0].kind)}${nextAppointments[0].occurred_at ? " · " + formatTime(nextAppointments[0].occurred_at) : ""}`
              : "לא נקבעו תורים קרובים"
          }
        />
      </div>

      <SectionTitle>עדכונים אחרונים</SectionTitle>
      <Card style={{ padding: recent.length ? 8 : 16 }}>
        {recent.length === 0 ? (
          <EmptyState icon="🌱" text="עדיין אין רישומים. בחרו נושא מהתפריט למעלה כדי להתחיל." />
        ) : (
          <div style={{ display: "grid", gap: 4 }}>
            {recent.map(entry => {
              const def = MODULES[entry.module];
              return (
                <Link
                  key={entry.id}
                  href={def.href}
                  style={{
                    display: "flex", alignItems: "center", gap: 10,
                    padding: "9px 8px", borderRadius: 10, textDecoration: "none",
                    color: "inherit",
                  }}
                >
                  <span aria-hidden style={{ fontSize: 16 }}>{def.icon}</span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", fontSize: 13, fontWeight: 500 }}>
                      {entry.title || kindLabel(entry.module, entry.kind)}
                    </span>
                    <span style={{ display: "block", fontSize: 10.5, color: "var(--ink4)", marginTop: 1 }}>
                      {entry.created_by_name} · {formatDateShort(entry.occurred_on)}
                    </span>
                  </span>
                  {entry.status && (
                    <span style={{
                      fontSize: 10.5, fontWeight: 500, whiteSpace: "nowrap",
                      color: statusTone(entry.module, entry.status),
                    }}>
                      {statusLabel(entry.module, entry.status)}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        )}
      </Card>

      <p style={{
        fontSize: 11, color: "var(--ink4)", textAlign: "center",
        marginTop: 22, lineHeight: 1.7,
      }}>
        המרחב הזה מיועד לתיאום סביב {ctx.family.child_name} בלבד.
        <br />
        אין כאן הודעות אישיות — רק רישום מובנה בארבעת הנושאים.
      </p>
    </>
  );
}

function SummaryTile({ module, value, hint }: { module: keyof typeof MODULES; value: string; hint: string }) {
  const def = MODULES[module];
  return (
    <Link href={def.href} style={{ textDecoration: "none", color: "inherit" }}>
      <div style={{
        background: def.tint, border: `1px solid ${def.color}33`,
        borderRadius: "var(--r-lg)", padding: 14, height: "100%",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
          <span aria-hidden>{def.icon}</span>
          <span style={{ fontSize: 11.5, fontWeight: 600, color: def.color }}>{def.label}</span>
        </div>
        <div className="num" style={{ fontSize: 17, fontWeight: 600, color: "var(--ink)" }}>{value}</div>
        <div style={{ fontSize: 11, color: "var(--ink3)", marginTop: 3, lineHeight: 1.5 }}>{hint}</div>
      </div>
    </Link>
  );
}
