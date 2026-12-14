"use client";

import clsx from "clsx";
import { ChevronDown, Copy, Plus, Settings2 } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  CopyDialog,
  SelectButton,
  SelectionBar,
  useCopy,
  type CopyState,
} from "@/components/copy-days";
import { DateNav } from "@/components/date-nav";
import { useEditor } from "@/components/editor/editor";
import { LineChart } from "@/components/line-chart";
import { Loaded, WithDay } from "@/components/page";
import { Button, IconButton } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  Dot,
  Empty,
  Suggestions,
} from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/field";
import { StackedBar } from "@/components/ui/progress";
import { toast } from "@/components/ui/toaster";
import { WorkoutRow, workoutName } from "@/components/workout-row";
import { useActions, useMe, useRows } from "@/lib/client/data";
import { colorVar, nextColor } from "@/lib/colors";
import {
  addDays,
  dayMonth,
  dayMonthShort,
  dayNumber,
  monthGrid,
  monthName,
  weekdayName,
  weekdayShort,
  weekOf,
  weekTitle,
} from "@/lib/dates";
import { batches, copiesTo, orderedIds } from "@/lib/domain/copy";
import { byTime } from "@/lib/domain/day";
import { lastLoad, weekStreak } from "@/lib/domain/training";
import { duration, kilometers, kilos, plural } from "@/lib/format";
import type { Rows, Workout } from "@/lib/types";

type DayProps = { day: string; today: string; setDay: (day: string) => void };
type Exercise = Rows["exercises"];

export function TrainingPage() {
  return <WithDay>{(props) => <Training {...props} />}</WithDay>;
}

