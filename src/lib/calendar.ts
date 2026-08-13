import { HDate, gematriya, getHolidaysOnDate, Locale } from "@hebcal/core";
import type { DbEvent, DbCategory } from "./events";

// =====================================================================
// Hebrew date vocabulary
// =====================================================================

export const MONTHS = [
  "ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני",
  "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר",
];

export const MONTHS_SHORT = [
  "ינו׳", "פבר׳", "מרץ", "אפר׳", "מאי", "יוני",
  "יולי", "אוג׳", "ספט׳", "אוק׳", "נוב׳", "דצמ׳",
];

export const DAY_NAMES = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];
export const DAY_NAMES_SHORT = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"];

// =====================================================================
// Day arithmetic. Everything is a local-midnight timestamp so comparisons
// are exact — an event either falls on a day or it doesn't.
// =====================================================================

export function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function addDays(ts: number, n: number): number {
  const d = new Date(ts);
  d.setDate(d.getDate() + n);
  return d.getTime();
}

/** Sunday — the first day of the week in Israel. */
export function weekStartOf(ts: number): number {
  const d = new Date(startOfDay(ts));
  d.setDate(d.getDate() - d.getDay());
  return d.getTime();
}

export function dateTs(year: number, month: number, day: number): number {
  return new Date(year, month - 1, day).setHours(0, 0, 0, 0);
}

export function daysBetween(a: number, b: number): number {
  return Math.round((startOfDay(b) - startOfDay(a)) / 86_400_000);
}

// =====================================================================
// School year
//
// Events carry a month and sometimes a day, but not always a year. The
// school year runs September–August, so a month on its own is enough to
// place it: months 9–12 belong to the opening calendar year, 1–8 to the
// next one. Derived from today rather than hardcoded, so it rolls over
// on its own every September.
// =====================================================================

export function currentSchoolYearStart(now: number = Date.now()): number {
  const d = new Date(now);
  return d.getMonth() + 1 >= 9 ? d.getFullYear() : d.getFullYear() - 1;
}

export function yearForMonth(month: number, schoolYearStart = currentSchoolYearStart()): number {
  return month >= 9 ? schoolYearStart : schoolYearStart + 1;
}

/** September→August, in reading order — how staff and parents think of the year. */
export const SCHOOL_YEAR_MONTHS = [9, 10, 11, 12, 1, 2, 3, 4, 5, 6, 7, 8];

/** "תשפ״ו" for the school year opening in the given Gregorian year. */
export function schoolYearLabel(schoolYearStart = currentSchoolYearStart()): string {
  // October 1st is safely after Rosh Hashana, so the Hebrew year is the one
  // the school year is named for.
  const hebrewYear = new HDate(new Date(schoolYearStart, 9, 1)).getFullYear();
  return gematriya(hebrewYear % 1000);
}

// =====================================================================
// Formatting
// =====================================================================

export function fmtDayMonth(ts: number): string {
  const d = new Date(ts);
  return `${d.getDate()} ב${MONTHS[d.getMonth()]}`;
}

