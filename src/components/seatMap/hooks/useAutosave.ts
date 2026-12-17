/**
 * Autosave to localStorage: the builder saves the map shortly after every
 * committed change (and right away when the page is hidden or closed), and
 * restores it on the next visit.
 */
import { useEffect, useRef, useState } from 'react';
import { migrateMap } from '../model/pricing';
import type { SeatMap } from '../types';

/** What is stored under the autosave key. */
interface AutosaveEntry {
  savedAt: number;
  map: SeatMap;
}

/** State of the autosave, for display. */
export type AutosaveStatus =
  | { state: 'idle' }
  | { state: 'pending' }
  | { state: 'saved'; at: number }
  | { state: 'error'; message: string };

/** Keys cleared in this page, so a pending save (e.g. on unload right after a reset) doesn't bring the map back. */
const cleared = new Set<string>();

/** The map saved under `key` and when it was saved, or null when there is none (or it can't be read). */
export function readAutosave(key: string): { map: SeatMap; savedAt: number | null } | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AutosaveEntry | SeatMap;
    // entries are { savedAt, map }; a bare map (saved by older versions) is accepted too
    const entry = 'map' in parsed && 'savedAt' in parsed ? parsed : { map: parsed as SeatMap, savedAt: null };
    if (!entry.map || !Array.isArray(entry.map.objects)) return null;
    return { map: migrateMap(entry.map), savedAt: entry.savedAt };
  } catch {
    return null;
  }
}

/** Saves `map` under `key`; returns the time it was saved. Throws when storage is full or unavailable. */
export function writeAutosave(key: string, map: SeatMap): number {
  const savedAt = Date.now();
  localStorage.setItem(key, JSON.stringify({ savedAt, map } satisfies AutosaveEntry));
  return savedAt;
}

/** Removes the map saved under `key`. Pending saves are dropped until the next change. */
export function clearAutosave(key: string) {
  cleared.add(key);
  try {
    localStorage.removeItem(key);
  } catch {
    /* storage unavailable */
  }
}

/**
 * Saves `map` under `key` `delay` ms after each change of `revision` (the
 * history's committed-change counter), and at once when the page is hidden or
 * unloaded. Does nothing without a key.
 */
export function useAutosave(
  key: string | undefined,
  map: SeatMap,
  revision: number,
  opts: { delay?: number; restoredAt?: number | null } = {},
): AutosaveStatus {
  const { delay = 400, restoredAt } = opts;
  const [status, setStatus] = useState<AutosaveStatus>(
    key && restoredAt ? { state: 'saved', at: restoredAt } : { state: 'idle' },
  );
  const latest = useRef(map);
  latest.current = map;
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const firstRevision = useRef(revision);

  const flushRef = useRef(() => {});
  flushRef.current = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (!key || !dirty.current || cleared.has(key)) return;
    dirty.current = false;
    try {
      setStatus({ state: 'saved', at: writeAutosave(key, latest.current) });
    } catch (err) {
      const full = err instanceof DOMException && /quota/i.test(err.name + err.message);
      setStatus({
        state: 'error',
        message: full ? 'Map too large to autosave (embedded images?). Export JSON to keep it.' : 'Autosave unavailable',
      });
    }
  };

  // save shortly after every committed change
  useEffect(() => {
    if (!key || revision === firstRevision.current) return;
    cleared.delete(key);
    dirty.current = true;
    setStatus({ state: 'pending' });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => flushRef.current(), delay);
  }, [key, revision, delay]);

  // save at once when the tab is hidden or closed, and when the builder unmounts
  useEffect(() => {
    if (!key) return;
    const flush = () => flushRef.current();
    const onVisibility = () => document.visibilityState === 'hidden' && flush();
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('beforeunload', flush);
      document.removeEventListener('visibilitychange', onVisibility);
      flush();
    };
  }, [key]);

  return status;
}
