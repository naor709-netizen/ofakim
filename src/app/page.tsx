"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { loadEvents, loadCategories, type DbEvent, type DbCategory } from "@/lib/events";
import {
  toCalendarEvents, groupByDay, matchesAudience, weekStartOf, startOfDay,
  addDays, weekRangeLabel, fmtWeekday, fmtDayMonth, relativeDayLabel,
  AUDIENCES, type AudienceId, type CalendarEvent,
} from "@/lib/calendar";
import { EventCard } from "@/components/EventCard";
import { SiteHeader } from "@/components/SiteHeader";
import { LoadError } from "@/components/LoadError";

export default function HomePage() {
  const [events, setEvents] = useState<DbEvent[]>([]);
  const [categories, setCategories] = useState<DbCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [audience, setAudience] = useState<AudienceId>("all");
  const [today] = useState(() => startOfDay(Date.now()));
  const [weekStart, setWeekStart] = useState(() => weekStartOf(Date.now()));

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

    // A staff member publishing an event should show up here without a reload.
    const channel = supabase
      .channel("home-events")
      .on("postgres_changes", { event: "*", schema: "public", table: "events" }, () => {
        loadEvents().then(r => { if (!cancelled) setEvents(r.data); });
      })
      .subscribe();

    return () => { cancelled = true; supabase.removeChannel(channel); };
  }, []);

  const all = useMemo(
    () => toCalendarEvents(events, categories),
    [events, categories]
  );

  const visible = useMemo(
    () => all.filter(e => matchesAudience(e.ageGroups, audience)),
    [all, audience]
  );

  const weekEnd = addDays(weekStart, 6);
  const days = useMemo(
    () => groupByDay(visible, weekStart, 7, today),
    [visible, weekStart, today]
  );
  const weekCount = days.reduce((n, d) => n + d.events.length, 0);
  const isThisWeek = weekStart === weekStartOf(today);

  // Everything still ahead, after the week on screen. Keeps the page useful
  // during a quiet week instead of showing an empty state and nothing else.
  const upcoming = useMemo(
    () => visible
      .filter(e => e.startTs > weekEnd)
      .sort((a, b) => a.startTs - b.startTs)
      .slice(0, 6),
    [visible, weekEnd]
  );

  const nextWeekWithEvents = useMemo(() => {
    const future = visible.filter(e => e.endTs > weekEnd).map(e => e.startTs);
    return future.length ? weekStartOf(Math.min(...future)) : null;
  }, [visible, weekEnd]);

  return (
    <div style={{ minHeight: "100dvh", background: "var(--paper)" }}>
      <SiteHeader action={{ href: "/luach", label: "לוח שנתי" }} />

      <main id="main" style={{ maxWidth: 780, margin: "0 auto", padding: "var(--s5) var(--s4) var(--s7)" }}>

        {/* ---------- This week ---------- */}
        <section aria-labelledby="week-heading">
          <h1 id="week-heading" className="disp" style={{ fontSize: "var(--t-h1)" }}>
            מה קורה השבוע באופקים
          </h1>
          <p style={{ color: "var(--ink2)", marginTop: 6, fontSize: "var(--t-sm)" }}>
            לוח האירועים של מנהל החינוך ומחלקת הנוער. פתוח לכולם, בלי הרשמה.
          </p>

          {loadFailed && <LoadError />}

          <div className="card" style={{ padding: "var(--s3)", marginTop: "var(--s4)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "var(--s2)" }}>
              <button
                type="button"
                className="btn"
                onClick={() => setWeekStart(w => addDays(w, -7))}
                aria-label="השבוע הקודם"
                style={{ minWidth: 44, padding: 0 }}
              >
                ›
              </button>

              <div style={{ flex: 1, textAlign: "center", minWidth: 0 }}>
                <p style={{ fontSize: "var(--t-h3)", fontWeight: 700, margin: 0 }}>
                  {isThisWeek ? "השבוע" : weekRangeLabel(weekStart, weekEnd)}
                </p>
                <p style={{ fontSize: "var(--t-xs)", color: "var(--ink2)", margin: "2px 0 0", fontWeight: 600 }}>
                  {isThisWeek && `${weekRangeLabel(weekStart, weekEnd)} · `}
                  {loading
                    ? "טוען…"
                    : weekCount === 0 ? "אין אירועים"
                    : weekCount === 1 ? "אירוע אחד"
                    : `${weekCount} אירועים`}
                </p>
              </div>

              <button
                type="button"
                className="btn"
                onClick={() => setWeekStart(w => addDays(w, 7))}
                aria-label="השבוע הבא"
                style={{ minWidth: 44, padding: 0 }}
              >
                ‹
              </button>
            </div>

            {!isThisWeek && (
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => setWeekStart(weekStartOf(today))}
                style={{ width: "100%", marginTop: "var(--s2)" }}
              >
                חזרה לשבוע הנוכחי
              </button>
            )}

            <fieldset style={{ border: "none", padding: 0, margin: "var(--s3) 0 0", borderTop: "1px solid var(--line)", paddingTop: "var(--s3)" }}>
              <legend className="sr-only">סינון לפי קהל יעד</legend>
              <div className="scroll-x no-scrollbar" style={{ display: "flex", gap: 6, paddingBottom: 2 }}>
                {AUDIENCES.map(a => {
                  const active = audience === a.id;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setAudience(a.id)}
                      aria-pressed={active}
                      className="btn sm"
                      style={{
                        flexShrink: 0,
                        borderRadius: "var(--r-full)",
                        background: active ? "var(--parent)" : "var(--surface)",
                        color: active ? "#fff" : "var(--ink2)",
                        borderColor: active ? "var(--parent)" : "var(--line2)",
                      }}
                    >
                      {a.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </div>

          {loading ? (
            <div style={{ display: "grid", gap: "var(--s3)", marginTop: "var(--s4)" }}>
              <span className="sr-only" role="status">טוען את אירועי השבוע</span>
              {[0, 1, 2].map(i => (
                <div key={i} className="skeleton" style={{ height: 108, borderRadius: "var(--r-lg)" }} />
              ))}
            </div>
          ) : days.length > 0 ? (
            <div style={{ marginTop: "var(--s5)", display: "grid", gap: "var(--s5)" }}>
              {days.map(day => (
                <section key={day.dayTs} aria-label={`${fmtWeekday(day.dayTs)} ${fmtDayMonth(day.dayTs)}`}>
                  <div style={{ display: "flex", alignItems: "baseline", gap: "var(--s2)", marginBottom: "var(--s3)" }}>
                    <h2 style={{ fontSize: "var(--t-h3)", fontWeight: 700 }}>{fmtWeekday(day.dayTs)}</h2>
                    <span style={{ fontSize: "var(--t-sm)", color: "var(--ink2)", fontWeight: 600 }}>
                      {fmtDayMonth(day.dayTs)}
                    </span>
                    {day.isToday && (
                      <span
                        style={{
                          fontSize: "var(--t-xs)", fontWeight: 700, color: "var(--ink)",
                          background: "var(--accent)", padding: "2px 9px",
                          borderRadius: "var(--r-full)",
                        }}
                      >
                        היום
                      </span>
                    )}
                    <span aria-hidden="true" style={{ flex: 1, height: 1, background: "var(--line)" }} />
                  </div>
                  <div style={{ display: "grid", gap: "var(--s3)" }}>
                    {day.events.map(e => <EventCard key={e.id} event={e} today={today} />)}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className="card" style={{ marginTop: "var(--s4)", padding: "var(--s6) var(--s4)", textAlign: "center" }}>
              <p style={{ fontSize: "var(--t-h3)", fontWeight: 700 }}>
                {audience === "all" ? "אין אירועים בשבוע הזה" : "אין אירועים מתאימים בשבוע הזה"}
              </p>
              <p style={{ color: "var(--ink2)", fontSize: "var(--t-sm)", marginTop: 6 }}>
                {audience === "all"
                  ? "אפשר לדפדף לשבוע אחר, או לראות את כל השנה."
                  : "אפשר להסיר את הסינון או לדפדף לשבוע אחר."}
              </p>
              <div style={{ display: "flex", gap: "var(--s2)", justifyContent: "center", flexWrap: "wrap", marginTop: "var(--s4)" }}>
                {audience !== "all" && (
                  <button type="button" className="btn" onClick={() => setAudience("all")}>
                    הצגת כל הקהלים
                  </button>
                )}
                {nextWeekWithEvents !== null && (
                  <button type="button" className="btn parent" onClick={() => setWeekStart(nextWeekWithEvents)}>
                    לשבוע הבא עם אירועים ←
                  </button>
                )}
              </div>
            </div>
          )}
        </section>

        {/* ---------- What's coming ---------- */}
        {!loading && upcoming.length > 0 && (
          <section aria-labelledby="upcoming-heading" style={{ marginTop: "var(--s7)" }}>
            <div className="section-head">
              <h2 id="upcoming-heading" style={{ fontSize: "var(--t-h2)", fontWeight: 700 }}>בהמשך</h2>
              <Link href="/luach" style={{ fontSize: "var(--t-sm)", fontWeight: 600, color: "var(--parent-d)" }}>
                כל השנה ←
              </Link>
            </div>
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 1, background: "var(--line)", borderRadius: "var(--r-lg)", overflow: "hidden", border: "1px solid var(--line)" }}>
              {upcoming.map(e => <UpcomingRow key={e.id} event={e} today={today} />)}
            </ul>
          </section>
        )}

        {/* ---------- Resident wayfinding ---------- */}
        <section aria-labelledby="more-heading" style={{ marginTop: "var(--s7)" }}>
          <h2 id="more-heading" style={{ fontSize: "var(--t-h2)", fontWeight: 700, marginBottom: "var(--s3)" }}>
            עוד בלוח
          </h2>
          <div style={{ display: "grid", gap: "var(--s3)", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
            <NavCard
              href="/luach"
              title="הלוח השנתי המלא"
              body="כל האירועים של השנה, לפי חודשים, עם חיפוש וייצוא ליומן."
            />
            <NavCard
              href="/luach/onboarding"
              title="התאמה אישית"
              body="בוחרים את הגילאים של הילדים ומקבלים לוח מסונן. נשמר במכשיר, ללא הרשמה."
            />
          </div>
        </section>
      </main>

      <StaffEntry />
    </div>
  );
}

// =====================================================================

function UpcomingRow({ event, today }: { event: CalendarEvent; today: number }) {
  const relative = relativeDayLabel(event.startTs, today);
  return (
    <li style={{ background: "var(--surface)" }}>
      <Link
        href="/luach"
        style={{
          display: "flex", alignItems: "center", gap: "var(--s3)",
          padding: "var(--s3) var(--s4)", minHeight: 56,
          textDecoration: "none", color: "inherit",
        }}
      >
        <span
          aria-hidden="true"
          style={{ width: 8, height: 8, borderRadius: "50%", background: event.categoryColor, flexShrink: 0 }}
        />
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontWeight: 600, fontSize: "var(--t-sm)" }}>{event.name}</span>
          <span style={{ display: "block", fontSize: "var(--t-xs)", color: "var(--ink3)" }}>
            {event.categoryName}
            {event.location ? ` · ${event.location}` : ""}
          </span>
        </span>
        <span style={{ flexShrink: 0, textAlign: "end" }}>
          <span style={{ display: "block", fontSize: "var(--t-sm)", fontWeight: 700 }}>
            {fmtDayMonth(event.startTs)}
          </span>
          {relative && (
            <span style={{ display: "block", fontSize: "var(--t-xs)", color: "var(--ink3)" }}>{relative}</span>
          )}
        </span>
      </Link>
    </li>
  );
}

function NavCard({ href, title, body }: { href: string; title: string; body: string }) {
  return (
    <Link
      href={href}
      className="card card-link"
      style={{ padding: "var(--s4)", textDecoration: "none", color: "inherit", display: "block" }}
    >
      <p style={{ fontWeight: 700, fontSize: "var(--t-h3)", margin: 0 }}>{title}</p>
      <p style={{ color: "var(--ink2)", fontSize: "var(--t-sm)", margin: "6px 0 0" }}>{body}</p>
      <p style={{ color: "var(--parent-d)", fontSize: "var(--t-sm)", fontWeight: 600, margin: "var(--s3) 0 0" }}>
        מעבר ←
      </p>
    </Link>
  );
}

/**
 * Staff entry sits at the bottom, deliberately. Residents are 99% of the
 * traffic and never need it; putting it up top asked every visitor to
 * choose a door before seeing anything.
 */
function StaffEntry() {
  return (
    <footer style={{ background: "var(--ink)", color: "#fff", marginTop: "var(--s8)" }}>
      <div style={{ maxWidth: 780, margin: "0 auto", padding: "var(--s6) var(--s4)" }}>
        <h2 style={{ fontSize: "var(--t-h2)", fontWeight: 700 }}>כניסת צוות</h2>
        <p style={{ color: "#C3CAD4", fontSize: "var(--t-sm)", marginTop: 8, maxWidth: "48ch" }}>
          לעובדי מנהל החינוך ומחלקת הנוער — כאן מוסיפים ומעדכנים אירועים בלוח השנתי.
          הכניסה עם חשבון Google של העירייה, ובאישור מנהל המערכת.
        </p>

        <div
          style={{
            display: "flex", gap: "var(--s2)", flexWrap: "wrap",
            marginTop: "var(--s4)", maxWidth: 460,
          }}
        >
          <Link
            href="/login"
            className="btn lg"
            style={{ flex: "1 1 200px", background: "#fff", color: "var(--ink)", borderColor: "#fff" }}
          >
            כניסה עם Google
          </Link>
          <Link
            href="/luach"
            className="btn lg"
            style={{ flex: "1 1 200px", background: "transparent", color: "#fff", borderColor: "rgba(255,255,255,0.35)" }}
          >
            לצפייה בלוח בלבד
          </Link>
        </div>

        <p style={{ color: "#8E97A4", fontSize: "var(--t-xs)", marginTop: "var(--s6)" }}>
          עיריית אופקים · מנהל החינוך ומחלקת הנוער
        </p>
      </div>
    </footer>
  );
}
