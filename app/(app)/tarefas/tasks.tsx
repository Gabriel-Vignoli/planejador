"use client";

import clsx from "clsx";
import { useState, type FormEvent } from "react";
import { DateNav } from "@/components/date-nav";
import { PRIORITIES, TASK_AREAS } from "@/components/editor/config";
import { Loaded, WithDay } from "@/components/page";
import { TaskRow, byPriority } from "@/components/task-row";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, Empty } from "@/components/ui/card";
import { Chips, Input } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { useActions, useRows } from "@/lib/client/data";
import {
  addDays,
  dayMonth,
  dayMonthShort,
  relativeDay,
  weekdayName,
  weekOf,
  weekTitle,
} from "@/lib/dates";
import { isDoneBy, tasksOn } from "@/lib/domain/day";
import type { Task } from "@/lib/types";

type View = "day" | "week";
type DayProps = { day: string; today: string; setDay: (day: string) => void };

export function TasksPage() {
  return <WithDay>{(props) => <Tasks {...props} />}</WithDay>;
}

function Tasks({ day, today, setDay }: DayProps) {
  const [view, setView] = useState<View>("day");
  const week = weekOf(day);
  // Um período só cobre a semana aberta e os 7 dias seguintes a hoje.
  const from = week[0] < today ? week[0] : today;
  const next = addDays(today, 7);
  const query = useRows("tasks", { from, to: week[6] > next ? week[6] : next });

  return (
    <div className="flex flex-col gap-4">
      <DateNav
        title={
          view === "day"
            ? `${weekdayName(day)}, ${dayMonth(day)}`
            : weekTitle(day)
        }
        unit={view === "day" ? "dia" : "semana"}
        isToday={day === today}
        onToday={() => setDay(today)}
        onStep={(step) => setDay(addDays(day, view === "day" ? step : step * 7))}
      >
        <Segmented
          label="Período"
          value={view}
          onChange={setView}
          options={[
            { value: "day", label: "Dia" },
            { value: "week", label: "Semana" },
          ]}
        />
      </DateNav>
      <Loaded queries={[query]}>
        {() => {
          const tasks = query.data!;
          return view === "day" ? (
            <div className="grid items-start gap-4 lg:grid-cols-[1.6fr_1fr]">
              <Agenda day={day} today={today} tasks={tasks} />
              <div className="flex min-w-0 flex-col gap-4">
                <Overdue today={today} tasks={tasks} />
                <ComingUp today={today} tasks={tasks} />
                <Undated today={today} tasks={tasks} />
              </div>
            </div>
          ) : (
            <Week
              days={week}
              today={today}
              tasks={tasks}
              onOpen={(date) => {
                setDay(date);
                setView("day");
              }}
            />
          );
        }}
      </Loaded>
    </div>
  );
}

function Agenda({
  day,
  today,
  tasks,
}: {
  day: string;
  today: string;
  tasks: Task[];
}) {
  const rows = tasksOn(tasks, day).sort(byPriority);
  const done = rows.filter((task) => isDoneBy(task, day)).length;
  return (
    <Card>
      <CardHeader
        title={day === today ? "Para hoje" : "Para este dia"}
        meta={rows.length ? `${done}/${rows.length}` : null}
      />
      <QuickAdd day={day} />
      {rows.length ? (
        <ul className="mt-3">
          {rows.map((task) => (
            <TaskRow key={task.id} task={task} day={day} />
          ))}
        </ul>
      ) : (
        <div className="mt-4">
          <Empty>Nada planejado. Escreva a primeira tarefa acima.</Empty>
        </div>
      )}
    </Card>
  );
}

