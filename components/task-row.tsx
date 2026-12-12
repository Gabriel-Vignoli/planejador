"use client";

import { CalendarCheck, Pencil, Sunrise, Trash2 } from "lucide-react";
import { PRIORITIES, TASK_AREAS } from "@/components/editor/config";
import { useEditor } from "@/components/editor/editor";
import { Dot } from "@/components/ui/card";
import { CheckRow } from "@/components/ui/check";
import { RowMenu } from "@/components/ui/menu";
import { useActions } from "@/lib/client/data";
import { useToday } from "@/lib/client/today";
import { addDays, relativeDay } from "@/lib/dates";
import { isDoneBy } from "@/lib/domain/day";
import type { Task } from "@/lib/types";

export const byPriority = (a: Task, b: Task) =>
  Number(!!a.doneOn) - Number(!!b.doneOn) ||
  b.priority - a.priority ||
  (a.time ?? "99").localeCompare(b.time ?? "99") ||
  a.sort - b.sort;

/** Marcar num dia passado conclui naquele dia; em dia futuro, conclui hoje. */
export function useToggleTask() {
  const { edit } = useActions("tasks");
  const today = useToday();
  return (task: Task, day: string) =>
    void edit(task.id, {
      doneOn: isDoneBy(task, day) ? null : day < today ? day : today,
    });
}

export function TaskRow({
  task,
  day,
  showDay,
}: {
  task: Task;
  day: string;
  showDay?: boolean;
}) {
  const openEditor = useEditor();
  const toggle = useToggleTask();
  const { edit, removeWithUndo } = useActions("tasks");
  const today = useToday();
  const priority = PRIORITIES.find((option) => option.value === task.priority);
  const details = [
    showDay && task.day && relativeDay(task.day, today),
    task.time,
    TASK_AREAS.find((area) => area.value === task.area)?.label,
    priority?.value ? `Prioridade ${priority.label.toLowerCase()}` : null,
  ].filter(Boolean);
  return (
    <CheckRow
      checked={isDoneBy(task, day)}
      onChange={() => toggle(task, day)}
      title={task.title}
      lead={
        task.priority > 0 && (
          <span className="flex h-6 items-center">
            <Dot color={priority!.color!} />
          </span>
        )
      }
      detail={
        <>
          {details.join(" · ")}
          {task.note && (
            <p className="mt-0.5 whitespace-pre-line">{task.note}</p>
          )}
        </>
      }
    >
      <RowMenu
        label={task.title}
        items={[
          {
            label: "Editar",
            icon: Pencil,
            onSelect: () => openEditor({ resource: "tasks", row: task }),
          },
          task.day !== today && {
            label: "Trazer para hoje",
            icon: CalendarCheck,
            onSelect: () => void edit(task.id, { day: today }),
          },
          task.day !== addDays(today, 1) && {
            label: "Deixar para amanhã",
            icon: Sunrise,
            onSelect: () => void edit(task.id, { day: addDays(today, 1) }),
          },
          {
            label: "Apagar",
            icon: Trash2,
            danger: true,
            onSelect: () => removeWithUndo(task, "Tarefa apagada"),
          },
        ]}
      />
    </CheckRow>
  );
}
