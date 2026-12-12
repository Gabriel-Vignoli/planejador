"use client";

import { TaskRow } from "@/components/task-row";
import { Button } from "@/components/ui/button";
import { useActions } from "@/lib/client/data";
import type { Task } from "@/lib/types";

export const overdue = (tasks: Task[], today: string) =>
  tasks
    .filter((task) => !task.doneOn && task.day && task.day < today)
    .sort((a, b) => a.day!.localeCompare(b.day!));

/** O que ficou para trás, com um botão que traz tudo para hoje. */
export function OverdueList({ rows, today }: { rows: Task[]; today: string }) {
  const { edit } = useActions("tasks");
  return (
    <>
      <header className="mb-1 flex min-h-8 flex-wrap items-center justify-between gap-2">
        <h3 className="font-medium">
          Ficou para trás{" "}
          <span className="tabular text-[13px] font-normal text-ink-3">
            {rows.length}
          </span>
        </h3>
        <Button
          size="sm"
          onClick={() =>
            rows.forEach((task) => void edit(task.id, { day: today }))
          }
        >
          Trazer para hoje
        </Button>
      </header>
      <ul>
        {rows.map((task) => (
          <TaskRow key={task.id} task={task} day={today} showDay />
        ))}
      </ul>
    </>
  );
}
