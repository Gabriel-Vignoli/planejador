"use client";

import clsx from "clsx";
import { useSyncExternalStore } from "react";

type Toast = {
  id: number;
  title: string;
  tone?: "error";
  action?: { label: string; run: () => void };
};

let current: Toast | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let nextId = 1;
const listeners = new Set<() => void>();

function show(next: Toast | null) {
  current = next;
  clearTimeout(timer);
  if (next) timer = setTimeout(() => show(null), next.action ? 7000 : 4500);
  listeners.forEach((notify) => notify());
}

export const toast = (input: Omit<Toast, "id">) =>
  show({ ...input, id: nextId++ });

export function Toaster() {
  const active = useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    () => current,
    () => null,
  );
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-60 flex justify-center px-4 lg:bottom-6"
    >
      {active && (
        <div
          key={active.id}
          className={clsx(
            "pointer-events-auto flex min-h-11 animate-[rise_.25s_var(--ease-settle)] items-center gap-2 rounded-full py-1.5 pr-1.5 pl-4 text-sm shadow-float",
            active.tone === "error"
              ? "bg-alert text-sheet"
              : "bg-ink text-on-ink",
          )}
        >
          <span className="pr-2.5">{active.title}</span>
          {active.action && (
            <button
              type="button"
              onClick={() => {
                active.action!.run();
                show(null);
              }}
              className="h-8 rounded-full bg-on-ink/15 px-3 font-medium hover:bg-on-ink/25"
            >
              {active.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
