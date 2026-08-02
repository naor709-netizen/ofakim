import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { AppUser } from "./auth";

/**
 * Supabase client for server components. A fresh client per render — never
 * shared across requests, or one visitor would inherit another's session.
 */
export async function createServerSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error(
      "Supabase env vars missing: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY"
    );
  }

  const cookieStore = await cookies();

  return createServerClient(url, key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        // Server components can't always write cookies; proxy.ts owns the
        // refresh, so swallowing here is correct rather than throwing.
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          /* refresh handled in proxy.ts */
        }
      },
    },
  });
}

/**
 * The signed-in staff member, or null. Reads the verified auth user first —
 * never trust a client-supplied identity — then the matching staff row.
 */
export async function getServerAppUser(): Promise<AppUser | null> {
  // Never throws: a page guard that 500s on a misconfigured or unreachable
  // backend is strictly worse than one that treats the visitor as signed out.
  try {
    const supabase = await createServerSupabase();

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
