/**
 * Undo / redo history with transactions.
 *
 * `set` records a new history entry, unless `{ transient: true }` is passed.
 * Drags call `begin()` once, then many transient `set`s, then `commit()`, so
 * a whole drag becomes a single undo step.
 */
import { useCallback, useRef, useState } from 'react';

interface HistoryState<T> {
  past: T[];
  present: T;
  future: T[];
  revision: number;
}

/**
 * Keeps `present` plus past and future states (at most `limit` undo steps).
 * `revision` changes on every committed change, undo and redo, so effects can
 * react to real edits but not to transient drag updates.
 *
 * `accept`, if given, can veto a `set`: when it returns false the change is
 * dropped and `present` stays as it was (undo and redo are never vetoed).
 */
export function useHistory<T>(initial: T, limit = 200, accept?: (prev: T, next: T) => boolean) {
  const [state, setState] = useState<HistoryState<T>>({ past: [], present: initial, future: [], revision: 0 });
  const stateRef = useRef(state);
  stateRef.current = state;
  const txn = useRef<T | null>(null);
  const acceptRef = useRef(accept);
  acceptRef.current = accept;

  const set = useCallback(
    (updater: T | ((prev: T) => T), opts?: { transient?: boolean }) => {
      setState((s) => {
        const next = typeof updater === 'function' ? (updater as (p: T) => T)(s.present) : updater;
        if (next === s.present) return s;
        if (acceptRef.current && !acceptRef.current(s.present, next)) return s;
        if (opts?.transient) return { ...s, present: next };
        return { past: [...s.past, s.present].slice(-limit), present: next, future: [], revision: s.revision + 1 };
      });
    },
    [limit],
  );

  /** Start a transaction: following transient updates collapse into one entry on commit(). */
  const begin = useCallback(() => {
    txn.current = stateRef.current.present;
  }, []);

  const commit = useCallback(() => {
    const before = txn.current;
    txn.current = null;
    if (before === null) return;
    setState((s) =>
      before === s.present
        ? s
        : { past: [...s.past, before].slice(-limit), present: s.present, future: [], revision: s.revision + 1 },
    );
  }, [limit]);

  const undo = useCallback(() => {
    setState((s) =>
      s.past.length
        ? {
            past: s.past.slice(0, -1),
            present: s.past[s.past.length - 1],
            future: [s.present, ...s.future],
            revision: s.revision + 1,
          }
        : s,
    );
  }, []);

  const redo = useCallback(() => {
    setState((s) =>
      s.future.length
        ? { past: [...s.past, s.present], present: s.future[0], future: s.future.slice(1), revision: s.revision + 1 }
        : s,
    );
  }, []);

  return {
    present: state.present,
    revision: state.revision,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    set,
    begin,
    commit,
    undo,
    redo,
  };
}
