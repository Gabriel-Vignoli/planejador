"use client";

import { BellPlus, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { MEAL_SLOTS } from "@/components/editor/config";
import { useEditor } from "@/components/editor/editor";
import { ItemRow } from "@/components/item-row";
import { SlipDialog } from "@/components/slip-dialog";
import { Button, IconButton } from "@/components/ui/button";
import { Card, CardHeader, Dot, Empty } from "@/components/ui/card";
import { CheckRow } from "@/components/ui/check";
import { RowMenu } from "@/components/ui/menu";
import { useActions, useRows } from "@/lib/client/data";
import type { useWeek } from "@/lib/client/items";
import { colorVar } from "@/lib/colors";
import { addDays, relativeDay, weekdayName } from "@/lib/dates";
import {
  cleanDays,
  isActive,
  isScheduled,
  itemProgress,
  statusOf,
} from "@/lib/domain/day";
import { plural } from "@/lib/format";
import type { Item } from "@/lib/types";

type Week = ReturnType<typeof useWeek>;

const linkClass =
  "inline-flex h-8 items-center rounded-full bg-paper px-3 text-[13px] font-medium shadow-lift transition-colors hover:bg-well";

export function Habits({ day, week }: { day: string; week: Week }) {
  const habits = week.items.filter(
    (item) => item.kind === "habit" && isScheduled(item, day),
  );
  const { done, total } = itemProgress(habits, week.checks, day);
  return (
    <Card>
      <CardHeader title="Hábitos" meta={total ? `${done}/${total}` : null}>
        <Link href="/habitos" className={linkClass}>
          Ver todos
        </Link>
      </CardHeader>
      {habits.length ? (
        <ul>
          {habits.map((habit) => (
            <ItemRow
              key={habit.id}
              item={habit}
              day={day}
              source={week}
              detail={
                <>
                  {habit.cue && <p>{habit.cue}</p>}
                  <WeekDots
                    days={week.week.map((date) => ({
                      date,
                      state: !isScheduled(habit, date)
                        ? "off"
                        : statusOf(week.checks, habit.id, date) === "done"
                          ? "done"
                          : "open",
                    }))}
                  />
                </>
              }
            />
          ))}
        </ul>
      ) : (
        <Empty>
          Nenhum hábito marcado para este dia. Crie e edite em Ver todos.
        </Empty>
      )}
    </Card>
  );
}

function WeekDots({
  days,
}: {
  days: { date: string; state: "off" | "done" | "open" }[];
}) {
  const done = days.filter((dot) => dot.state === "done").length;
  return (
    <div
      role="img"
      aria-label={`${plural(done, "dia feito", "dias feitos")} nesta semana`}
      className="mt-1.5 flex gap-1.5"
    >
      {days.map((dot) => (
        <span
          key={dot.date}
          title={weekdayName(dot.date)}
          className="size-2 rounded-full"
          style={{
            background:
              dot.state === "done"
                ? "var(--done)"
                : dot.state === "open"
                  ? "var(--line-strong)"
                  : "var(--line)",
          }}
        />
      ))}
    </div>
  );
}

export function Quitting({
  day,
  today,
  week,
}: {
  day: string;
  today: string;
  week: Week;
}) {
  const { data: slips = [] } = useRows("slips");
  const [slipping, setSlipping] = useState<Item | null>(null);
  const quits = week.items.filter(
    (item) => item.kind === "quit" && isActive(item, day),
  );
  if (!quits.length || day > today) return null;
  return (
    <Card>
      <CardHeader title="Largando" />
      <ul className="flex flex-col gap-3">
        {quits.map((item) => {
          const own = slips.filter((slip) => slip.itemId === item.id);
          const onDay = own.filter((slip) => slip.day === day);
          const { current } = cleanDays(item, own, day);
          return (
            <li key={item.id} className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="leading-snug break-words">{item.title}</p>
                <p className="mt-0.5 text-[13px] text-ink-3">
                  {onDay.length
                    ? `${plural(onDay.length, "recaída", "recaídas")} neste dia`
                    : `${plural(current, "dia", "dias")} sem`}
                  {item.swap && !onDay.length && `. No lugar: ${item.swap}`}
                </p>
              </div>
              <Button
                size="sm"
                variant="quiet"
                onClick={() => setSlipping(item)}
              >
                Anotar recaída
              </Button>
            </li>
          );
        })}
      </ul>
      {slipping && (
        <SlipDialog
          item={slipping}
          initialDay={day}
          today={today}
          onClose={() => setSlipping(null)}
        />
      )}
    </Card>
  );
}

export function Care({ day, week }: { day: string; week: Week }) {
  const { data: groups = [] } = useRows("groups");
  const steps = week.items.filter(
    (item) => item.kind === "care" && isScheduled(item, day),
  );
  if (!steps.length) return null;
  const { done, total } = itemProgress(steps, week.checks, day);
  return (
    <Card>
      <CardHeader title="Cuidados" meta={total ? `${done}/${total}` : null}>
        <Link href={`/cuidados?dia=${day}`} className={linkClass}>
          Abrir
        </Link>
      </CardHeader>
      {groups.map((group) => {
        const own = steps.filter((item) => item.groupId === group.id);
        if (!own.length) return null;
        return (
          <div key={group.id} className="mt-3 first-of-type:mt-0">
            <h3 className="flex items-center gap-2 text-[13px] text-ink-3">
              <Dot color={colorVar(group.color)} />
              {group.name}
            </h3>
            <ul>
              {own.map((item) => (
                <ItemRow key={item.id} item={item} day={day} source={week} />
              ))}
            </ul>
          </div>
        );
      })}
    </Card>
  );
}

export function Upcoming({ day, today }: { day: string; today: string }) {
  const openEditor = useEditor();
  const { data: events = [] } = useRows("events", {
    from: day,
    to: addDays(day, 7),
  });
  return (
    <Card>
      <CardHeader title="Próximos 7 dias">
        <IconButton
          label="Novo lembrete"
          icon={BellPlus}
          size="sm"
          onClick={() =>
            openEditor({ resource: "reminders", initial: { day: today } })
          }
        />
        <Link href="/calendario" className={linkClass}>
          Calendário
        </Link>
      </CardHeader>
      {events.length ? (
        <ul>
          {events.map((event) => (
            <li key={event.id}>
              <button
                type="button"
                onClick={() => openEditor({ resource: "events", row: event })}
                className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-2.5 rounded-xl px-2 py-2 text-left hover:bg-paper"
              >
                <Dot color={colorVar(event.color)} />
                <span className="min-w-0 flex-1 break-words">
                  {event.title}
                </span>
                <span className="shrink-0 text-[13px] text-ink-3">
                  {relativeDay(event.day, day)}
                  {event.time && `, ${event.time}`}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>Nenhum evento nos próximos 7 dias.</Empty>
      )}
    </Card>
  );
}

export function Reminders({ day, today }: { day: string; today: string }) {
  const openEditor = useEditor();
  const { data = [] } = useRows("reminders", { from: day, to: day });
  const { edit, removeWithUndo } = useActions("reminders");
  const reminders = data.filter(
    (row) =>
      row.doneOn === day || (!row.doneOn && (!row.day || row.day <= day)),
  );
  if (!reminders.length) return null;
  return (
    <Card>
      <CardHeader title="Lembretes">
        <IconButton
          label="Novo lembrete"
          icon={Plus}
          size="sm"
          variant="primary"
          onClick={() =>
            openEditor({ resource: "reminders", initial: { day: today } })
          }
        />
      </CardHeader>
      <ul>
        {reminders.map((row) => (
          <CheckRow
            key={row.id}
            checked={!!row.doneOn}
            onChange={() =>
              void edit(row.id, { doneOn: row.doneOn ? null : day })
            }
            title={row.title}
            detail={row.day && relativeDay(row.day, today)}
          >
            <RowMenu
              label={row.title}
              items={[
                {
                  label: "Editar",
                  icon: Pencil,
                  onSelect: () => openEditor({ resource: "reminders", row }),
                },
                {
                  label: "Apagar",
                  icon: Trash2,
                  danger: true,
                  onSelect: () => removeWithUndo(row, "Lembrete apagado"),
                },
              ]}
            />
          </CheckRow>
        ))}
      </ul>
    </Card>
  );
}

export function MealsOfDay({ day }: { day: string }) {
  const openEditor = useEditor();
  const { data = [] } = useRows("meals", { from: day, to: day });
  const { edit } = useActions("meals");
  const meals = data.filter((meal) => meal.day === day);
  return (
    <Card>
      <CardHeader title="Refeições">
        <Link href={`/comida?dia=${day}`} className={linkClass}>
          Semana
        </Link>
      </CardHeader>
      <ul>
        {MEAL_SLOTS.map((slot) => {
          const planned = meals.filter((meal) => meal.slot === slot.value);
          if (!planned.length)
            return (
              <li key={slot.value}>
                <button
                  type="button"
                  onClick={() =>
                    openEditor({
                      resource: "meals",
                      initial: { day, slot: slot.value },
                    })
                  }
                  className="-mx-2 flex min-h-10 w-[calc(100%+1rem)] items-center justify-between rounded-xl px-2 text-left text-ink-3 hover:bg-paper hover:text-ink"
                >
                  {slot.label}
                  <span className="text-[13px]">Planejar</span>
                </button>
              </li>
            );
          const rows = planned.map((meal) => (
            <CheckRow
              key={meal.id}
              checked={meal.eaten}
              onChange={() => void edit(meal.id, { eaten: !meal.eaten })}
              title={meal.title}
              detail={slot.label}
            >
              <IconButton
                label={`Editar ${meal.title}`}
                icon={Pencil}
                size="sm"
                variant="quiet"
                onClick={() => openEditor({ resource: "meals", row: meal })}
              />
            </CheckRow>
          ));
          if (slot.value !== "snack") return rows;
          return [
            ...rows,
            <li key="more">
              <button
                type="button"
                onClick={() =>
                  openEditor({
                    resource: "meals",
                    initial: { day, slot: slot.value },
                  })
                }
                className="-mx-2 flex min-h-10 w-[calc(100%+1rem)] items-center justify-between rounded-xl px-2 text-left text-ink-3 hover:bg-paper hover:text-ink"
              >
                Outro lanche
                <span className="text-[13px]">Planejar</span>
              </button>
            </li>,
          ];
        })}
      </ul>
    </Card>
  );
}