function Training({ day, today, setDay }: DayProps) {
  const openEditor = useEditor();
  const me = useMe();
  // O histórico inteiro: a sequência de semanas e a última carga dependem dele.
  const workouts = useRows("workouts");
  const types = useRows("workoutTypes");
  const exercises = useRows("exercises");
  const { add, remove } = useActions("workouts");
  const { add: addExercises } = useActions("exercises");
  const copy = useCopy<Workout>();
  const week = weekOf(day);

  /** Copia o plano com os exercícios; o que foi feito no dia fica de fora. */
  function copyTo(days: string[]) {
    const copies = copiesTo(
      copy.copying!,
      days,
      workouts.data!,
      (a, b) =>
        a.typeId === b.typeId && a.title === b.title && a.time === b.time,
    );
    copy.finish();
    if (!copies.length)
      return toast({ title: "Esses dias já têm esses treinos" });
    const ids = orderedIds(copies.length);
    const rows = copies.map(
      ({ day: date, from: { typeId, title, time, minutes } }, i) => ({
        id: ids[i],
        day: date,
        typeId,
        title,
        time,
        minutes,
      }),
    );
    const moves = copies.flatMap(({ from }, i) =>
      exercises
        .data!.filter((row) => row.workoutId === from.id)
        .map(({ name, sets, reps, weightGrams, sort }) => ({
          workoutId: ids[i],
          name,
          sets,
          reps,
          weightGrams,
          sort,
        })),
    );
    batches(rows).forEach((batch) => add(batch));
    batches(moves).forEach((batch) => addExercises(batch));
    toast({
      title: plural(ids.length, "treino copiado", "treinos copiados"),
      action: {
        label: "Desfazer",
        run: () => ids.forEach((id) => void remove(id, ["exercises"])),
      },
    });
  }

  function copyLastWeek(all: Workout[]) {
    const from = addDays(week[0], -7);
    const copies = all
      .filter((row) => row.day >= from && row.day < week[0])
      .map(({ day: date, typeId, title, time, minutes }) => ({
        day: addDays(date, 7),
        typeId,
        title,
        time,
        minutes,
      }));
    const { ids } = add(copies);
    toast({
      title: plural(ids.length, "treino planejado", "treinos planejados"),
      action: {
        label: "Desfazer",
        run: () => ids.forEach((id) => void remove(id)),
      },
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <DateNav
        title={weekTitle(day)}
        unit="semana"
        isToday={week.includes(today)}
        onToday={() => setDay(today)}
        onStep={(step) => setDay(addDays(day, 7 * step))}
      >
        <Button
          variant="primary"
          icon={Plus}
          onClick={() => openEditor({ resource: "workouts", initial: { day } })}
        >
          Treino
        </Button>
      </DateNav>
      <Loaded queries={[me, workouts, types, exercises]}>
        {() => {
          const all = workouts.data!;
          const ofWeek = all.filter((row) => week.includes(row.day));
          const marked = ofWeek.filter(copy.isMarked);
          const hadLastWeek = all.some(
            (row) => row.day >= addDays(week[0], -7) && row.day < week[0],
          );
          return (
            <>
              <Summary
                workouts={ofWeek}
                types={types.data!}
                goal={me.data!.workoutGoal}
                weeks={weekStreak(all, me.data!.workoutGoal, today)}
              />
              <div className="grid items-start gap-4 lg:grid-cols-[1.9fr_1fr]">
                <Card>
                  <CardHeader title="Semana de treino">
                    {!ofWeek.length && hadLastWeek && (
                      <Button
                        size="sm"
                        icon={Copy}
                        onClick={() => copyLastWeek(all)}
                      >
                        Repetir a semana anterior
                      </Button>
                    )}
                    {ofWeek.length > 0 && !copy.selecting && (
                      <SelectButton onClick={copy.start} />
                    )}
                  </CardHeader>
                  <ol className="divide-y divide-line">
                    {week.map((date) => (
                      <DayOfWeek
                        key={date}
                        day={date}
                        today={today}
                        workouts={all}
                        types={types.data!}
                        exercises={exercises.data!}
                        copy={copy}
                      />
                    ))}
                  </ol>
                </Card>
                <div className="flex min-w-0 flex-col gap-4">
                  <MonthOfTraining
                    day={day}
                    today={today}
                    workouts={all}
                    onSelect={setDay}
                  />
                  <Weight today={today} />
                  <Types types={types.data!} />
                </div>
              </div>
              {copy.selecting && (
                <SelectionBar
                  count={marked.length}
                  onCopy={() => copy.copy(marked)}
                  onCancel={copy.stop}
                />
              )}
              {copy.copying && (
                <CopyDialog
                  title={
                    copy.copying.length === 1
                      ? workoutName(copy.copying[0], types.data!)
                      : `${copy.copying.length} treinos`
                  }
                  rows={copy.copying}
                  week={week}
                  today={today}
                  onClose={copy.closeCopy}
                  onCopy={copyTo}
                />
              )}
            </>
          );
        }}
      </Loaded>
    </div>
  );
}

function Summary({
  workouts,
  types,
  goal,
  weeks,
}: {
  workouts: Workout[];
  types: Rows["workoutTypes"][];
  goal: number;
  weeks: number;
}) {
  const done = workouts.filter((row) => row.done);
  const minutes = done.reduce((sum, row) => sum + (row.minutes ?? 0), 0);
  const meters = done.reduce((sum, row) => sum + (row.distanceMeters ?? 0), 0);
  const perType = [...types, null]
    .map((type) => {
      const own = done.filter((row) =>
        type
          ? row.typeId === type.id
          : !types.some((other) => other.id === row.typeId),
      );
      const time = own.reduce((sum, row) => sum + (row.minutes ?? 0), 0);
      return {
        key: type?.id ?? "none",
        label: type?.name ?? "Sem tipo",
        color: colorVar(type?.color),
        value: time,
        display: duration(time),
      };
    })
    .filter((part) => part.value > 0);
  const stats = [
    { label: "Tempo total", value: minutes ? duration(minutes) : "0 min" },
    { label: "Distância", value: meters ? kilometers(meters) : "0 km" },
    {
      label: "Dias ativos",
      value: `${new Set(done.map((row) => row.day)).size}/7`,
    },
    { label: "Seguidas com a meta", value: plural(weeks, "semana", "semanas") },
  ];
  return (
    <Card label="Resumo da semana" className="p-5! sm:p-6!">
      <div className="grid items-center gap-6 md:grid-cols-[auto_1fr] md:gap-12">
        <div>
          <h2 className="text-sm text-ink-2">Treinos na semana</h2>
          <p className="tabular mt-1 leading-none">
            <span className="text-[52px] font-semibold tracking-[-0.02em]">
              {done.length}
            </span>
            <span className="text-2xl text-ink-3">/{goal}</span>
          </p>
          <p className="mt-1 text-[13px] text-ink-3">
            {done.length >= goal
              ? "Meta da semana batida"
              : `${goal - done.length === 1 ? "Falta" : "Faltam"} ${goal - done.length} para a meta`}
          </p>
        </div>
        <div className="min-w-0">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
            {stats.map((stat) => (
              <div key={stat.label}>
                <dt className="text-[13px] text-ink-3">{stat.label}</dt>
                <dd className="tabular mt-0.5 text-lg font-medium">
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>
          {perType.length > 0 && (
            <div className="mt-5">
              <StackedBar parts={perType} label="Tempo por tipo de treino" />
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

function DayOfWeek({
  day,
  today,
  workouts,
  types,
  exercises,
  copy,
}: {
  day: string;
  today: string;
  workouts: Workout[];
  types: Rows["workoutTypes"][];
  exercises: Exercise[];
  copy: CopyState<Workout>;
}) {
  const openEditor = useEditor();
  const own = workouts.filter((row) => row.day === day).sort(byTime);
  return (
    <li className="grid grid-cols-[3.25rem_1fr_auto] items-start gap-x-2 py-2">
      <h3
        className={clsx(
          "pt-2 text-sm leading-tight",
          day === today ? "font-semibold" : "font-medium",
        )}
      >
        {day === today ? "Hoje" : weekdayShort(day)}
        <span className="tabular block text-[13px] font-normal text-ink-3">
          {dayNumber(day)}
        </span>
      </h3>
      {own.length ? (
        <ul className="min-w-0">
          {own.map((workout) => (
            <WorkoutEntry
              key={workout.id}
              workout={workout}
              workouts={workouts}
              types={types}
              exercises={exercises}
              copy={copy}
            />
          ))}
        </ul>
      ) : (
        <p className="pt-2.5 text-ink-3">Descanso</p>
      )}
      <IconButton
        label={`Novo treino: ${weekdayName(day)}`}
        icon={Plus}
        size="sm"
        variant="quiet"
        className="mt-1.5"
        onClick={() => openEditor({ resource: "workouts", initial: { day } })}
      />
    </li>
  );
}

function WorkoutEntry({
  workout,
  workouts,
  types,
  exercises,
  copy,
}: {
  workout: Workout;
  workouts: Workout[];
  types: Rows["workoutTypes"][];
  exercises: Exercise[];
  copy: CopyState<Workout>;
}) {
  const [open, setOpen] = useState(false);
  const own = exercises.filter((row) => row.workoutId === workout.id);
  const name = workoutName(workout, types);

  if (copy.selecting) {
    const marked = copy.isMarked(workout);
    const type = types.find((row) => row.id === workout.typeId);
    return (
      <li className="py-1">
        <button
          type="button"
          aria-pressed={marked}
          onClick={() => copy.toggle([workout])}
          className={clsx(
            "flex min-h-11 w-full items-center gap-3 rounded-xl bg-paper px-3 py-2 text-left",
            marked && "outline-2 outline-ink",
          )}
        >
          <Dot color={colorVar(type?.color)} />
          <span className="min-w-0 flex-1 break-words">
            {name}
            {own.length > 0 && (
              <span className="block text-[13px] text-ink-3">
                {plural(own.length, "exercício", "exercícios")}
              </span>
            )}
          </span>
        </button>
      </li>
    );
  }

  return (
    <>
      <WorkoutRow workout={workout}>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button size="sm" aria-expanded={open} onClick={() => setOpen(!open)}>
            {own.length
              ? plural(own.length, "exercício", "exercícios")
              : "Exercícios"}
            <ChevronDown
              size={14}
              aria-hidden
              className={clsx("transition-transform", open && "rotate-180")}
            />
          </Button>
          <Button
            size="sm"
            icon={Copy}
            aria-label={`Copiar ${name} para outros dias`}
            onClick={() => copy.copy([workout])}
          >
            Copiar
          </Button>
        </div>
      </WorkoutRow>
      {open && (
        <li>
          <Exercises
            workout={workout}
            name={name}
            own={own}
            workouts={workouts}
            exercises={exercises}
          />
        </li>
      )}
    </>
  );
}

const exerciseText = (row: Exercise) =>
  [
    row.sets && row.reps
      ? `${row.sets}x${row.reps}`
      : row.sets
        ? plural(row.sets, "série", "séries")
        : row.reps && plural(row.reps, "repetição", "repetições"),
    row.weightGrams !== null && kilos(row.weightGrams),
  ]
    .filter(Boolean)
    .join(", ");

function Exercises({
  workout,
  name,
  own,
  workouts,
  exercises,
}: {
  workout: Workout;
  name: string;
  own: Exercise[];
  workouts: Workout[];
  exercises: Exercise[];
}) {
  const openEditor = useEditor();
  const { add } = useActions("exercises");
  const [title, setTitle] = useState("");
  // Último treino do mesmo nome que teve exercícios: serve de ficha.
  const template = workouts
    .filter(
      (row) =>
        row.id !== workout.id &&
        row.day <= workout.day &&
        row.title === workout.title &&
        row.typeId === workout.typeId &&
        exercises.some((exercise) => exercise.workoutId === row.id),
    )
    .sort((a, b) => b.day.localeCompare(a.day))[0];

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    const last = lastLoad(title, workout, workouts, exercises);
    add({
      workoutId: workout.id,
      name: title.trim(),
      sets: last?.sets ?? null,
      reps: last?.reps ?? null,
      weightGrams: last?.weightGrams ?? null,
      sort: own.length,
    });
    setTitle("");
  }

  return (
    <div className="mb-3 rounded-2xl bg-well p-3">
      {own.length > 0 && (
        <ul className="mb-2">
          {own.map((row) => {
            const last = lastLoad(row.name, workout, workouts, exercises);
            return (
              <li key={row.id}>
                <button
                  type="button"
                  onClick={() => openEditor({ resource: "exercises", row })}
                  className="flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-left transition-colors hover:bg-paper"
                >
                  <span className="min-w-0 flex-1 break-words">
                    {row.name}
                    {last && (
                      <span className="block text-[13px] text-ink-3">
                        Em{" "}
                        {dayMonthShort(
                          workouts.find((w) => w.id === last.workoutId)!.day,
                        )}
                        : {exerciseText(last)}
                      </span>
                    )}
                  </span>
                  <span className="tabular shrink-0 text-sm font-medium">
                    {exerciseText(row) || "Preencher"}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <form onSubmit={submit} className="flex gap-2">
        <Input
          aria-label={`Novo exercício em ${name}`}
          placeholder="Adicionar exercício"
          value={title}
          maxLength={200}
          onChange={(event) => setTitle(event.target.value)}
        />
        <Button type="submit" className="h-11" disabled={!title.trim()}>
          Adicionar
        </Button>
      </form>
      {!own.length && template && (
        <Button
          size="sm"
          icon={Copy}
          className="mt-2"
          onClick={() =>
            add(
              exercises
                .filter((row) => row.workoutId === template.id)
                .map(({ name, sets, reps, weightGrams, sort }) => ({
                  workoutId: workout.id,
                  name,
                  sets,
                  reps,
                  weightGrams,
                  sort,
                })),
            )
          }
        >
          Copiar de {dayMonthShort(template.day)}
        </Button>
      )}
    </div>
  );
}

function MonthOfTraining({
  day,
  today,
  workouts,
  onSelect,
}: {
  day: string;
  today: string;
  workouts: Workout[];
  onSelect: (day: string) => void;
}) {
  const grid = monthGrid(day);
  const trained = new Set(
    workouts.filter((row) => row.done).map((row) => row.day),
  );
  const inMonth = (date: string) => date.slice(0, 7) === day.slice(0, 7);
  const total = grid.filter((date) => inMonth(date) && trained.has(date));
  return (
    <section className="rounded-[20px] bg-[#1d1c1a] p-5 text-[#f1eee8]">
      <header className="mb-3 flex items-baseline justify-between">
        <h2 className="text-[17px] font-semibold">Dias treinados</h2>
        <span className="tabular text-[13px] opacity-70">
          {total.length} em {monthName(day).toLowerCase()}
        </span>
      </header>
      <div className="grid grid-cols-7 gap-1 text-center sm:gap-1.5">
        {grid.slice(0, 7).map((date) => (
          <span key={date} aria-hidden className="pb-1 text-[11px] opacity-60">
            {weekdayShort(date)}
          </span>
        ))}
        {grid.map((date) => (
          <button
            key={date}
            type="button"
            onClick={() => onSelect(date)}
            aria-label={`${dayMonth(date)}${trained.has(date) ? ", treinou" : ""}`}
            className={clsx(
              "tabular mx-auto flex aspect-square w-full max-w-8 items-center justify-center rounded-full text-xs transition-colors",
              trained.has(date)
                ? "bg-[#79a874] font-semibold text-[#161513]"
                : "border border-white/20 hover:border-white/60",
              !inMonth(date) && "opacity-30",
              date === today && "outline-2 outline-offset-1 outline-[#f1eee8]",
            )}
          >
            {dayNumber(date)}
          </button>
        ))}
      </div>
    </section>
  );
}

function Weight({ today }: { today: string }) {
  const { data = [] } = useRows("dayLogs", {
    from: addDays(today, -180),
    to: today,
  });
  const { add } = useActions("dayLogs");
  const [text, setText] = useState("");
  const points = data
    .filter((row) => row.weightGrams !== null)
    .map((row) => ({ day: row.day, value: row.weightGrams! }))
    .sort((a, b) => a.day.localeCompare(b.day));

  function submit(event: FormEvent) {
    event.preventDefault();
    const weight = Number(text.trim().replace(",", "."));
    if (!(weight >= 20 && weight <= 400))
      return toast({ title: "Use um peso como 71,5", tone: "error" });
    add({ day: today, weightGrams: Math.round(weight * 1000) });
    setText("");
  }

  return (
    <Card>
      <CardHeader title="Peso" meta={points.length ? "6 meses" : null} />
      {points.length > 1 ? (
        <LineChart
          points={points}
          format={kilos}
          label="Peso ao longo do tempo"
          color="var(--c-slate)"
        />
      ) : (
        <Empty>
          {points.length
            ? `${kilos(points[0].value)} em ${dayMonthShort(points[0].day)}. Com mais um registro aparece a linha.`
            : "Pese-se uma vez por semana, no mesmo horário, e acompanhe a linha."}
        </Empty>
      )}
      <form onSubmit={submit} className="mt-3 flex gap-2">
        <Input
          aria-label="Peso de hoje em quilos"
          placeholder="Peso de hoje (kg)"
          inputMode="decimal"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <Button type="submit" className="h-11" disabled={!text.trim()}>
          Anotar
        </Button>
      </form>
    </Card>
  );
}

function Types({ types }: { types: Rows["workoutTypes"][] }) {
  const openEditor = useEditor();
  const { add } = useActions("workoutTypes");
  const [open, setOpen] = useState(false);
  const create = () =>
    openEditor({
      resource: "workoutTypes",
      initial: { color: nextColor(types) },
    });
  return (
    <Card>
      <CardHeader title="Tipos e meta">
        {types.length > 0 && (
          <Button size="sm" icon={Settings2} onClick={() => setOpen(true)}>
            Ajustar
          </Button>
        )}
      </CardHeader>
      {types.length ? (
        <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-ink-2">
          {types.map((type) => (
            <li key={type.id} className="flex items-center gap-2">
              <Dot color={colorVar(type.color)} />
              {type.name}
            </li>
          ))}
        </ul>
      ) : (
        <Empty
          action={
            <Suggestions
              options={["Musculação", "Corrida", "Bicicleta"]}
              onPick={(name) => add({ name, color: nextColor(types) })}
            />
          }
        >
          Crie os tipos de treino que você faz.
        </Empty>
      )}
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Tipos de treino"
      >
        <ul className="divide-y divide-line">
          {types.map((type) => (
            <li key={type.id} className="flex items-center gap-2.5 py-2">
              <Dot color={colorVar(type.color)} />
              <span className="flex-1">{type.name}</span>
              <Button
                size="sm"
                onClick={() => {
                  setOpen(false);
                  openEditor({ resource: "workoutTypes", row: type });
                }}
              >
                Editar
              </Button>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[13px] text-ink-3">
            A meta por semana fica em{" "}
            <Link href="/ajustes" className="text-ink underline">
              Ajustes
            </Link>
            .
          </p>
          <Button
            variant="primary"
            icon={Plus}
            onClick={() => {
              setOpen(false);
              create();
            }}
          >
            Tipo
          </Button>
        </div>
      </Dialog>
    </Card>
  );
}
