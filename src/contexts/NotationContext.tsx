"use client";

import { createContext, useCallback, useContext, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import {
  type NotationMode,
  loadNotationPreference,
  saveNotationPreference,
} from "@/lib/notation";

interface NotationContextValue {
  notation: NotationMode;
  toggleNotation: () => void;
}

const NotationContext = createContext<NotationContextValue>({
  notation: "abc",
  toggleNotation: () => {},
});

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

const getServerSnapshot = (): NotationMode => "abc";

export function NotationProvider({ children }: { children: ReactNode }) {
  const notation = useSyncExternalStore(subscribe, loadNotationPreference, getServerSnapshot);

  const toggleNotation = useCallback(() => {
    saveNotationPreference(notation === "abc" ? "solfege" : "abc");
    listeners.forEach((notify) => notify());
  }, [notation]);

  return (
    <NotationContext.Provider value={{ notation, toggleNotation }}>
      {children}
    </NotationContext.Provider>
  );
}

export function useNotation() {
  return useContext(NotationContext);
}
