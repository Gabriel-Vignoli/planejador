import { addDays, daysBetween, weekday } from "@/lib/dates";
import type { Check, Item, Rows, Task, Workout } from "@/lib/types";

type Schedule = Pick<Item, "startsOn" | "endsOn" | "weekdays">;

export const isActive = (item: Schedule, day: string) =>
  item.startsOn <= day && (!item.endsOn || item.endsOn >= day);

export const isScheduled = (item: Schedule, day: string) =>
  isActive(item, day) && item.weekdays.includes(weekday(day));

export const byTime = (
  a: { time: string | null },
  b: { time: string | null },
) => (a.time ?? "99").localeCompare(b.time ?? "99");

export type Checks = Map<string, Check>;
const checkKey = (itemId: string, day: string) => `${itemId} ${day}`;
export const indexChecks = (checks: Check[]): Checks =>
  new Map(checks.map((check) => [checkKey(check.itemId, check.day), check]));
export const statusOf = (checks: Checks, itemId: string, day: string) =>
  checks.get(checkKey(itemId, day))?.status;

export type Progress = { done: number; total: number };
export const ratio = ({ done, total }: Progress) => (total ? done / total : 0);
export const sumProgress = (parts: Progress[]): Progress => ({
  done: parts.reduce((sum, part) => sum + part.done, 0),
  total: parts.reduce((sum, part) => sum + part.total, 0),
});

/** Item pulado sai da conta: não soma nem atrapalha o dia. */
export function itemProgress(
  items: Item[],
  checks: Checks,
  day: string,
): Progress {
  const counted = items.filter(
    (item) =>
      isScheduled(item, day) && statusOf(checks, item.id, day) !== "skip",
  );
  return {
    done: counted.filter((item) => statusOf(checks, item.id, day) === "done")
      .length,
    total: counted.length,
  };
}

/** Uma tarefa pertence ao dia planejado e também ao dia em que foi concluída. */
export const tasksOn = (tasks: Task[], day: string) =>
  tasks.filter((task) => task.day === day || task.doneOn === day);
export const isDoneBy = (task: Task, day: string) =>
  task.doneOn !== null && task.doneOn <= day;

export const AREAS = [
  { key: "routine", label: "Rotina", color: "moss", href: "/" },
  { key: "habits", label: "Hábitos", color: "rose", href: "/habitos" },
  { key: "tasks", label: "Tarefas", color: "amber", href: "/tarefas" },
  { key: "care", label: "Cuidados", color: "clay", href: "/cuidados" },
  { key: "training", label: "Treino", color: "slate", href: "/treino" },
  { key: "trackers", label: "Acompanhar", color: "teal", href: "/" },
] as const;
export type AreaKey = (typeof AREAS)[number]["key"];

export type DaySource = {
  items: Item[];
  checks: Checks;
  tasks: Task[];
  workouts: Workout[];
};

/** Hábitos a largar ficam de fora: "não fazer" não é uma tarefa do dia. */
export function dayProgress(
  { items, checks, tasks, workouts }: DaySource,
  day: string,
): Record<AreaKey, Progress> {
  const of = (...kinds: Item["kind"][]) =>
    itemProgress(
      items.filter((item) => kinds.includes(item.kind)),
      checks,
      day,
    );
  const dayTasks = tasksOn(tasks, day);
  const dayWorkouts = workouts.filter((workout) => workout.day === day);
  return {
    routine: of("routine"),
    habits: of("habit"),
    care: of("care"),
    trackers: of("tracker"),
    tasks: {
      done: dayTasks.filter((task) => isDoneBy(task, day)).length,
      total: dayTasks.length,
    },
    training: {
      done: dayWorkouts.filter((workout) => workout.done).length,
      total: dayWorkouts.length,
    },
  };
}

/** Dias planejados seguidos. Pular não quebra, e hoje só conta depois de feito. */
export function streak(item: Item, checks: Checks, today: string) {
  let count = 0;
  for (let day = today; day >= item.startsOn; day = addDays(day, -1)) {
    if (!isScheduled(item, day)) continue;
    const status = statusOf(checks, item.id, day);
    if (status === "done") count++;
    else if (status !== "skip" && day !== today) break;
  }
  return count;
}

/** Dias sem recaída, agora e no melhor período. O dia da recaída conta como zero. */
export function cleanDays(
  item: Pick<Item, "startsOn">,
  slips: Pick<Rows["slips"], "day">[],
  today: string,
) {
  const days = slips
    .map((slip) => slip.day)
    .filter((day) => day <= today)
    .sort();
  const marks = [item.startsOn, ...days, today];
  let best = 0;
  for (let i = 1; i < marks.length; i++)
    best = Math.max(best, daysBetween(marks[i - 1], marks[i]));
  const current = Math.max(
    0,
    daysBetween(days.at(-1) ?? item.startsOn, today),
  );
  return { current, best: Math.max(best, current) };
}
