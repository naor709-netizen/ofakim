"use client";

import { useCallback, useRef, useState, useEffect } from "react";
import {
  whenLabel, fmtWeekday, fmtDayMonth, relativeDayLabel, hebrewDayOfMonth,
  MONTHS_SHORT, type CalendarEvent,
} from "@/lib/calendar";

/**
 * This week at a glance — one visual tile per event, swipeable.
 *
 * Deliberately not an auto-rotating carousel. Rotation would hide most of
 * the week behind a timer and put the answer on a delay, which is the
 * opposite of what this page is for. Everything here is also present in
 * the day-by-day list below, so the rail adds a way in without becoming
 * the only way in.
 *
 * An event's poster is used when staff have uploaded one. When they
 * haven't, the tile falls back to the date set in the category's own
 * colour — the calendar's own material, rather than a grey placeholder
 * box apologising for a missing image.
 */
export function WeekRail({
  events,
  today,
  onPick,
}: {
  events: CalendarEvent[];
  today: number;
  onPick: (event: CalendarEvent) => void;
}) {
  const trackRef = useRef<HTMLUListElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  const sync = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    // RTL scrollLeft runs negative in this direction; magnitude is what matters.
    const pos = Math.abs(el.scrollLeft);
    const max = el.scrollWidth - el.clientWidth;
    setAtStart(pos < 8);
    setAtEnd(pos > max - 8);
  }, []);

  useEffect(() => {
    sync();
    const el = trackRef.current;
    if (!el) return;
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, [sync, events.length]);

  function nudge(direction: 1 | -1) {
    const el = trackRef.current;
    if (!el) return;
    const step = el.clientWidth * 0.8;
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  }

  if (events.length < 2) return null;

  return (
    <section className="rail" aria-labelledby="rail-heading">
      <div className="rail-head">
        <h2 id="rail-heading" className="rail-title">השבוע במבט</h2>
        <div className="rail-nav">
          <button
            type="button"
            className="rail-btn"
            onClick={() => nudge(1)}
            disabled={atStart}
            aria-label="גלילה אחורה"
          >
            <Chev dir="back" />
          </button>
          <button
            type="button"
            className="rail-btn"
            onClick={() => nudge(-1)}
            disabled={atEnd}
            aria-label="גלילה קדימה"
          >
            <Chev dir="fwd" />
          </button>
        </div>
      </div>

      <ul className="rail-track" ref={trackRef} onScroll={sync}>
        {events.map(e => {
          const start = new Date(e.startTs);
          const relative = relativeDayLabel(e.startTs, today);
          const isNow = today >= e.startTs && today <= e.endTs;
          return (
            <li key={e.id} className="rail-item" style={{ "--chip-c": e.categoryColor } as React.CSSProperties}>
              <button type="button" className="rail-card" onClick={() => onPick(e)}>
                <span className="rail-art">
                  {e.imageUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={e.imageUrl} alt="" className="rail-img" loading="lazy" />
                  ) : (
                    <span className="rail-fallback" aria-hidden="true">
                      <span className="rail-fb-day">{start.getDate()}</span>
                      <span className="rail-fb-mon">{MONTHS_SHORT[start.getMonth()]}</span>
                      <span className="rail-fb-heb">{hebrewDayOfMonth(e.startTs)}</span>
                    </span>
                  )}
                  {isNow && <span className="rail-live">מתקיים עכשיו</span>}
                </span>

                <span className="rail-body">
                  <span className="rail-when">
                    {relative ?? fmtWeekday(e.startTs)} · {whenLabel(e)}
                  </span>
                  <span className="rail-name">{e.name}</span>
                  {e.location && <span className="rail-place">{e.location}</span>}
                </span>

                <span className="sr-only">
                  {fmtWeekday(e.startTs)} {fmtDayMonth(e.startTs)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Chev({ dir }: { dir: "fwd" | "back" }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir === "fwd" ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} />
    </svg>
  );
}
