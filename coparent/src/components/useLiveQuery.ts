"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { subscribeEntries } from "@/lib/coparent";

/**
 * Loads data for one co-parenting screen and keeps it fresh: re-runs when
 * `key` changes (a selected day, usually) and whenever either parent writes
 * to the shared log. `reload` re-runs it after a local mutation without
 * waiting for the realtime round trip.
 */
export function useLiveQuery<T>(
  familyId: string,
  key: string,
  query: () => Promise<T>,
  initial: T
): { data: T; reload: () => void } {
  const [data, setData] = useState<T>(initial);
  const queryRef = useRef(query);
  const runRef = useRef<() => void>(() => {});

  useEffect(() => { queryRef.current = query; });

  useEffect(() => {
    let cancelled = false;
    const run = () => {
      queryRef.current().then(next => { if (!cancelled) setData(next); });
    };
    runRef.current = run;
    run();
    const unsubscribe = subscribeEntries(familyId, run);
    return () => { cancelled = true; unsubscribe(); };
  }, [familyId, key]);

  const reload = useCallback(() => runRef.current(), []);
  return { data, reload };
}
