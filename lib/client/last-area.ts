"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { Task } from "@/lib/types";

const KEY = "planejador-area";
const listeners = new Set<() => void>();
const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
};

function read(): Task["area"] {
  const value = localStorage.getItem(KEY);
  return value === "study" || value === "personal" ? value : "work";
}

/** Última área escolhida numa tarefa, para a próxima já nascer no lugar certo. */
export function useLastArea() {
  const area = useSyncExternalStore(subscribe, read, () => "work" as const);
  const setArea = useCallback((next: string) => {
    localStorage.setItem(KEY, next);
    listeners.forEach((notify) => notify());
  }, []);
  return [area, setArea] as const;
}
