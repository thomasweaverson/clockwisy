import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();

const handleResize = () => {
  for (const listener of listeners) {
    listener();
  }
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);

  if (listeners.size === 1) {
    window.addEventListener("resize", handleResize);
  }

  return () => {
    listeners.delete(listener);

    if (listeners.size === 0) {
      window.removeEventListener("resize", handleResize);
    }
  };
};

const getSnapshot = () => window.innerWidth;

// Single shared resize subscription for every consumer of the hook.
export function useWindowWidth(): number {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
