"use client";

import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import { getAppUser, type AppUser } from "./auth";

/**
 * The signed-in staff member for client components.
 *
 * `loading` matters: rendering a "signed out" state before the session has
 * resolved makes the whole app flash a login prompt on every refresh.
 */
export function useAppUser() {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    getAppUser().then((u) => {
      if (cancelled) return;
      setUser(u);
      setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        if (!cancelled) setUser(null);
        return;
      }
      if (event === "SIGNED_IN" || event === "USER_UPDATED") {
        getAppUser().then((u) => { if (!cancelled) setUser(u); });
      }
    });

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  return { user, loading };
}
