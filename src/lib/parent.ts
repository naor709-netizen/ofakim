"use client";

/**
 * Resident personalization — device-local, no account.
 *
 * Residents never sign in: the calendar is public information and a login
 * wall on it is a bug. The preference lives in this browser only, which
 * also means the city never holds a list of children's names.
 *
 * (The old `parent_profiles` table is left in place but unused. See the
 * note at the end of schema-v2-auth-rls.sql.)
 */

export interface Child {
  id: string;
  name: string;
  grade: string;
}

export interface ParentProfile {
  familyName: string;
  neighborhood: string;
  children: Child[];
  interests: string[];
  notifications: {
    whatsapp: boolean;
    emailWeekly: boolean;
    reminders: boolean;
  };
  email?: string;
  phone?: string;
}

export const GRADES = [
  "גן", "טרום-חובה", "חובה",
  "א'", "ב'", "ג'", "ד'", "ה'", "ו'",
  "ז'", "ח'", "ט'",
  "י'", "יא'", "יב'",
];

export const INTEREST_AREAS = [
  { id: "early",       label: "גיל הרך",         icon: "🧸" },
  { id: "elementary",  label: "חינוך יסודי",     icon: "📚" },
  { id: "secondary",   label: "על-יסודי",         icon: "🎓" },
  { id: "camps",       label: "קייטנות וחופשות",  icon: "🏖" },
  { id: "sports",      label: "ספורט",           icon: "⚽" },
  { id: "arts",        label: "אומנות ויצירה",   icon: "🎨" },
  { id: "music",       label: "מוזיקה",          icon: "🎵" },
  { id: "youth",       label: "תנועות נוער",     icon: "🏕" },
  { id: "social",      label: "מעורבות חברתית",  icon: "🤝" },
  { id: "family",      label: "אירועי משפחה",    icon: "👨‍👩‍👧" },
];

const STORAGE_KEY = "ofakim-parent-profile";

export const EMPTY_PROFILE: ParentProfile = {
  familyName: "",
  neighborhood: "",
  children: [],
  interests: [],
  notifications: { whatsapp: true, emailWeekly: true, reminders: false },
};

export function loadProfile(): ParentProfile | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ParentProfile>;
    return { ...EMPTY_PROFILE, ...parsed };
  } catch {
    // Corrupted entry helps nobody — drop it rather than crash the page.
    localStorage.removeItem(STORAGE_KEY);
    return null;
  }
}

export function saveProfile(profile: ParentProfile): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
}

export function clearProfile(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(STORAGE_KEY);
}

export function hasProfile(): boolean {
  return loadProfile() !== null;
}
