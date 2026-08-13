"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { loadEvents, loadCategories, type DbEvent, type DbCategory } from "@/lib/events";
import {
  toCalendarEvents, groupByDay, matchesAudience, weekStartOf, startOfDay,
  addDays, weekRangeLabel, fmtWeekday, fmtDayMonth, relativeDayLabel,
  hebrewDate, holidaysOn, greeting, occursOn, DAY_NAMES_SHORT,
  AUDIENCES, type AudienceId,
} from "@/lib/calendar";
import { EventCard } from "@/components/EventCard";
import { WeekRail } from "@/components/WeekRail";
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
  // Which way the week last moved, so the swap animates toward the change
  // instead of blinking in place.
  const [dir, setDir] = useState<"fwd" | "back">("fwd");

  // This page is prerendered, so anything derived from the clock is frozen at
  // build time in the HTML — a stale date, the wrong greeting, and text that
  // visibly changes once React takes over. Date-dependent text is therefore
  // held back until the browser has mounted and can speak for the reader's
  // own clock and timezone.
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    // The one legitimate "did we reach the browser yet" signal; there is no
    // render-time way to ask, which is the whole point.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);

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

  const all = useMemo(() => toCalendarEvents(events, categories), [events, categories]);
  const visible = useMemo(
    () => all.filter(e => matchesAudience(e.ageGroups, audience)),
    [all, audience]
  );

  const weekEnd = addDays(weekStart, 6);
  const days = useMemo(() => groupByDay(visible, weekStart, 7, today), [visible, weekStart, today]);
  const weekCount = days.reduce((n, d) => n + d.events.length, 0);
  const isThisWeek = weekStart === weekStartOf(today);

  // One cell per day of the visible week: how busy it is, and whether it
  // carries a holiday. This is the thing a parent actually scans for.
  const cells = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const dayTs = addDays(weekStart, i);
      const onDay = visible.filter(e => occursOn(e, dayTs));
      return {
        dayTs,
        isToday: dayTs === today,
        isPast: dayTs < today,
        count: onDay.length,
        colors: [...new Set(onDay.map(e => e.categoryColor))].slice(0, 3),
        holiday: holidaysOn(dayTs)[0] ?? null,
      };
    });
  }, [weekStart, visible, today]);

  const upcoming = useMemo(
    () => visible.filter(e => e.startTs > weekEnd).sort((a, b) => a.startTs - b.startTs).slice(0, 5),
    [visible, weekEnd]
  );

  const nextWeekWithEvents = useMemo(() => {
    const future = visible.filter(e => e.endTs > weekEnd).map(e => e.startTs);
    return future.length ? weekStartOf(Math.min(...future)) : null;
  }, [visible, weekEnd]);

  function goWeek(delta: number) {
    setDir(delta > 0 ? "fwd" : "back");
    setWeekStart(w => addDays(w, delta * 7));
  }

  function jumpTo(ts: number) {
    setDir(ts > weekStart ? "fwd" : "back");
    setWeekStart(weekStartOf(ts));
  }

  /** Picking a tile in the rail takes you to that event in the list below,
   *  so the rail never becomes a place content only exists once. */
  function focusEvent(id: string) {
    const el = document.querySelector<HTMLElement>(`[data-event="${id}"]`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  /** Clicking a day in the strip scrolls to it rather than filtering — the
   *  week stays whole, which is what the strip is for. */
  function focusDay(dayTs: number) {
    const el = document.querySelector<HTMLElement>(`[data-day="${dayTs}"]`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (nextWeekWithEvents !== null && dayTs > weekEnd) jumpTo(nextWeekWithEvents);
  }

  const todayHolidays = holidaysOn(today);

  return (
    <div style={{ minHeight: "100dvh", background: "var(--paper)" }}>
      <SiteHeader action={{ href: "/luach", label: "לוח שנתי" }} />

      {/* ---------- Today ---------- */}
      <section className="today-band" aria-labelledby="today-heading">
        <div className="today-band-inner">
          <div className="today-top">
            {/* Placeholders keep the band the same height before and after
                mount, so nothing shifts when the real date arrives. */}
            <div className="today-head">
              <p className="today-greet">{mounted ? greeting() : " "}</p>
              <h1 id="today-heading" className="today-date">
                {mounted ? `${fmtWeekday(today)}, ${fmtDayMonth(today)}` : " "}
              </h1>
              <p className="today-hebrew">{mounted ? hebrewDate(today) : " "}</p>

              {mounted && todayHolidays.length > 0 && (
                <p className="today-holiday">{todayHolidays.join(" · ")}</p>
              )}
            </div>

            <div className="wk-nav">
            <button type="button" className="wk-nav-btn" onClick={() => goWeek(-1)} aria-label="השבוע הקודם">
              <Arrow dir="back" />
            </button>
            <span className="wk-nav-label">
              {!mounted ? " " : isThisWeek ? "השבוע" : weekRangeLabel(weekStart, weekEnd)}
              <span className="wk-nav-sub">
                {!mounted || loading
                  ? "טוען…"
                  : weekCount === 0 ? "אין אירועים"
                  : weekCount === 1 ? "אירוע אחד"
                  : `${weekCount} אירועים`}
                {mounted && isThisWeek && !loading && ` · ${weekRangeLabel(weekStart, weekEnd)}`}
              </span>
            </span>
              <button type="button" className="wk-nav-btn" onClick={() => goWeek(1)} aria-label="השבוע הבא">
                <Arrow dir="fwd" />
              </button>
            </div>
          </div>

          <div className="wk week-swap" data-dir={dir} key={weekStart} role="group" aria-label="ימי השבוע">
            {!mounted
              ? Array.from({ length: 7 }, (_, i) => <span key={i} className="wk-cell" aria-hidden="true" />)
              : cells.map((c, i) => (
              <button
                key={c.dayTs}
                type="button"
                className="wk-cell"
                style={{ "--i": i } as React.CSSProperties}
                data-today={c.isToday}
                data-empty={c.count === 0}
                onClick={() => focusDay(c.dayTs)}
                aria-label={`${fmtWeekday(c.dayTs)} ${fmtDayMonth(c.dayTs)}, ${
                  c.count === 0 ? "אין אירועים" : c.count === 1 ? "אירוע אחד" : `${c.count} אירועים`
                }${c.holiday ? `, ${c.holiday}` : ""}`}
              >
                <span className="wk-dow" aria-hidden="true">{DAY_NAMES_SHORT[new Date(c.dayTs).getDay()]}</span>
                <span className="wk-num num" aria-hidden="true">{new Date(c.dayTs).getDate()}</span>
                <span className="wk-dots" aria-hidden="true">
                  {c.colors.map((color, j) => (
                    <span key={color} className="wk-dot" style={{ color, "--i": i + j } as React.CSSProperties} />
                  ))}
                  {c.count > 3 && <span className="wk-more">+{c.count - 3}</span>}
                </span>
                {c.holiday && <span className="wk-holiday" aria-hidden="true">{c.holiday}</span>}
              </button>
            ))}
          </div>
        </div>
      </section>

      <main id="main" style={{ maxWidth: 780, margin: "0 auto", padding: "var(--s5) var(--s4) var(--s7)" }}>
        {loadFailed && <LoadError />}

        {/* ---------- Audience filter ---------- */}
        <fieldset style={{ border: "none", padding: 0, margin: "0 0 var(--s5)" }}>
          <legend className="sr-only">סינון לפי קהל יעד</legend>
          <div className="scroll-x no-scrollbar scroll-fade" style={{ display: "flex", gap: 6, paddingBottom: 2 }}>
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

        {/* ---------- This week at a glance ---------- */}
        {!loading && (
          <WeekRail
            events={days.flatMap(d => d.events)}
            today={today}
            onPick={e => focusEvent(e.id)}
          />
        )}

        {/* ---------- The week ---------- */}
        {loading ? (
          <div style={{ display: "grid", gap: "var(--s3)" }}>
            <span className="sr-only" role="status">טוען את אירועי השבוע</span>
            {[0, 1, 2].map(i => (
              <div key={i} className="skeleton" style={{ height: 116, borderRadius: "var(--r-lg)" }} />
            ))}
          </div>
        ) : days.length > 0 ? (
          <div
            className="stagger week-swap"
            data-dir={dir}
            key={`${weekStart}-${audience}`}
            style={{ display: "grid", gap: "var(--s5)" }}
          >
            {days.map((day, i) => (
              <section
                key={day.dayTs}
                data-day={day.dayTs}
                style={{ "--i": i } as React.CSSProperties}
                aria-label={`${fmtWeekday(day.dayTs)} ${fmtDayMonth(day.dayTs)}`}
              >
                <DayHeading dayTs={day.dayTs} isToday={day.isToday} today={today} />
                <div className="tl-list">
                  {day.events.map(e => (
                    <EventCard key={e.id} event={e} today={today} layout="timeline" />
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <QuietWeek
            audience={audience}
            onClearAudience={() => setAudience("all")}
            nextWeek={nextWeekWithEvents}
            onJump={jumpTo}
          />
        )}

        {/* ---------- What's coming ---------- */}
        {!loading && upcoming.length > 0 && (
          <section aria-labelledby="upcoming-heading" style={{ marginTop: "var(--s7)" }}>
            <div className="section-head">
              <h2 id="upcoming-heading" style={{ fontSize: "var(--t-h2)", fontWeight: 700 }}>בהמשך</h2>
              <Link href="/luach" style={{ fontSize: "var(--t-sm)", fontWeight: 600, color: "var(--parent-d)" }}>
                כל השנה ←
              </Link>
            </div>
            <ul className="upcoming">
              {upcoming.map(e => (
                <li key={e.id}>
                  <button type="button" className="upcoming-row" onClick={() => jumpTo(e.startTs)}>
                    <span className="upcoming-dot" style={{ background: e.categoryColor }} aria-hidden="true" />
                    <span className="upcoming-main">
                      <span className="upcoming-name">{e.name}</span>
                      <span className="upcoming-sub">
                        {e.categoryName}{e.location ? ` · ${e.location}` : ""}
                      </span>
                    </span>
                    <span className="upcoming-when">
                      <span className="upcoming-date">{fmtDayMonth(e.startTs)}</span>
                      {relativeDayLabel(e.startTs, today) && (
                        <span className="upcoming-rel">{relativeDayLabel(e.startTs, today)}</span>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ---------- Onward ---------- */}
        <section aria-labelledby="more-heading" style={{ marginTop: "var(--s7)" }}>
          <h2 id="more-heading" className="sr-only">עוד בלוח</h2>

          <Link href="/luach" className="wide-link">
            <span className="wide-link-text">
              <span className="wide-link-title">הלוח השנתי המלא</span>
              <span className="wide-link-sub">כל האירועים של השנה לפי חודשים, עם חיפוש וייצוא ליומן</span>
            </span>
            <span className="wide-link-arrow" aria-hidden="true">←</span>
          </Link>

          <p className="quiet-offer">
            רוצים לראות רק מה שמתאים לילדים שלכם?{" "}
            <Link href="/luach/onboarding">בחרו גילאים ותחומי עניין</Link> — נשמר במכשיר, ללא הרשמה.
          </p>
        </section>
      </main>

      <StaffEntry />
    </div>
  );
}

// =====================================================================

function DayHeading({ dayTs, isToday, today }: { dayTs: number; isToday: boolean; today: number }) {
  const relative = relativeDayLabel(dayTs, today);
  const holidays = holidaysOn(dayTs);

  return (
    <div className="day-head">
      <h2 className="day-head-name">{fmtWeekday(dayTs)}</h2>
      <span className="day-head-date">{fmtDayMonth(dayTs)}</span>
      {isToday ? (
        <span className="day-head-today">היום</span>
      ) : relative ? (
        <span className="day-head-rel">{relative}</span>
      ) : null}
      {holidays.length > 0 && <span className="day-head-holiday">{holidays[0]}</span>}
      <span aria-hidden="true" className="day-head-rule" />
    </div>
  );
}

/**
 * The empty week. A quiet week is a real answer, not a failure — so it says
 * when the next thing is and offers to take you there, instead of shrugging.
 */
function QuietWeek({
  audience, onClearAudience, nextWeek, onJump,
}: {
  audience: AudienceId;
  onClearAudience: () => void;
  nextWeek: number | null;
  onJump: (ts: number) => void;
}) {
  const filtered = audience !== "all";
  return (
    <div className="quiet-week">
      <CalendarGlyph />
      <p className="quiet-week-title">
        {filtered ? "אין אירועים מתאימים השבוע" : "שבוע שקט"}
      </p>
      <p className="quiet-week-sub">
        {filtered
          ? "אפשר להסיר את הסינון, או לדפדף לשבוע אחר."
          : nextWeek !== null
            ? `האירוע הבא בשבוע של ${fmtDayMonth(nextWeek)}.`
            : "עדיין לא פורסמו אירועים לתקופה הזו."}
      </p>
      <div className="quiet-week-actions">
        {filtered && (
          <button type="button" className="btn" onClick={onClearAudience}>
            הצגת כל הקהלים
          </button>
        )}
        {nextWeek !== null && (
          <button type="button" className="btn parent" onClick={() => onJump(nextWeek)}>
            קפיצה לשבוע הבא עם אירועים ←
          </button>
        )}
      </div>
    </div>
  );
}

/** A month grid reduced to its bones — one marked day, quietly breathing. */
function CalendarGlyph() {
  return (
    <svg className="quiet-glyph" viewBox="0 0 64 56" aria-hidden="true" focusable="false">
      <rect x="1" y="7" width="62" height="48" rx="8" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.45" />
      <path d="M1 19h62" stroke="currentColor" strokeWidth="1.5" opacity="0.45" />
      <path d="M16 1v10M48 1v10" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
      {[0, 1, 2, 3].map(row =>
        [0, 1, 2, 3, 4].map(col => (
          <circle key={`${row}-${col}`} cx={9 + col * 11.5} cy={28 + row * 7.5} r="1.6" fill="currentColor" opacity="0.22" />
        ))
      )}
      <circle className="quiet-glyph-mark" cx="43" cy="35.5" r="4.5" fill="var(--accent)" />
    </svg>
  );
}

function Arrow({ dir }: { dir: "fwd" | "back" }) {
  // "Forward" reads leftward in Hebrew.
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir === "fwd" ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} />
    </svg>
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

        <div style={{ display: "flex", gap: "var(--s2)", flexWrap: "wrap", marginTop: "var(--s4)", maxWidth: 460 }}>
          <Link href="/login" className="btn lg" style={{ flex: "1 1 200px", background: "#fff", color: "var(--ink)", borderColor: "#fff" }}>
            כניסה עם Google
          </Link>
          <Link href="/luach" className="btn lg" style={{ flex: "1 1 200px", background: "transparent", color: "#fff", borderColor: "rgba(255,255,255,0.35)" }}>
            לצפייה בלוח בלבד
          </Link>
        </div>

        {/* No date here. It rendered empty on the server and filled in on
            hydration, so the last line of the page visibly grew after load —
            and it restated what the top of the page already says. */}
        <p style={{ color: "#8E97A4", fontSize: "var(--t-xs)", marginTop: "var(--s6)" }}>
          עיריית אופקים · מנהל החינוך ומחלקת הנוער
        </p>
      </div>
    </footer>
  );
}
