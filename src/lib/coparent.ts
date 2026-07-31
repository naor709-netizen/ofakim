"use client";

import { supabase } from "./supabase";

// =====================================================
// Types
// =====================================================
export type CpModule = "nutrition" | "hygiene" | "purchases" | "care";

export interface CpFamily {
  id: string;
  child_name: string;
  child_birthdate: string | null;
  allergies: string[];
  dietary_notes: string | null;
  invite_code: string;
  created_by: string | null;
}

export interface CpMember {
  family_id: string;
  user_id: string;
  email: string | null;
  display_name: string;
  joined_at: string;
}

export interface CpRoutine {
  id: string;
  family_id: string;
  module: string;
  label: string;
  cadence: "daily" | "weekly";
  display_order: number;
  active: boolean;
}

export interface CpEntry {
  id: string;
  family_id: string;
  module: CpModule;
  kind: string;
  title: string;
  detail: string | null;
  status: string | null;
  quantity: string | null;
  cost: number | null;
  occurred_on: string;
  occurred_at: string | null;
  routine_id: string | null;
  assigned_to: string | null;
  note: string | null;
  created_by: string;
  created_by_name: string;
  created_at: string;
  updated_at: string;
}

export type NewEntry = Omit<
  CpEntry,
  "id" | "created_at" | "updated_at" | "created_by" | "created_by_name"
> & { id?: string };

// =====================================================
// Module definitions — the only four subjects the two
// parents coordinate on. Nothing here is free-form chat:
// every entry is a kind + a status, with one short note.
// =====================================================
export interface CpOption {
  id: string;
  label: string;
}

export interface CpModuleDef {
  id: CpModule;
  label: string;
  short: string;
  icon: string;
  color: string;
  tint: string;
  href: string;
  blurb: string;
  kinds: CpOption[];
  statuses: CpOption[];
  defaultStatus: string;
}

export const NOTE_MAX = 200;

export const MODULES: Record<CpModule, CpModuleDef> = {
  nutrition: {
    id: "nutrition",
    label: "תזונה ושתייה",
    short: "תזונה",
    icon: "🍎",
    color: "#C9762B",
    tint: "#FBF0E4",
    href: "/coparent/nutrition",
    blurb: "מה אכלה ושתתה, ומתי",
    kinds: [
      { id: "breakfast", label: "ארוחת בוקר" },
      { id: "lunch", label: "ארוחת צהריים" },
      { id: "dinner", label: "ארוחת ערב" },
      { id: "snack", label: "ארוחת ביניים" },
      { id: "drink", label: "שתייה" },
    ],
    statuses: [
      { id: "all", label: "הכל" },
      { id: "most", label: "רוב" },
      { id: "half", label: "חצי" },
      { id: "little", label: "מעט" },
      { id: "refused", label: "סירבה" },
    ],
    defaultStatus: "all",
  },
  hygiene: {
    id: "hygiene",
    label: "היגיינה",
    short: "היגיינה",
    icon: "🛁",
    color: "#2C7F9B",
    tint: "#E6F2F6",
    href: "/coparent/hygiene",
    blurb: "מקלחת, צחצוח שיניים ושגרה יומית",
    kinds: [
      { id: "shower", label: "מקלחת" },
      { id: "teeth", label: "צחצוח שיניים" },
      { id: "hair", label: "חפיפת ראש" },
      { id: "nails", label: "גזירת ציפורניים" },
      { id: "clothes", label: "החלפת בגדים" },
      { id: "other", label: "אחר" },
    ],
    statuses: [
      { id: "done", label: "בוצע" },
      { id: "partial", label: "חלקי" },
      { id: "skipped", label: "לא בוצע" },
    ],
    defaultStatus: "done",
  },
  purchases: {
    id: "purchases",
    label: "רכישות עבורה",
    short: "רכישות",
    icon: "🛒",
    color: "#6B5BC4",
    tint: "#EEECFA",
    href: "/coparent/purchases",
    blurb: "מה צריך לקנות, מי קונה ומה כבר נרכש",
    kinds: [
      { id: "clothing", label: "ביגוד והנעלה" },
      { id: "school", label: "ציוד לימודי" },
      { id: "hygiene", label: "מוצרי היגיינה" },
      { id: "health", label: "תרופות ומרשמים" },
      { id: "toys", label: "צעצועים ופנאי" },
      { id: "other", label: "אחר" },
    ],
    statuses: [
      { id: "needed", label: "נדרש" },
      { id: "claimed", label: "בטיפול" },
      { id: "bought", label: "נרכש" },
    ],
    defaultStatus: "needed",
  },
  care: {
    id: "care",
    label: "טיפולים",
    short: "טיפולים",
    icon: "🩺",
    color: "#A94A6C",
    tint: "#F8E9EF",
    href: "/coparent/care",
    blurb: "תורים, טיפולים ותרופות קבועות",
    kinds: [
      { id: "doctor", label: "רופא ילדים" },
      { id: "dentist", label: "רופא שיניים" },
      { id: "therapy", label: "טיפול רגשי" },
      { id: "speech", label: "קלינאית תקשורת" },
      { id: "occupational", label: "ריפוי בעיסוק" },
      { id: "vaccine", label: "חיסון" },
      { id: "medication", label: "תרופה קבועה" },
      { id: "other", label: "אחר" },
    ],
    statuses: [
      { id: "scheduled", label: "נקבע" },
      { id: "done", label: "בוצע" },
      { id: "missed", label: "לא התקיים" },
      { id: "cancelled", label: "בוטל" },
    ],
    defaultStatus: "scheduled",
  },
};