function QuickAdd({ day }: { day: string }) {
  const { add } = useActions("tasks");
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("");
  const [priority, setPriority] = useState(0);
  const [area, setArea] = useState("work");

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    add({
      title: title.trim(),
      time: time || null,
      priority,
      area: area as Task["area"],
      day,
    });
    // Área e prioridade ficam: quem anota várias costuma repetir.
    setTitle("");
    setTime("");
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div className="flex gap-2">
        <Input
          aria-label="Nova tarefa"
          placeholder="O que precisa ser feito"
          value={title}
          maxLength={200}
          onChange={(event) => setTitle(event.target.value)}
        />
        <Input
          type="time"
          aria-label="Horário"
          value={time}
          className="w-28! shrink-0"
          onChange={(event) => setTime(event.target.value)}
        />
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <Chips options={TASK_AREAS} value={area} onChange={setArea} />
        <Chips options={PRIORITIES} value={priority} onChange={setPriority} />
      </div>
      <Button
        type="submit"
        variant="primary"
        className="h-11 w-full"
        disabled={!title.trim()}
      >
        Adicionar tarefa
      </Button>
    </form>
  );
}

function Overdue({ today, tasks }: { today: string; tasks: Task[] }) {
  const { edit } = useActions("tasks");
  const rows = tasks
    .filter((task) => !task.doneOn && task.day && task.day < today)
    .sort((a, b) => a.day!.localeCompare(b.day!));
  if (!rows.length) return null;
  return (
    <Card>
      <CardHeader title="Ficou para trás" meta={rows.length}>
        <Button
          size="sm"
          onClick={() =>
            rows.forEach((task) => void edit(task.id, { day: today }))
          }
        >
          Trazer para hoje
        </Button>
      </CardHeader>
      <ul>
        {rows.map((task) => (
          <TaskRow key={task.id} task={task} day={today} showDay />
        ))}
      </ul>
    </Card>
  );
}

function ComingUp({ today, tasks }: { today: string; tasks: Task[] }) {
  const last = addDays(today, 7);
  const rows = tasks
    .filter(
      (task) =>
        !task.doneOn && task.day && task.day > today && task.day <= last,
    )
    .sort((a, b) => a.day!.localeCompare(b.day!) || byPriority(a, b));
  return (
    <Card>
      <CardHeader
        title="Próximos 7 dias"
        meta={rows.length ? rows.length : null}
      />
      {rows.length ? (
        <ul>
          {rows.map((task) => (
            <TaskRow key={task.id} task={task} day={today} showDay />
          ))}
        </ul>
      ) : (
        <Empty>Nada marcado até {relativeDay(last, today)}.</Empty>
      )}
    </Card>
  );
}

function Undated({ today, tasks }: { today: string; tasks: Task[] }) {
  const { add } = useActions("tasks");
  const [title, setTitle] = useState("");
  const rows = tasks.filter((task) => !task.doneOn && !task.day).sort(byPriority);
  return (
    <Card>
      <CardHeader title="Sem data" meta={rows.length ? rows.length : null} />
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!title.trim()) return;
          add({ title: title.trim(), area: "personal" });
          setTitle("");
        }}
      >
        <Input
          aria-label="Nova tarefa sem data"
          placeholder="Fazer um dia desses"
          value={title}
          maxLength={200}
          onChange={(event) => setTitle(event.target.value)}
        />
        <Button type="submit" className="h-11" disabled={!title.trim()}>
          Guardar
        </Button>
      </form>
      {rows.length > 0 && (
        <ul className="mt-2">
          {rows.map((task) => (
            <TaskRow key={task.id} task={task} day={today} />
          ))}
        </ul>
      )}
    </Card>
  );
}

function Week({
  days,
  today,
  tasks,
  onOpen,
}: {
  days: string[];
  today: string;
  tasks: Task[];
  onOpen: (day: string) => void;
}) {
  return (
    <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
      {days.map((date) => {
        const rows = tasksOn(tasks, date).sort(byPriority);
        return (
          <Card
            key={date}
            className={clsx(date === today && "outline-2 outline-ink")}
          >
            <CardHeader
              title={
                <>
                  {weekdayName(date)}{" "}
                  <span className="text-[13px] font-normal text-ink-3">
                    {dayMonthShort(date)}
                  </span>
                </>
              }
            >
              <Button size="sm" onClick={() => onOpen(date)}>
                Abrir
              </Button>
            </CardHeader>
            {rows.length ? (
              <ul>
                {rows.map((task) => (
                  <TaskRow key={task.id} task={task} day={date} />
                ))}
              </ul>
            ) : (
              <Empty>Livre</Empty>
            )}
          </Card>
        );
      })}
    </div>
  );
}
