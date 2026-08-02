"use client";

import { supabase } from "./supabase";

export type AppUser = {
  id: string;
  email: string;
  full_name: string;
  role: "admin" | "staff";
  department: "education" | "youth" | null;
  active: boolean;
  avatar_url: string | null;
  auth_user_id: string | null;
  last_login_at?: string | null;
};

export type Department = "education" | "youth";

/** Where a given staff member belongs after signing in. */
export function homeRouteFor(user: AppUser): string {
  if (!user.active) return "/login";
  if (user.role === "admin") return "/admin";
  if (user.department === "education") return "/education";
  if (user.department === "youth") return "/youth";
  return "/login";
}

// =====================================================================
// Session
//
// Identity comes from Supabase Auth (Google), and the staff row is looked
// up by the auth user id — never by an email the browser typed in. There
// is no client-writable session; clearing storage logs you out, it does
// not log you in as someone else.
// =====================================================================

/**
 * The signed-in staff member, or null if not signed in / not yet approved.
 *
 * Never rejects. A rejected promise here leaves every caller stuck on its
 * loading state forever — a login screen that spins because the network
 * hiccuped is worse than one that says "not signed in".
 */
export async function getAppUser(): Promise<AppUser | null> {
  try {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return null;

    const { data } = await supabase
      .from("users")
      .select("*")
      .eq("auth_user_id", user.id)
      .maybeSingle();

    return (data as AppUser | null) ?? null;
  } catch {
    return null;
  }
}

/**
 * Called once after returning from Google. Links the verified Google email
 * to its staff row, or files a pending registration. The matching happens
 * in Postgres against the signed token, so it can't be spoofed from here.
 */
export async function staffLogin(department?: Department | null): Promise<
  { user: AppUser; error: null } | { user: null; error: string }
> {
  try {
    const { data, error } = await supabase.rpc("staff_login", {
      p_department: department ?? null,
    });

    if (error) return { user: null, error: error.message };
    if (!data) return { user: null, error: "no_user_returned" };
    return { user: data as AppUser, error: null };
  } catch (e) {
    return { user: null, error: e instanceof Error ? e.message : "unknown" };
  }
}

export async function signOut() {
  try {
    await supabase.auth.signOut();
  } catch {
    /* already signed out, or the service is unreachable — either way, done */
  }
}

/**
 * `department` is only consulted when this email has never signed in before —
 * it decides which Gantt the pending registration is filed against.
 */
export async function signInWithGoogle(opts: { department?: Department; next?: string } = {}) {
  const params = new URLSearchParams();
  if (opts.department) params.set("dept", opts.department);
  if (opts.next?.startsWith("/")) params.set("next", opts.next);
  const query = params.toString();

  try {
    return await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback${query ? `?${query}` : ""}`,
      },
    });
  } catch (e) {
    return { data: null, error: e instanceof Error ? e : new Error("oauth_unavailable") };
  }
}

// =====================================================================
// Admin — user management. Every one of these is enforced again by RLS;
// a non-admin calling them gets an empty result or a policy error.
// =====================================================================

export async function getAllUsers(): Promise<AppUser[]> {
  const { data, error } = await supabase
    .from("users")
    .select("*")
    .order("department")
    .order("full_name");
  if (error) return [];
  return (data || []) as AppUser[];
}

export async function updateUser(id: string, patch: Partial<AppUser>) {
  return supabase.from("users").update(patch).eq("id", id).select().single();
}

export async function deleteUser(id: string) {
  return supabase.from("users").delete().eq("id", id);
}

export async function createUser(p: {
  email: string;
  full_name: string;
  role: "admin" | "staff";
  department: Department | null;
  active?: boolean;
}) {
  return supabase
    .from("users")
    .insert({
      email: p.email.toLowerCase(),
      full_name: p.full_name,
      role: p.role,
      department: p.department,
      active: p.active ?? false,
    })
    .select()
    .single();
}