export const MODULE_LIST: CpModuleDef[] = [
  MODULES.nutrition,
  MODULES.hygiene,
  MODULES.purchases,
  MODULES.care,
];

export const DEFAULT_ROUTINES: { label: string; cadence: "daily" | "weekly" }[] = [
  { label: "צחצוח שיניים – בוקר", cadence: "daily" },
  { label: "מקלחת", cadence: "daily" },
  { label: "צחצוח שיניים – ערב", cadence: "daily" },
  { label: "החלפת בגדים", cadence: "daily" },
  { label: "חפיפת ראש", cadence: "weekly" },
  { label: "גזירת ציפורניים", cadence: "weekly" },
];

export function kindLabel(module: CpModule, kind: string): string {
  return MODULES[module].kinds.find(k => k.id === kind)?.label ?? kind;
}

export function statusLabel(module: CpModule, status: string | null): string {
  if (!status) return "";
  return MODULES[module].statuses.find(s => s.id === status)?.label ?? status;
}

/** Muted red for the statuses that mean "did not happen". */
export function statusTone(module: CpModule, status: string | null): string {
  const negative = ["refused", "skipped", "missed", "cancelled"];
  if (status && negative.includes(status)) return "#B4472F";
  if (status === "needed") return "#B4472F";
  if (status === "claimed") return "#B07A16";
  return MODULES[module].color;
}

// =====================================================
// Dates — the whole app works in local time, keyed by
// an ISO yyyy-mm-dd string.
// =====================================================
export function todayKey(): string {
  return dateKey(new Date());
}

export function dateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function shiftDay(key: string, days: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return dateKey(dt);
}

const HE_DAYS = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];
const HE_MONTHS = [
  "ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני",
  "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר",
];

export function formatDay(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  if (key === todayKey()) return "היום";
  if (key === shiftDay(todayKey(), -1)) return "אתמול";
  if (key === shiftDay(todayKey(), 1)) return "מחר";
  return `יום ${HE_DAYS[dt.getDay()]}, ${d} ב${HE_MONTHS[dt.getMonth()]}`;
}

export function formatDateShort(key: string): string {
  const [, m, d] = key.split("-").map(Number);
  return `${d}.${m}`;
}

export function formatTime(t: string | null): string {
  return t ? t.slice(0, 5) : "";
}

