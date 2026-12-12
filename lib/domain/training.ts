import { addDays, startOfWeek } from "@/lib/dates";
import type { Rows, Workout } from "@/lib/types";

/** Semanas seguidas com a meta batida. A semana atual só conta quando bate. */
export function weekStreak(workouts: Workout[], goal: number, today: string) {
  const perWeek = new Map<string, number>();
  for (const workout of workouts) {
    if (!workout.done) continue;
    const week = startOfWeek(workout.day);
    perWeek.set(week, (perWeek.get(week) ?? 0) + 1);
  }
  const current = startOfWeek(today);
  let count = 0;
  for (let week = current; ; week = addDays(week, -7)) {
    if ((perWeek.get(week) ?? 0) >= goal) count++;
    else if (week !== current) return count;
  }
}

/** Última carga feita em cada exercício, antes do treino aberto. */
export function lastLoad(
  name: string,
  before: Workout,
  workouts: Workout[],
  exercises: Rows["exercises"][],
) {
  const key = name.trim().toLowerCase();
  const days = new Map(
    workouts
      .filter(
        (row) => row.done && row.id !== before.id && row.day <= before.day,
      )
      .map((row) => [row.id, row.day]),
  );
  return exercises
    .filter(
      (row) =>
        days.has(row.workoutId) &&
        row.weightGrams !== null &&
        row.name.trim().toLowerCase() === key,
    )
    .sort((a, b) =>
      days.get(b.workoutId)!.localeCompare(days.get(a.workoutId)!),
    )
    .at(0);
}
