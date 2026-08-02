"use client";

import { useId, useState } from "react";
import {
  MONTHS_SHORT, whenLabel, isMultiDay, fmtFullDate, hhmm,
  type CalendarEvent,
} from "@/lib/calendar";
import { addToGoogleCalendar, shareWhatsapp } from "@/lib/export";

/**
 * The one event representation in the product. The home page, the calendar
 * and search results all render this, so an event looks the same wherever
 * a resident meets it.
 */
export function EventCard({ event, today }: { event: CalendarEvent; today: number }) {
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

  return (
    <article className="ev" style={{ "--chip-c": event.categoryColor } as React.CSSProperties}>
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
        </time>

        <div className="ev-body">
          <h3 className="ev-name">{event.name}</h3>

          <p className="ev-when">
            <span className="ev-dot" aria-hidden="true" />
            {whenLabel(event)}
            {isNow && <span className="ev-live">מתקיים עכשיו</span>}
          </p>

          {event.description && (
            <p className={open ? "ev-desc" : "ev-desc clamp-2"}>{event.description}</p>
          )}

          <ul className="ev-meta">
            <li className="chip">{event.categoryName}</li>
            {event.location && <li className="chip">{event.location}</li>}
            {event.ageGroups.length > 0 && <li className="chip">{event.ageGroups.join(" · ")}</li>}
          </ul>
        </div>

        <span className="ev-toggle" aria-hidden="true">{open ? "−" : "+"}</span>
      </button>

      <div id={panelId} className="ev-panel" hidden={!open}>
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
          <button type="button" className="btn sm" onClick={share}>
            שיתוף בוואטסאפ
          </button>
          <button type="button" className="btn sm" onClick={toCalendar}>
            הוספה ליומן
          </button>
        </div>
      </div>
    </article>
  );
}
