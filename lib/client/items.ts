"use client";

import { useMemo } from "react";
import { endOfMonth, startOfMonth, weekOf } from "@/lib/dates";
import { dayProgress, indexChecks, sumProgress, ratio } from "@/lib/domain/day";
import type { Item } from "@/lib/types";
import { useActions, useRows } from "./data";

const NONE: never[] = [];

/** Itens recorrentes e as marcações do período, com as ações de marcar. */
export function useItems(from: string, to: string) {
  const items = useRows("items");
  const checksQuery = useRows("checks", { from, to });
  const { add, remove } = useActions("checks");
  const checks = useMemo(
    () => indexChecks(checksQuery.data ?? NONE),
    [checksQuery.data],
  );
  const find = (item: Item, day: string) => checks.get(`${item.id} ${day}`);
  const set = (item: Item, day: string, status: "done" | "skip") => {
    const current = find(item, day);
    if (current?.status === status) void remove(current.id);
    else void add({ itemId: item.id, day, status });
  };
  return {
    loading: !items.data || !checksQuery.data,
    stale: checksQuery.isPlaceholderData,
    error: items.error ?? checksQuery.error,
    items: items.data ?? NONE,
    checks,
    toggle: (item: Item, day: string) => set(item, day, "done"),
    toggleSkip: (item: Item, day: string) => set(item, day, "skip"),
  };
}

/** Tudo que entra na conta da semana de `day`. */
export function useWeek(day: string) {
  const week = weekOf(day);
  const [from, to] = [week[0], week[6]];
  const recurring = useItems(from, to);
  const tasks = useRows("tasks", { from, to });
  const workouts = useRows("workouts", { from, to });
  const source = {
    items: recurring.items,
    checks: recurring.checks,
    tasks: tasks.data ?? NONE,
    workouts: workouts.data ?? NONE,
  };
  return {
    ...recurring,
    ...source,
    week,
    loading: recurring.loading || !tasks.data || !workouts.data,
    stale:
      recurring.stale || tasks.isPlaceholderData || workouts.isPlaceholderData,
    error: recurring.error ?? tasks.error ?? workouts.error,
    progress: (date: string) => dayProgress(source, date),
    dayRatio: (date: string) =>
      ratio(sumProgress(Object.values(dayProgress(source, date)))),
  };
}

/** O registro do dia (água, humor, sono). Gravar cria ou atualiza. */
export function useDayLog(day: string) {
  const { data, isPlaceholderData } = useRows("dayLogs", {
    from: startOfMonth(day),
    to: endOfMonth(day),
  });
  const { add } = useActions("dayLogs");
  return {
    log: data?.find((row) => row.day === day),
    /** Antes disso, "zero copos" quer dizer "ainda não sei". */
    ready: !!data && !isPlaceholderData,
    save: (patch: Omit<Parameters<typeof add>[0] & object, "day">) =>
      void add({ ...patch, day }),
  };
}
