"use client";

import { useId, useState } from "react";
import {
  MONTHS_SHORT, whenLabel, isMultiDay, fmtFullDate, hhmm, hebrewDayOfMonth,
  type CalendarEvent,
} from "@/lib/calendar";
import { addToGoogleCalendar, shareWhatsapp } from "@/lib/export";

export type EventLayout = "card" | "timeline";

/**
 * The one event representation in the product — same data, same actions,
 * same disclosure behaviour everywhere a resident meets an event.
 *
 * Two layouts, because the two surfaces ask different questions. The week
 * view is read down a single day, so `timeline` promotes the hour to the
 * headline and hangs events off one spine. The year view is browsed by
 * month, where a date block does more work than an hour, so it uses `card`.
 */
export function EventCard({
  event,
  today,
  layout = "card",
}: {
  event: CalendarEvent;
  today: number;
  layout?: EventLayout;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  const start = new Date(event.startTs);
  const end = new Date(event.endTs);
  const multi = isMultiDay(event);
  const isNow = today >= event.startTs && today <= event.endTs;

  function share() {
    const when = multi
      ? `${fmtFullDate(event.startTs)} – ${fmtFullDate(event.endTs)}`
      : `${fmtFullDate(event.startTs)}${hhmm(event.startTime) ? ` בשעה ${hhmm(event.startTime)}` : ""}`;
    shareWhatsapp(
      [
        event.name,
        when,
        event.location ? `מיקום: ${event.location}` : null,
        event.description,
        "",
        "מתוך לוח האירועים של עיריית אופקים",
      ].filter(Boolean).join("\n")
    );
  }

  function toCalendar() {
    addToGoogleCalendar({
      title: event.name,
      description: event.description ?? undefined,
      location: event.location ?? undefined,
      startYear: event.startYear, startMonth: event.startMonth, startDay: event.startDay,
      endYear: event.endYear, endMonth: event.endMonth, endDay: event.endDay,
    });
  }

  const details = (
    <>
      {event.imageUrl && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src={event.imageUrl} alt={`פוסטר האירוע ${event.name}`} className="ev-poster" />
      )}
      {event.responsible && (
        <p className="ev-detail">
          <span className="ev-detail-label">איש קשר:</span> {event.responsible}
        </p>
      )}
      <div className="ev-actions">
        <button type="button" className="btn sm" onClick={share}>שיתוף בוואטסאפ</button>
        <button type="button" className="btn sm" onClick={toCalendar}>הוספה ליומן</button>
      </div>
    </>
  );

  // ---------------------------------------------------------------- timeline
  if (layout === "timeline") {
    return (
      <article
        className="tl-item"
        data-open={open}
        data-event={event.id}
        style={{ "--chip-c": event.categoryColor } as React.CSSProperties}
      >
        <span className="tl-node" aria-hidden="true" />

        <button
          type="button"
          className="tl-main"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen(o => !o)}
        >
          <span className="tl-head">
            <time className="tl-time" dateTime={start.toISOString().slice(0, 10)}>
              {whenLabel(event)}
            </time>
            <span className="tl-toggle" aria-hidden="true"><Chevron /></span>
          </span>

          <h3 className="tl-name">{event.name}</h3>

          {event.description && (
            <p className={open ? "tl-desc" : "tl-desc clamp-2"}>{event.description}</p>
          )}

          <ul className="tl-meta">
            {isNow && <li className="tl-now">מתקיים עכשיו</li>}
            <li className="tl-cat">{event.categoryName}</li>
            {event.location && <li>{event.location}</li>}
            {event.ageGroups.length > 0 && <li>{event.ageGroups.join(" · ")}</li>}
          </ul>
        </button>

        <div id={panelId} className="tl-panel">
          <div className="tl-panel-body" inert={!open}>{details}</div>
        </div>
      </article>
    );
  }

  // -------------------------------------------------------------------- card
  return (
    <article
      className="ev"
      data-open={open}
      style={{ "--chip-c": event.categoryColor } as React.CSSProperties}
    >
      <button
        type="button"
        className="ev-main"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(o => !o)}
      >
        <time className="ev-date" dateTime={start.toISOString().slice(0, 10)}>
          <span className="ev-date-num">
            {multi ? `${start.getDate()}–${end.getDate()}` : start.getDate()}
          </span>
          <span className="ev-date-mon">
            {multi && start.getMonth() !== end.getMonth()
              ? `${MONTHS_SHORT[start.getMonth()]}–${MONTHS_SHORT[end.getMonth()]}`
              : MONTHS_SHORT[start.getMonth()]}
          </span>
          {!multi && <span className="ev-date-heb">{hebrewDayOfMonth(event.startTs)}</span>}
        </time>

        <div className="ev-body">
          {/* Title and time share a line at every width — the two things a
              parent scans for shouldn't be separated by the description. */}
          <div className="ev-head">
            <h3 className="ev-name">{event.name}</h3>
            <p className="ev-when">
              <span className="ev-dot" aria-hidden="true" />
              {whenLabel(event)}
            </p>
          </div>

          {event.description && (
            <p className={open ? "ev-desc" : "ev-desc clamp-2"}>{event.description}</p>
          )}

          <ul className="ev-meta">
            {isNow && <li className="chip ev-live">מתקיים עכשיו</li>}
            <li className="chip ev-cat">{event.categoryName}</li>
            {event.location && <li className="chip">{event.location}</li>}
            {event.ageGroups.length > 0 && <li className="chip">{event.ageGroups.join(" · ")}</li>}
          </ul>
        </div>

        <span className="ev-toggle" aria-hidden="true">
          <Chevron />
        </span>
      </button>

      {/* Kept in the DOM so the open/close can animate; `inert` keeps the
          collapsed actions out of the tab order and off screen readers. */}
      <div id={panelId} className="ev-panel">
        <div className="ev-panel-inner" inert={!open}>
          <div className="ev-panel-body">{details}</div>
        </div>
      </div>
    </article>
  );
}

function Chevron() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}
