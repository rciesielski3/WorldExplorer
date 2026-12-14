import { useLayoutEffect, useSyncExternalStore } from "react";

/**
 * "A quiz question is on screen", shared with the app-level nav bar, which only
 * knows the route name. A count rather than a boolean: with two quiz screens in
 * the stack, one ending must not clear the other's flag.
 */
let runningQuizzes = 0;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const changeBy = (delta: number) => {
  runningQuizzes += delta;
  listeners.forEach((listener) => listener());
};

/** Raises the flag while `inProgress`; lowers it on change and on unmount. */
export function useMarkQuizInProgress(inProgress: boolean): void {
  // Before paint, so the bar never flashes over the first question.
  useLayoutEffect(() => {
    if (!inProgress) return undefined;
    changeBy(1);
    return () => changeBy(-1);
  }, [inProgress]);
}

export function useIsQuizInProgress(): boolean {
  return useSyncExternalStore(subscribe, () => runningQuizzes > 0);
}
