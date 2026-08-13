"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { loadEvents, loadCategories, type DbEvent, type DbCategory } from "@/lib/events";
import {
  toCalendarEvents, matchesAudience, startOfDay, MONTHS, SCHOOL_YEAR_MONTHS,
  currentSchoolYearStart, schoolYearLabel, yearForMonth,
  AUDIENCES, type AudienceId, type CalendarEvent,
} from "@/lib/calendar";
import { generateICal, downloadICal } from "@/lib/export";
import { EventCard } from "@/components/EventCard";
import { SiteHeader } from "@/components/SiteHeader";
import { LoadError } from "@/components/LoadError";

type DeptFilter = "all" | "education" | "youth";

const DEPTS: { id: DeptFilter; label: string }[] = [
  { id: "all",       label: "הכל" },
  { id: "education", label: "מנהל החינוך" },
  { id: "youth",     label: "מחלקת הנוער" },
];

export default function LuachPage() {
  const [events, setEvents] = useState<DbEvent[]>([]);
  const [categories, setCategories] = useState<DbCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [audience, setAudience] = useState<AudienceId>("all");
  const [dept, setDept] = useState<DeptFilter>("all");
  const [month, setMonth] = useState<number | "all">("all");
  const [today] = useState(() => startOfDay(Date.now()));

  const schoolYearStart = currentSchoolYearStart();

  useEffect(() => {
    let cancelled = false;

    Promise.all([loadEvents(), loadCategories()]).then(([evs, cats]) => {
      if (cancelled) return;
      setEvents(evs.data);
      setCategories(cats.data);
      setLoadFailed(!evs.ok);
      setLoading(false);
    });

    if (!isSupabaseConfigured) return () => { cancelled = true; };

    const channel = supabase
      .channel("luach-events")
      .on("postgres_changes", { event: "*", schema: "public", table: "events" }, () => {
        loadEvents().then(r => { if (!cancelled) setEvents(r.data); });
      })
      .subscribe();

    return () => { cancelled = true; supabase.removeChannel(channel); };
  }, []);

  const all = useMemo(
    () => toCalendarEvents(events, categories, schoolYearStart),
    [events, categories, schoolYearStart]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all
      .filter(e => matchesAudience(e.ageGroups, audience))
      .filter(e => dept === "all" || e.department === dept || e.department === "both")
      .filter(e => month === "all" || e.startMonth === month || e.endMonth === month)
      .filter(e =>
        !q ||
        e.name.toLowerCase().includes(q) ||
        (e.description ?? "").toLowerCase().includes(q) ||
        (e.location ?? "").toLowerCase().includes(q) ||
        e.categoryName.toLowerCase().includes(q)
      )
      .sort((a, b) => a.startTs - b.startTs);
  }, [all, audience, dept, month, query]);

  // Grouped the way the school year runs, September first.
  const byMonth = useMemo(() => {
    const groups = new Map<number, CalendarEvent[]>();
    for (const e of filtered) {
      const list = groups.get(e.startMonth) ?? [];
      list.push(e);
      groups.set(e.startMonth, list);
    }
    return SCHOOL_YEAR_MONTHS
      .filter(m => groups.has(m))
      .map(m => ({ month: m, events: groups.get(m)! }));
  }, [filtered]);

  const activeFilters = (audience !== "all" ? 1 : 0) + (dept !== "all" ? 1 : 0) + (month !== "all" ? 1 : 0) + (query ? 1 : 0);

  function exportAll() {
    downloadICal(
      `ofakim-${schoolYearStart}`,
      generateICal(filtered.map(e => ({
        uid: e.id,
        title: e.name,
        description: e.description ?? undefined,
        location: e.location ?? undefined,
        startYear: e.startYear, startMonth: e.startMonth, startDay: e.startDay,
        endYear: e.endYear, endMonth: e.endMonth, endDay: e.endDay,
      })))
    );
  }

  function clearFilters() {
    setAudience("all"); setDept("all"); setMonth("all"); setQuery("");
  }

  return (
    <div style={{ minHeight: "100dvh", background: "var(--paper)" }}>
      <SiteHeader action={{ href: "/", label: "מה קורה השבוע" }} />

      <main id="main" style={{ maxWidth: 780, margin: "0 auto", padding: "var(--s5) var(--s4) var(--s7)" }}>
        <h1 className="disp" style={{ fontSize: "var(--t-h1)" }}>
          לוח השנה המלא
        </h1>
        <p style={{ color: "var(--ink2)", marginTop: 6, fontSize: "var(--t-sm)" }}>
          שנת הלימודים {schoolYearLabel(schoolYearStart)} · ספטמבר {schoolYearStart} – אוגוסט {schoolYearStart + 1}
        </p>

        {loadFailed && <LoadError />}

        {/* ---------- Controls ---------- */}
        <div className="card grid-safe" style={{ padding: "var(--s4)", marginTop: "var(--s4)", display: "grid", gap: "var(--s4)" }}>
          <div className="f-field" style={{ margin: 0 }}>
            <label className="f-label" htmlFor="luach-search">חיפוש אירוע</label>
            <input
              id="luach-search"
              type="search"
              className="f-input"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="שם אירוע, מקום או נושא"
            />
          </div>

          <FilterRow label="חודש">
            <Chip active={month === "all"} onClick={() => setMonth("all")}>כל השנה</Chip>
            {SCHOOL_YEAR_MONTHS.map(m => (
              <Chip key={m} active={month === m} onClick={() => setMonth(m)}>
                {MONTHS[m - 1]}
                <span style={{ opacity: 0.65, fontWeight: 500 }}>
                  {String(yearForMonth(m, schoolYearStart)).slice(2)}
                </span>
              </Chip>
            ))}
          </FilterRow>

          <FilterRow label="קהל יעד">
            {AUDIENCES.map(a => (
              <Chip key={a.id} active={audience === a.id} onClick={() => setAudience(a.id)}>{a.label}</Chip>
            ))}
          </FilterRow>

          <FilterRow label="מחלקה">
            {DEPTS.map(d => (
              <Chip key={d.id} active={dept === d.id} onClick={() => setDept(d.id)}>{d.label}</Chip>
            ))}
          </FilterRow>
        </div>

        {/* ---------- Result summary ---------- */}
        <div
          className="section-head"
          style={{ marginTop: "var(--s5)", alignItems: "center", flexWrap: "wrap" }}
        >
          <p role="status" style={{ fontSize: "var(--t-sm)", fontWeight: 600, color: "var(--ink2)", margin: 0 }}>
            {loading
              ? "טוען…"
              : filtered.length === 0 ? "אין תוצאות"
              : filtered.length === 1 ? "אירוע אחד" : `${filtered.length} אירועים`}
          </p>
          <div style={{ display: "flex", gap: "var(--s2)", flexWrap: "wrap" }}>
            {activeFilters > 0 && (
              <button type="button" className="btn sm ghost" onClick={clearFilters}>
                ניקוי הסינון ({activeFilters})
              </button>
            )}
            {filtered.length > 0 && (
              <button type="button" className="btn sm" onClick={exportAll}>
                הורדה ליומן
              </button>
            )}
          </div>
        </div>

        {/* ---------- Results ---------- */}
        {loading ? (
          <div style={{ display: "grid", gap: "var(--s3)" }}>
            {[0, 1, 2, 3].map(i => (
              <div key={i} className="skeleton" style={{ height: 108, borderRadius: "var(--r-lg)" }} />
            ))}
          </div>
        ) : byMonth.length > 0 ? (
          <div style={{ display: "grid", gap: "var(--s6)" }}>
            {byMonth.map(group => (
              <section key={group.month} aria-labelledby={`m-${group.month}`}>
                <div style={{ display: "flex", alignItems: "baseline", gap: "var(--s2)", marginBottom: "var(--s3)" }}>
                  <h2 id={`m-${group.month}`} style={{ fontSize: "var(--t-h2)", fontWeight: 700 }}>
                    {MONTHS[group.month - 1]}
                  </h2>
                  <span className="num" style={{ fontSize: "var(--t-sm)", color: "var(--ink3)", fontWeight: 600 }}>
                    {yearForMonth(group.month, schoolYearStart)}
                  </span>
                  <span aria-hidden="true" style={{ flex: 1, height: 1, background: "var(--line)" }} />
                  <span style={{ fontSize: "var(--t-xs)", color: "var(--ink3)", fontWeight: 600 }}>
                    {group.events.length}
                  </span>
                </div>
                <div style={{ display: "grid", gap: "var(--s3)" }}>
                  {group.events.map(e => <EventCard key={e.id} event={e} today={today} />)}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="card" style={{ padding: "var(--s6) var(--s4)", textAlign: "center" }}>
            <p style={{ fontSize: "var(--t-h3)", fontWeight: 700 }}>לא נמצאו אירועים</p>
            <p style={{ color: "var(--ink2)", fontSize: "var(--t-sm)", marginTop: 6 }}>
              {activeFilters > 0
                ? "נסו להסיר חלק מהסינון, או לחפש מילה אחרת."
                : "עדיין לא פורסמו אירועים לשנה הזו."}
            </p>
            {activeFilters > 0 && (
              <button type="button" className="btn parent" onClick={clearFilters} style={{ marginTop: "var(--s4)" }}>
                ניקוי כל הסינון
              </button>
            )}
          </div>
        )}

        {/* ---------- Personalization offer ---------- */}
        <div
          className="card"
          style={{ marginTop: "var(--s7)", padding: "var(--s4)", background: "var(--parent-ll)", borderColor: "var(--parent-l)" }}
        >
          <p style={{ fontWeight: 700, fontSize: "var(--t-h3)", color: "var(--parent-dd)", margin: 0 }}>
            רוצים לוח לפי הילדים שלכם?
          </p>
          <p style={{ color: "var(--parent-dd)", fontSize: "var(--t-sm)", margin: "6px 0 0", opacity: 0.9 }}>
            בוחרים כיתות ותחומי עניין, ורואים רק את מה שרלוונטי. נשמר במכשיר שלכם בלבד —
            בלי הרשמה ובלי למסור פרטים לעירייה.
          </p>
          <Link href="/luach/onboarding" className="btn parent" style={{ marginTop: "var(--s3)" }}>
            התאמה אישית ←
          </Link>
        </div>

        {/* No "last updated" stamp: it printed today's date rather than when
            the calendar actually changed, which tells a parent the listings
            are fresh when they may not be. It also baked the build date into
            the prerendered HTML and then changed on hydration. */}
        <p style={{ marginTop: "var(--s6)", fontSize: "var(--t-xs)", color: "var(--ink3)", textAlign: "center" }}>
          <Link href="/login" style={{ color: "var(--ink3)", fontWeight: 600 }}>כניסת צוות</Link>
        </p>
      </main>
    </div>
  );
}

// =====================================================================

function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <fieldset style={{ border: "none", padding: 0, margin: 0 }}>
      <legend className="f-label" style={{ padding: 0, marginBottom: 8 }}>{label}</legend>
      <div className="scroll-x no-scrollbar" style={{ display: "flex", gap: 6, paddingBottom: 2 }}>
        {children}
      </div>
    </fieldset>
  );
}

function Chip({
  active, onClick, children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="btn sm"
      style={{
        flexShrink: 0,
        gap: 4,
        borderRadius: "var(--r-full)",
        background: active ? "var(--parent)" : "var(--surface)",
        color: active ? "#fff" : "var(--ink2)",
        borderColor: active ? "var(--parent)" : "var(--line2)",
      }}
    >
      {children}
    </button>
  );
}
