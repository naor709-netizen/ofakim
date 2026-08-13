import { CATEGORIES, DEMO_EVENTS } from "./data";
import { currentSchoolYearStart, yearForMonth } from "./calendar";
import type { DbEvent, DbCategory } from "./events";

/**
 * Sample content for local development only.
 *
 * A calendar with no events can't be designed against — every surface
 * collapses into its empty state. This fills the gap when a developer
 * runs the app without Supabase credentials.
 *
 * It must never reach a resident. Showing invented events on a municipal
 * calendar would send someone to a school gate on the wrong evening, so
 * this is gated on the dev build **and** on credentials being absent;
 * a misconfigured production deploy shows the honest error instead.
 */
export function shouldUseDemoData(isConfigured: boolean): boolean {
  return process.env.NODE_ENV === "development" && !isConfigured;
}

const CATEGORY_BY_ID = new Map(CATEGORIES.map(c => [c.id, c]));

export function demoCategories(): DbCategory[] {
  return CATEGORIES.map((c, i) => ({
    id: c.id,
    name: c.name,
    department: c.department,
    color: c.color,
    display_order: i,
  }));
}

function toDbEvent(
  e: {
    id: string; name: string; categoryId: string;
    startMonth: number; endMonth: number;
    startDay?: number; endDay?: number;
    ageGroups: string[]; location?: string; responsible?: string;
  },
  overrides: Partial<DbEvent> = {}
): DbEvent {
  const category = CATEGORY_BY_ID.get(e.categoryId as never);
  const schoolYearStart = currentSchoolYearStart();
  return {
    id: e.id,
    name: e.name,
    description: null,
    category_id: e.categoryId,
    category_ids: [e.categoryId],
    start_month: e.startMonth,
    end_month: e.endMonth,
    start_day: e.startDay ?? null,
    end_day: e.endDay ?? null,
    start_year: yearForMonth(e.startMonth, schoolYearStart),
    end_year: yearForMonth(e.endMonth, schoolYearStart),
    start_time: null,
    end_time: null,
    location: e.location ?? null,
    age_groups: e.ageGroups,
    responsible: e.responsible ?? null,
    status: "published",
    image_url: null,
    created_at: "",
    updated_at: "",
    categories: category
      ? { id: category.id, name: category.name, department: category.department, color: category.color, display_order: 0 }
      : undefined,
    ...overrides,
  };
}

/**
 * A handful of events anchored to today, so the week view always has
 * something in it whatever day the app is opened on — including the
 * today / tomorrow states, which are the ones worth looking at.
 */
function eventsAroundToday(): DbEvent[] {
  const now = new Date();
  const at = (offsetDays: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() + offsetDays);
    return { month: d.getMonth() + 1, day: d.getDate(), year: d.getFullYear() };
  };

  const spec: Array<{
    id: string; name: string; categoryId: string; description: string;
    from: number; to: number; startTime: string | null; endTime: string | null;
    location: string; ageGroups: string[]; responsible: string; poster?: string;
  }> = [
    {
      id: "demo-1", name: "חוג רובוטיקה — מפגש פתיחה", categoryId: "elementary",
      description: "מפגש היכרות פתוח להורים ולילדים. אפשר להצטרף גם באמצע השנה.",
      from: 0, to: 0, startTime: "17:00", endTime: "18:30",
      location: "המגנט", ageGroups: ["א-ו"], responsible: "מיכל כהן",
      poster: "/demo/poster-robotics.svg",
    },
    {
      id: "demo-2", name: "ערב הורים — כיתות ז׳", categoryId: "secondary",
      description: "מפגש עם המחנכים לקראת פתיחת השנה.",
      from: 0, to: 0, startTime: "20:00", endTime: null,
      location: "אולם בית הספר", ageGroups: ["ז-ט"], responsible: "דוד אלמוג",
    },
    {
      id: "demo-3", name: "פעילות קיץ בפארק", categoryId: "recreation",
      description: "משחקים, דוכני יצירה ומתקנים מתנפחים לכל המשפחה. כניסה חופשית.",
      from: 1, to: 1, startTime: "18:00", endTime: "21:00",
      location: "פארק העירוני", ageGroups: ["משפחות"], responsible: "מחלקת הנוער",
      poster: "/demo/poster-park.svg",
    },
    {
      id: "demo-4", name: "טיול משפחות לנחל", categoryId: "social",
      description: "יציאה מרוכזת מהמרכז הקהילתי. יש להביא כובע ומים.",
      from: 3, to: 3, startTime: "07:30", endTime: "14:00",
      location: "מרכז קהילתי", ageGroups: ["משפחות"], responsible: "רונית שגב",
    },
    {
      id: "demo-5", name: "סדנת הכנה לכיתה א׳", categoryId: "early",
      description: "סדנה להורים לילדי גן חובה, בהנחיית הפסיכולוגית החינוכית.",
      from: 5, to: 5, startTime: "19:30", endTime: null,
      location: "גן הדס", ageGroups: ["גן"], responsible: "שרה לוי",
    },
  ];

  return spec.map(s => {
    const start = at(s.from);
    const end = at(s.to);
    const category = CATEGORY_BY_ID.get(s.categoryId as never);
    return {
      id: s.id,
      name: s.name,
      description: s.description,
      category_id: s.categoryId,
      category_ids: [s.categoryId],
      start_month: start.month, end_month: end.month,
      start_day: start.day, end_day: end.day,
      start_year: start.year, end_year: end.year,
      start_time: s.startTime, end_time: s.endTime,
      location: s.location,
      age_groups: s.ageGroups,
      responsible: s.responsible,
      status: "published" as const,
      image_url: s.poster ?? null,
      created_at: "", updated_at: "",
      categories: category
        ? { id: category.id, name: category.name, department: category.department, color: category.color, display_order: 0 }
        : undefined,
    };
  });
}

export function demoEvents(): DbEvent[] {
  return [...eventsAroundToday(), ...DEMO_EVENTS.map(e => toDbEvent(e))];
}
