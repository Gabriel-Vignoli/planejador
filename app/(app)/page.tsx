"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { DateNav, WeekStrip } from "@/components/date-nav";
import { useEditor } from "@/components/editor/editor";
import { ItemRow } from "@/components/item-row";
import { Stale } from "@/components/page";
import { OverdueList, overdue } from "@/components/overdue";
import { TaskRow, byPriority } from "@/components/task-row";
import { Hero } from "@/components/today/hero";
import {
  Care,
  Habits,
  MealsOfDay,
  Quitting,
  Reminders,
  Upcoming,
} from "@/components/today/side";
import { Trackers } from "@/components/today/trackers";
import { WorkoutRow } from "@/components/workout-row";
import { Button, IconButton } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  Empty,
  Skeleton,
  Suggestions,
} from "@/components/ui/card";
import { LoadError } from "@/components/ui/load-error";
import { Bar } from "@/components/ui/progress";
import { useActions } from "@/lib/client/data";
import { useWeek } from "@/lib/client/items";
import { useLastArea } from "@/lib/client/last-area";
import { useSelectedDay } from "@/lib/client/today";
import { colorVar } from "@/lib/colors";
import { addDays, weekTitle } from "@/lib/dates";
import { byTime, isScheduled, ratio, tasksOn } from "@/lib/domain/day";
import { percent } from "@/lib/format";

export default function TodayPage() {
  const { today, day, setDay } = useSelectedDay();
  // O dia só existe no navegador; antes disso não há o que buscar.
  return day ? (
    <Today key="hoje" day={day} today={today} setDay={setDay} />
  ) : (
    <TodaySkeleton />
  );
}

function TodaySkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy>
      <Skeleton className="h-64" />
      <Skeleton className="h-24" />
      <Skeleton className="h-96" />
    </div>
  );
}

function Today({
  day,
  today,
  setDay,
}: {
  day: string;
  today: string;
  setDay: (day: string) => void;
}) {
  const week = useWeek(day);
  // Com o dia já na tela, uma falha ao atualizar não derruba o que se vê.
  if (week.loading)
    return week.error ? <LoadError error={week.error} /> : <TodaySkeleton />;
  const progress = week.progress(day);

  return (
    <div className="flex flex-col gap-4">
      <Hero day={day} progress={progress} />
      <div className="mt-1 flex flex-col gap-3">
        <DateNav
          as="h2"
          title={weekTitle(day)}
          unit="semana"
          isToday={day === today}
          onToday={() => setDay(today)}
          onStep={(step) => setDay(addDays(day, 7 * step))}
        />
        <WeekStrip
          day={day}
          today={today}
          onSelect={setDay}
          progress={week.dayRatio}
        />
      </div>
      <Stale when={week.stale}>
        <div className="grid items-start gap-4 lg:grid-cols-[1.25fr_1fr_1fr]">
          {/* No celular as colunas empilham: o que pede ação vem primeiro. */}
          <div className="flex min-w-0 flex-col gap-4">
            <Reminders day={day} today={today} />
            <Routine day={day} week={week} />
            <TasksOfDay
              day={day}
              today={today}
              week={week}
              value={ratio(progress.tasks)}
            />
          </div>
          <div className="flex min-w-0 flex-col gap-4">
            <Habits day={day} week={week} />
            <Upcoming day={day} today={today} />
            <Care day={day} week={week} />
            <Quitting day={day} today={today} week={week} />
          </div>
          <div className="flex min-w-0 flex-col gap-4">
            <Trackers day={day} week={week} />
            <MealsOfDay day={day} />
            <TrainingOfDay
              day={day}
              week={week}
              value={ratio(progress.training)}
            />
          </div>
        </div>
      </Stale>
    </div>
  );
}

type SectionProps = { day: string; week: ReturnType<typeof useWeek> };