export function fmtFullDate(ts: number): string {
  const d = new Date(ts);
  return `${d.getDate()} ב${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function fmtWeekday(ts: number): string {
  return `יום ${DAY_NAMES[new Date(ts).getDay()]}`;
}

export function weekRangeLabel(startTs: number, endTs: number): string {
  const a = new Date(startTs);
  const b = new Date(endTs);
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) {
    return `${a.getDate()}–${b.getDate()} ב${MONTHS[a.getMonth()]}`;
  }
  if (a.getFullYear() === b.getFullYear()) {
    return `${a.getDate()} ב${MONTHS_SHORT[a.getMonth()]} – ${b.getDate()} ב${MONTHS_SHORT[b.getMonth()]}`;
  }
  return `${a.getDate()} ב${MONTHS_SHORT[a.getMonth()]} ${a.getFullYear()} – ${b.getDate()} ב${MONTHS_SHORT[b.getMonth()]} ${b.getFullYear()}`;
}

/** "היום" / "מחר" / "בעוד 3 ימים" — a relative label residents read faster. */
export function relativeDayLabel(ts: number, today: number = startOfDay(Date.now())): string | null {
  const diff = daysBetween(today, ts);
  if (diff === 0) return "היום";
  if (diff === 1) return "מחר";
  if (diff === 2) return "מחרתיים";
  if (diff > 2 && diff <= 6) return `בעוד ${diff} ימים`;
  return null;
}

export function hhmm(time: string | null): string | null {
  return time ? time.slice(0, 5) : null;
}

// =====================================================================
// The Hebrew calendar
//
// A parent in Ofakim holds two dates at once — the school runs on the
// Gregorian one, the year runs on the Hebrew one. Showing both is
// information, not ornament, and it's what makes this a calendar for
// this city rather than a generic date list.
// =====================================================================

/** "י״ט אב תשפ״ו" — nikkud suppressed, it reads cleaner at small sizes. */
export function hebrewDate(ts: number, withYear = true): string {
  return new HDate(new Date(ts)).renderGematriya(true, !withYear);
}

/** Day of the Hebrew month alone: "י״ט". Used in the compact week strip. */
export function hebrewDayOfMonth(ts: number): string {
  return gematriya(new HDate(new Date(ts)).getDate());
}

/**
 * The holidays a parent checking a city calendar actually needs.
 *
 * An allowlist rather than a flag filter: hebcal's MINOR_HOLIDAY bucket
 * holds Chanukah and Purim alongside observances like Rosh Hashana
 * LaMa'aser Behemah, which means nothing to almost anyone reading this
 * and crowds out the day's events. Matched on hebcal's untranslated
 * `desc`, which is stable across locales and versions.
 */
// Single-day holidays: matched exactly. Loose prefix matching is what let
// "Yom Kippur Katan Elul" and "Rosh Hashana LaBehemot" through — both are
// real observances, neither belongs on a parent's events calendar.
const EXACT_HOLIDAYS = new Set([
  "Yom Kippur", "Tu BiShvat", "Purim", "Shushan Purim", "Lag BaOmer",
  "Yom HaShoah", "Yom HaZikaron", "Yom HaAtzma'ut", "Yom Yerushalayim",
  "Shmini Atzeret", "Simchat Torah", "Tish'a B'Av",
  // The eves of the major festivals: schools let out early and the city
  // changes rhythm, so they belong on a calendar of what's happening.
  "Erev Rosh Hashana", "Erev Yom Kippur", "Erev Sukkot",
  "Erev Pesach", "Erev Shavuot",
]);

// Multi-day festivals, where hebcal appends a day marker: "Pesach III",
// "Chanukah: 2 Candles", "Rosh Hashana 5787". The suffix must be a Roman
// numeral, a number, or a colon — anything else is a different observance
// that merely starts with the same words.
const FESTIVAL_PREFIXES = ["Rosh Hashana", "Sukkot", "Pesach", "Shavuot", "Chanukah"];
const FESTIVAL_SUFFIX = /^(?::|\s+(?:[IVX]+\b|\d))/;

function isShownHoliday(desc: string): boolean {
  if (EXACT_HOLIDAYS.has(desc)) return true;
  return FESTIVAL_PREFIXES.some(
    p => desc.startsWith(p) && FESTIVAL_SUFFIX.test(desc.slice(p.length))
  );
}

/**
 * Hebrew holiday names falling on a date, Israel scheme.
 *
 * Computed rather than read from a table: the old hardcoded list pinned
 * each holiday to one Gregorian date, so it silently went wrong the
 * following year.
 */
export function holidaysOn(ts: number): string[] {
  try {
    const events = getHolidaysOnDate(new HDate(new Date(ts)), true) ?? [];
    const names = events
      .filter(e => isShownHoliday(e.getDesc()))
      .map(e => e.render("he"))
      // Chanukah renders as "חנוכה: נר ג׳" — the candle count is detail
      // that doesn't fit a one-line label.
      .map(n => n.split(":")[0].trim())
      // hebcal renders Hebrew with nikkud; nothing else in this UI has it,
      // and it is unreadable at label sizes.
      .map(n => Locale.hebrewStripNikkud(n))
      // "ראש השנה 5787" — the Hebrew year arrives in Latin digits, which
      // reads as a typo next to Hebrew numerals. The band already says
      // which year it is.
      .map(n => n.replace(/\s+\d{4}$/, "").trim());
    return [...new Set(names)];
  } catch {
    return [];
  }
}

/** Time-of-day greeting. Small, warm, and it changes through the day. */
export function greeting(now: number = Date.now()): string {
  const h = new Date(now).getHours();
  if (h < 5)  return "לילה טוב";
  if (h < 12) return "בוקר טוב";
  if (h < 17) return "צהריים טובים";
  if (h < 21) return "ערב טוב";
  return "לילה טוב";
}

// =====================================================================
// Event normalisation
// =====================================================================

export type CalendarEvent = {
  id: string;
  name: string;
  description: string | null;
  categoryName: string;
  categoryColor: string;
  department: "education" | "youth" | "both" | null;
  location: string | null;
  ageGroups: string[];
  responsible: string | null;
  imageUrl: string | null;
  /** Local-midnight timestamps, inclusive on both ends. */
  startTs: number;
  endTs: number;
  startTime: string | null;
  endTime: string | null;
  startYear: number; startMonth: number; startDay: number;
  endYear: number;   endMonth: number;   endDay: number;
};

export function toCalendarEvents(
  events: DbEvent[],
  categories: DbCategory[],
  schoolYearStart = currentSchoolYearStart()
): CalendarEvent[] {
  const byId = new Map(categories.map(c => [c.id, c]));

  return events.map(e => {
    const ids = e.category_ids?.length ? e.category_ids : e.category_id ? [e.category_id] : [];
    const category =
      ids.map(id => byId.get(id)).find((c): c is DbCategory => !!c) ?? e.categories ?? null;

    const startYear = e.start_year ?? yearForMonth(e.start_month, schoolYearStart);
    const endYear   = e.end_year   ?? yearForMonth(e.end_month,   schoolYearStart);
    const startDay  = e.start_day ?? 1;
    const endDay    = e.end_day   ?? startDay;

    const startTs = dateTs(startYear, e.start_month, startDay);
    let endTs     = dateTs(endYear, e.end_month, endDay);
    // A range that ends before it starts is bad data, not a time machine.
    if (endTs < startTs) endTs = startTs;

    return {
      id: e.id,
      name: e.name,
      description: e.description,
      categoryName: category?.name ?? "כללי",
      categoryColor: category?.color ?? "#6B7686",
      department: category?.department ?? null,
      location: e.location,
      ageGroups: e.age_groups ?? [],
      responsible: e.responsible,
      imageUrl: e.image_url,
      startTs,
      endTs,
      startTime: e.start_time,
      endTime: e.end_time,
      startYear, startMonth: e.start_month, startDay,
      endYear,   endMonth: e.end_month,     endDay,
    };
  });
}

export function isMultiDay(e: CalendarEvent): boolean {
  return e.endTs > e.startTs;
}

export function occursOn(e: CalendarEvent, dayTs: number): boolean {
  return dayTs >= e.startTs && dayTs <= e.endTs;
}

/** When an event should be listed: on its first day within the window. */
export function listedOn(e: CalendarEvent, dayTs: number, windowStart: number): boolean {
  return occursOn(e, dayTs) && dayTs === Math.max(e.startTs, windowStart);
}

export type DayGroup = { dayTs: number; isToday: boolean; events: CalendarEvent[] };

export function groupByDay(
  events: CalendarEvent[],
  windowStart: number,
  days: number,
  today: number = startOfDay(Date.now())
): DayGroup[] {
  const groups: DayGroup[] = [];
  for (let i = 0; i < days; i++) {
    const dayTs = addDays(windowStart, i);
    const onDay = events
      .filter(e => listedOn(e, dayTs, windowStart))
      .sort((a, b) => (a.startTime ?? "").localeCompare(b.startTime ?? ""));
    if (onDay.length === 0) continue;
    groups.push({ dayTs, isToday: dayTs === today, events: onDay });
  }
  return groups;
}

/** Human label for when an event happens — a range, a time, or all day. */
export function whenLabel(e: CalendarEvent): string {
  if (isMultiDay(e)) return weekRangeLabel(e.startTs, e.endTs);
  const start = hhmm(e.startTime);
  if (!start) return "כל היום";
  const end = hhmm(e.endTime);
  return end && end !== start ? `${start}–${end}` : start;
}

// =====================================================================
// Audience filter
// =====================================================================

export type AudienceId = "all" | "family" | "early" | "elementary" | "secondary" | "youth";

export const AUDIENCES: { id: AudienceId; label: string }[] = [
  { id: "all",        label: "הכל" },
  { id: "family",     label: "משפחות" },
  { id: "early",      label: "גיל הרך" },
  { id: "elementary", label: "יסודי" },
  { id: "secondary",  label: "על-יסודי" },
  { id: "youth",      label: "נוער" },
];

const AUDIENCE_KEYWORDS: Record<Exclude<AudienceId, "all">, string[]> = {
  family:     ["משפחה", "משפחות", "קהילה"],
  early:      ["גן", "גיל הרך", "0-3", "3-6"],
  elementary: ["יסודי", "א-ו", "א'", "ב'", "ג'", "ד'", "ה'", "ו'"],
  secondary:  ["על-יסודי", "תיכון", "חטיבה", "ז-ט", "י-יב", "ז'", "ח'", "ט'", "י'", "יא", "יב"],
  youth:      ["נוער", "מדריכים", "תנועה"],
};

export function matchesAudience(ageGroups: string[], audience: AudienceId): boolean {
  if (audience === "all") return true;
  if (ageGroups.length === 0) return false;
  return ageGroups.some(g => AUDIENCE_KEYWORDS[audience].some(k => g.includes(k)));
}
