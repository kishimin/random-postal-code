import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import type { StorageProblem } from "../lib/storage-problem";

/**
 * Where a value lives on the device. It must be the same object on every
 * render, or the value would be read again.
 */
export type ValueStorage<T> = {
  /** The value until the stored one has been read. */
  readonly initial: T;
  readonly read: () => Promise<T>;
  readonly write: (value: T) => Promise<void>;
};

type Update<T> = (value: T) => T;

/**
 * `unreadable` is not `ready`: the stored value may be intact, only
 * unreachable right now.
 */
type State<T> =
  | {
      readonly phase: "reading";
      readonly value: T;
      /** Changes made so far, to repeat on the stored value. */
      readonly pending: ReadonlyArray<Update<T>>;
    }
  | { readonly phase: "ready" | "unreadable"; readonly value: T };

type Event<T> =
  | { readonly type: "updated"; readonly update: Update<T> }
  | { readonly type: "read"; readonly stored: T }
  | { readonly type: "readFailed" };

const reduce = <T>(state: State<T>, event: Event<T>): State<T> => {
  switch (event.type) {
    case "updated": {
      const value = event.update(state.value);
      return state.phase === "reading"
        ? { ...state, value, pending: [...state.pending, event.update] }
        : { ...state, value };
    }
    case "read":
      return {
        phase: "ready",
        value:
          state.phase === "reading"
            ? state.pending.reduce(
                (value, update) => update(value),
                event.stored,
              )
            : event.stored,
      };
    case "readFailed":
      return { phase: "unreadable", value: state.value };
  }
};

/**
 * A value kept on the device: read once, changed in memory at once, and
 * stored after every change.
 *
 * Nothing is written until the stored value has been read. Otherwise a change
 * made while the read is pending would replace everything that is stored. For
 * the same reason nothing is written after a read that failed: what is stored
 * is unknown, so writing would replace it with this session's changes only.
 */
export const useStoredValue = <T>(
  storage: ValueStorage<T>,
): {
  value: T;
  loaded: boolean;
  problem: StorageProblem | undefined;
  /** Rises with every failed write, so a repeated failure is a change too. */
  failureCount: number;
  update: (update: Update<T>) => void;
} => {
  const [state, dispatch] = useReducer<State<T>, [Event<T>]>(reduce, {
    phase: "reading",
    value: storage.initial,
    pending: [],
  });
  const [writing, setWriting] = useState({ failed: false, failureCount: 0 });
  // Writes go one after another: two at once may finish in either order, and
  // the older value would then be the one that stays.
  const writes = useRef(Promise.resolve());
  const { phase, value } = state;

  // The device's storage is an external system the value is kept in step
  // with: read once on mount, then written after each change.
  useEffect(() => {
    const unmounted = new AbortController();
    void storage.read().then(
      (stored) => {
        if (!unmounted.signal.aborted) dispatch({ type: "read", stored });
      },
      () => {
        if (!unmounted.signal.aborted) dispatch({ type: "readFailed" });
      },
    );
    return () => {
      unmounted.abort();
    };
  }, [storage]);

  useEffect(() => {
    if (phase !== "ready") return;
    writes.current = writes.current
      .then(() => storage.write(value))
      .then(
        () => {
          setWriting((previous) => ({ ...previous, failed: false }));
        },
        () => {
          setWriting(({ failureCount }) => ({
            failed: true,
            failureCount: failureCount + 1,
          }));
        },
      );
  }, [phase, storage, value]);

  const update = useCallback((change: Update<T>) => {
    dispatch({ type: "updated", update: change });
  }, []);

  return {
    value,
    loaded: phase !== "reading",
    problem:
      phase === "unreadable"
        ? "unreadable"
        : writing.failed
          ? "unsaved"
          : undefined,
    failureCount: writing.failureCount,
    update,
  };
};