function Routine({ day, week }: SectionProps) {
  const openEditor = useEditor();
  const { add } = useActions("items");
  const all = week.items.filter((item) => item.kind === "routine");
  const steps = all.filter((item) => isScheduled(item, day)).sort(byTime);
  const { done, total } = week.progress(day).routine;
  const ideas = (
    <Suggestions
      used={all}
      options={[
        "Acordar e arrumar a cama",
        "Café da manhã",
        "Estudar",
        "Arrumar as coisas de amanhã",
        "Dormir",
      ]}
      onPick={(title) => add({ kind: "routine", title, startsOn: day })}
    />
  );
  return (
    <Card>
      <CardHeader
        title="Rotina do dia"
        meta={total ? `${done}/${total}` : null}
      >
        <IconButton
          label="Novo passo da rotina"
          icon={Plus}
          size="sm"
          variant="primary"
          onClick={() =>
            openEditor({
              resource: "items",
              initial: {
                kind: "routine",
                startsOn: day,
                weekdays: [1, 2, 3, 4, 5, 6, 7],
              },
            })
          }
        />
      </CardHeader>
      {steps.length ? (
        <>
          <ul>
            {steps.map((item) => (
              <ItemRow
                key={item.id}
                item={item}
                day={day}
                source={week}
                lead={
                  <span className="tabular w-11 shrink-0 pt-0.5 text-[13px] leading-5.5 text-ink-3">
                    {item.time}
                  </span>
                }
              />
            ))}
          </ul>
          <div className="mt-2 empty:hidden">{ideas}</div>
        </>
      ) : all.length ? (
        <Empty>Nenhum passo marcado para este dia da semana.</Empty>
      ) : (
        <Empty action={ideas}>
          Monte a rotina uma vez e ela volta nos dias da semana que você
          escolher. Toque numa ideia para começar, ou use o botão de mais.
        </Empty>
      )}
    </Card>
  );
}

function TasksOfDay({
  day,
  today,
  week,
  value,
}: SectionProps & { today: string; value: number }) {
  const openEditor = useEditor();
  const [area] = useLastArea();
  const late = day === today ? overdue(week.tasks, today) : [];
  const tasks = tasksOn(week.tasks, day).sort(byPriority);
  return (
    <Card>
      <CardHeader title="Tarefas" meta={tasks.length ? percent(value) : null}>
        <IconButton
          label="Nova tarefa"
          icon={Plus}
          size="sm"
          variant="primary"
          onClick={() =>
            openEditor({
              resource: "tasks",
              initial: { day, area, priority: 0 },
            })
          }
        />
      </CardHeader>
      {tasks.length ? (
        <>
          <Bar value={value} color={colorVar("amber")} label="Tarefas feitas" />
          <ul className="mt-2">
            {tasks.map((task) => (
              <TaskRow key={task.id} task={task} day={day} />
            ))}
          </ul>
        </>
      ) : (
        <Empty
          action={
            <Link
              href="/tarefas"
              className="inline-flex h-8 items-center rounded-full bg-paper px-3 text-[13px] font-medium text-ink shadow-lift hover:bg-well"
            >
              Ver todas as tarefas
            </Link>
          }
        >
          Nenhuma tarefa para este dia.
        </Empty>
      )}
      {late.length > 0 && (
        <div className="mt-4 border-t border-line pt-4">
          <OverdueList rows={late} today={today} />
        </div>
      )}
    </Card>
  );
}

function TrainingOfDay({ day, week, value }: SectionProps & { value: number }) {
  const openEditor = useEditor();
  const workouts = week.workouts.filter((row) => row.day === day).sort(byTime);
  const create = () => openEditor({ resource: "workouts", initial: { day } });
  return (
    <Card>
      <CardHeader title="Treino" meta={workouts.length ? percent(value) : null}>
        <IconButton
          label="Novo treino"
          icon={Plus}
          size="sm"
          variant="primary"
          onClick={create}
        />
      </CardHeader>
      {workouts.length ? (
        <>
          <Bar value={value} color={colorVar("slate")} label="Treinos feitos" />
          <ul className="mt-2">
            {workouts.map((workout) => (
              <WorkoutRow key={workout.id} workout={workout} />
            ))}
          </ul>
        </>
      ) : (
        <Empty
          action={
            <Button size="sm" onClick={create}>
              Planejar treino
            </Button>
          }
        >
          Dia de descanso.
        </Empty>
      )}
    </Card>
  );
}