// =====================================================
// Auth + family
// =====================================================
export async function getUser() {
  const { data } = await supabase.auth.getUser();
  return data.user;
}

export async function signOut() {
  await supabase.auth.signOut();
}

export interface CpContext {
  family: CpFamily;
  members: CpMember[];
  me: CpMember;
}

/** Resolves the signed-in user's family, or null when they have not joined one. */
export async function loadContext(): Promise<CpContext | null> {
  const user = await getUser();
  if (!user) return null;

  const { data: membership } = await supabase
    .from("cp_members")
    .select("family_id")
    .eq("user_id", user.id)
    .order("joined_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (!membership) return null;

  const familyId = (membership as { family_id: string }).family_id;

  const [{ data: family }, { data: members }] = await Promise.all([
    supabase.from("cp_families").select("*").eq("id", familyId).maybeSingle(),
    supabase.from("cp_members").select("*").eq("family_id", familyId),
  ]);
  if (!family) return null;

  const list = (members ?? []) as CpMember[];
  const me = list.find(m => m.user_id === user.id);
  if (!me) return null;

  return { family: family as CpFamily, members: list, me };
}

function generateInviteCode(): string {
  // No 0/O/1/I — the code gets read aloud or typed from a screenshot.
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

export async function createFamily(input: {
  childName: string;
  childBirthdate?: string;
  myName: string;
}): Promise<{ familyId?: string; error?: string }> {
  const user = await getUser();
  if (!user) return { error: "not_authenticated" };

  const { data: family, error } = await supabase
    .from("cp_families")
    .insert({
      child_name: input.childName.trim(),
      child_birthdate: input.childBirthdate || null,
      invite_code: generateInviteCode(),
      created_by: user.id,
    })
    .select()
    .single();
  if (error || !family) return { error: error?.message ?? "create_failed" };

  const familyId = (family as CpFamily).id;

  const { error: memberError } = await supabase.from("cp_members").insert({
    family_id: familyId,
    user_id: user.id,
    email: user.email ?? null,
    display_name: input.myName.trim() || user.email || "הורה",
  });
  if (memberError) return { error: memberError.message };

  await supabase.from("cp_routines").insert(
    DEFAULT_ROUTINES.map((r, i) => ({
      family_id: familyId,
      module: "hygiene",
      label: r.label,
      cadence: r.cadence,
      display_order: i,
    }))
  );

  return { familyId };
}

export async function joinFamily(
  code: string,
  myName: string
): Promise<{ familyId?: string; error?: string }> {
  const { data, error } = await supabase.rpc("cp_join_family", {
    code: code.trim(),
    name: myName.trim(),
  });
  if (error) {
    if (error.message.includes("invalid_code")) return { error: "invalid_code" };
    if (error.message.includes("family_full")) return { error: "family_full" };
    return { error: error.message };
  }
  return { familyId: data as string };
}

export async function updateFamily(
  familyId: string,
  patch: Partial<Pick<CpFamily, "child_name" | "child_birthdate" | "allergies" | "dietary_notes">>
): Promise<{ error?: string }> {
  const { error } = await supabase.from("cp_families").update(patch).eq("id", familyId);
  return { error: error?.message };
}

export async function updateMyName(
  familyId: string,
  displayName: string
): Promise<{ error?: string }> {
  const user = await getUser();
  if (!user) return { error: "not_authenticated" };
  const { error } = await supabase
    .from("cp_members")
    .update({ display_name: displayName.trim() })
    .eq("family_id", familyId)
    .eq("user_id", user.id);
  return { error: error?.message };
}

export function otherParent(ctx: CpContext): CpMember | null {
  return ctx.members.find(m => m.user_id !== ctx.me.user_id) ?? null;
}

export function memberName(ctx: CpContext, userId: string | null): string {
  if (!userId) return "";
  return ctx.members.find(m => m.user_id === userId)?.display_name ?? "הורה";
}

// =====================================================
// Entries
// =====================================================
export async function listEntries(
  familyId: string,
  opts: { module?: CpModule; from?: string; to?: string; limit?: number } = {}
): Promise<CpEntry[]> {
  let q = supabase.from("cp_entries").select("*").eq("family_id", familyId);
  if (opts.module) q = q.eq("module", opts.module);
  if (opts.from) q = q.gte("occurred_on", opts.from);
  if (opts.to) q = q.lte("occurred_on", opts.to);
  const { data, error } = await q
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(opts.limit ?? 300);
  if (error) return [];
  return (data ?? []) as CpEntry[];
}

/** Newest writes first, regardless of which day they describe. */
export async function listRecent(familyId: string, limit = 10): Promise<CpEntry[]> {
  const { data, error } = await supabase
    .from("cp_entries")
    .select("*")
    .eq("family_id", familyId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) return [];
  return (data ?? []) as CpEntry[];
}

export async function createEntry(
  ctx: CpContext,
  entry: Omit<NewEntry, "family_id">
): Promise<{ entry?: CpEntry; error?: string }> {
  const { data, error } = await supabase
    .from("cp_entries")
    .insert({
      ...entry,
      note: entry.note ? entry.note.slice(0, NOTE_MAX) : null,
      family_id: ctx.family.id,
      created_by: ctx.me.user_id,
      created_by_name: ctx.me.display_name,
    })
    .select()
    .single();
  if (error) return { error: error.message };
  return { entry: data as CpEntry };
}

export async function updateEntry(
  id: string,
  patch: Partial<CpEntry>
): Promise<{ error?: string }> {
  const clean = { ...patch };
  if (typeof clean.note === "string") clean.note = clean.note.slice(0, NOTE_MAX);
  const { error } = await supabase.from("cp_entries").update(clean).eq("id", id);
  return { error: error?.message };
}

export async function deleteEntry(id: string): Promise<{ error?: string }> {
  const { error } = await supabase.from("cp_entries").delete().eq("id", id);
  return { error: error?.message };
}

/** Fires `onChange` whenever either parent writes to this family's log. */
export function subscribeEntries(familyId: string, onChange: () => void) {
  const channel = supabase
    .channel(`cp_entries:${familyId}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "cp_entries", filter: `family_id=eq.${familyId}` },
      onChange
    )
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

// =====================================================
// Routines (hygiene checklist)
// =====================================================
export async function listRoutines(familyId: string): Promise<CpRoutine[]> {
  const { data, error } = await supabase
    .from("cp_routines")
    .select("*")
    .eq("family_id", familyId)
    .eq("active", true)
    .order("display_order", { ascending: true });
  if (error) return [];
  return (data ?? []) as CpRoutine[];
}

export async function addRoutine(
  familyId: string,
  label: string,
  cadence: "daily" | "weekly",
  order: number
): Promise<{ error?: string }> {
  const { error } = await supabase.from("cp_routines").insert({
    family_id: familyId,
    module: "hygiene",
    label: label.trim(),
    cadence,
    display_order: order,
  });
  return { error: error?.message };
}

export async function removeRoutine(id: string): Promise<{ error?: string }> {
  const { error } = await supabase.from("cp_routines").update({ active: false }).eq("id", id);
  return { error: error?.message };
}

/**
 * Ticking a checklist item writes a normal entry tagged with the routine id;
 * un-ticking removes it. The unique index on (routine_id, occurred_on) keeps
 * this safe when both parents tap the same item at once.
 */
export async function toggleRoutine(
  ctx: CpContext,
  routine: CpRoutine,
  day: string,
  existing: CpEntry | undefined,
  status: string
): Promise<{ error?: string }> {
  if (existing) {
    if (existing.status === status) return deleteEntry(existing.id);
    return updateEntry(existing.id, { status });
  }
  const { error } = await createEntry(ctx, {
    module: "hygiene",
    kind: "routine",
    title: routine.label,
    detail: null,
    status,
    quantity: null,
    cost: null,
    occurred_on: day,
    occurred_at: null,
    routine_id: routine.id,
    assigned_to: null,
    note: null,
  });
  return { error };
}
