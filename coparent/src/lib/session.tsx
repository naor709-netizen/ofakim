'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useRouter } from 'next/navigation';
import { supabase, isConfigured } from './supabase-browser';
import type { Child, Family, Profile } from './types';

interface SessionValue {
  loading: boolean;
  profile: Profile | null;
  family: Family | null;
  parents: Profile[];
  /** The other parent, when the family has both. */
  coParent: Profile | null;
  children: Child[];
  activeChild: Child | null;
  setActiveChildId: (id: string) => void;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

const ACTIVE_CHILD_KEY = 'coparent-active-child';

export function SessionProvider({ children: node }: { children: ReactNode }) {
  const router = useRouter();
  const [loading, setLoading] = useState(isConfigured);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [family, setFamily] = useState<Family | null>(null);
  const [parents, setParents] = useState<Profile[]>([]);
  const [kids, setKids] = useState<Child[]>([]);
  const [activeChildId, setActiveChildIdState] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!isConfigured) return;

    const sb = supabase();
    const { data: auth } = await sb.auth.getUser();

    if (!auth.user) {
      setProfile(null);
      setFamily(null);
      setParents([]);
      setKids([]);
      setLoading(false);
      return;
    }

    let { data: me } = await sb
      .from('profiles')
      .select('*')
      .eq('id', auth.user.id)
      .maybeSingle();

    // A user who confirmed their email by link never ran the sign-up insert.
    if (!me) {
      const { data: created } = await sb
        .from('profiles')
        .insert({
          id: auth.user.id,
          full_name: (auth.user.user_metadata?.full_name as string) || auth.user.email || 'הורה',
          email: auth.user.email ?? '',
        })
        .select()
        .maybeSingle();
      me = created;
    }

    setProfile((me as Profile) ?? null);

    if (!me?.family_id) {
      setFamily(null);
      setParents(me ? [me as Profile] : []);
      setKids([]);
      setLoading(false);
      return;
    }

    const [famRes, parentsRes, kidsRes] = await Promise.all([
      sb.from('families').select('*').eq('id', me.family_id).maybeSingle(),
      sb.from('profiles').select('*').eq('family_id', me.family_id).order('created_at'),
      sb.from('children').select('*').eq('family_id', me.family_id).order('created_at'),
    ]);

    setFamily((famRes.data as Family) ?? null);
    setParents((parentsRes.data as Profile[]) ?? []);

    const childList = (kidsRes.data as Child[]) ?? [];
    setKids(childList);

    setActiveChildIdState((current) => {
      const stored =
        current ?? (typeof window !== 'undefined' ? localStorage.getItem(ACTIVE_CHILD_KEY) : null);
      const valid = childList.some((c) => c.id === stored) ? stored : null;
      return valid ?? childList[0]?.id ?? null;
    });

    setLoading(false);
  }, []);

  useEffect(() => {
    void load();

    if (!isConfigured) return;

    const { data: sub } = supabase().auth.onAuthStateChange((event: string) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        void load();
      }
    });

    return () => sub.subscription.unsubscribe();
  }, [load]);

  const setActiveChildId = useCallback((id: string) => {
    setActiveChildIdState(id);
    localStorage.setItem(ACTIVE_CHILD_KEY, id);
  }, []);

  const signOut = useCallback(async () => {
    if (isConfigured) await supabase().auth.signOut();
    setProfile(null);
    setFamily(null);
    router.push('/login');
  }, [router]);

  const value = useMemo<SessionValue>(() => {
    const activeChild = kids.find((c) => c.id === activeChildId) ?? kids[0] ?? null;
    const coParent = parents.find((p) => p.id !== profile?.id) ?? null;
    return {
      loading,
      profile,
      family,
      parents,
      coParent,
      children: kids,
      activeChild,
      setActiveChildId,
      refresh: load,
      signOut,
    };
  }, [loading, profile, family, parents, kids, activeChildId, setActiveChildId, load, signOut]);

  return <SessionContext.Provider value={value}>{node}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside SessionProvider');
  return ctx;
}

/** Parent display colour, so each parent reads consistently across the app. */
export function parentColor(parent: Pick<Profile, 'accent'> | null | undefined): string {
  return parent?.accent === 'b' ? 'var(--pb)' : 'var(--pa)';
}

export function parentTint(parent: Pick<Profile, 'accent'> | null | undefined): string {
  return parent?.accent === 'b' ? 'var(--pb-l)' : 'var(--pa-l)';
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('');
}
