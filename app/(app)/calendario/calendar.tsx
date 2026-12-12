"use client";

import clsx from "clsx";
import { Plus } from "lucide-react";
import Link from "next/link";
import { DateNav } from "@/components/date-nav";
import { useEditor } from "@/components/editor/editor";
import { Loaded, WithDay } from "@/components/page";
import { Button, IconButton } from "@/components/ui/button";
import { Card, CardHeader, Dot, Empty } from "@/components/ui/card";
import { useRows } from "@/lib/client/data";
import { colorVar } from "@/lib/colors";
import {
  addMonths,
  dayMonth,
  dayMonthShort,
  dayNumber,
  monthGrid,
  monthTitle,
  startOfMonth,
  weekdayName,
  weekdayShort,
} from "@/lib/dates";
import { byTime } from "@/lib/domain/day";
import { plural } from "@/lib/format";
import type { Rows } from "@/lib/types";

const MAX_IN_CELL = 3;

type DayProps = { day: string; today: string; setDay: (day: string) => void };

export function CalendarPage() {
  return <WithDay>{(props) => <Calendar {...props} />}</WithDay>;
}

type Entry = {
  id: string;
  title: string;
  time: string | null;
  color: string;
  done?: boolean;
  event?: Rows["events"];
};

function Calendar({ day, today, setDay }: DayProps) {
  const openEditor = useEditor();
  const grid = monthGrid(day);
  const period = { from: grid[0], to: grid[grid.length - 1] };
  const events = useRows("events", period);
  const tasks = useRows("tasks", period);
  const month = startOfMonth(day);
  const inMonth = (date: string) => date.slice(0, 7) === month.slice(0, 7);
  const create = (date: string) =>
    openEditor({
      resource: "events",
      initial: { day: date, color: "amber", highlight: false },
    });

  const entriesOn = (date: string): Entry[] =>
    [
      ...(events.data ?? [])
        .filter((event) => event.day === date)
        .map((event) => ({
          id: event.id,
          title: event.title,
          time: event.time,
          color: colorVar(event.color),
          event,
        })),
      ...(tasks.data ?? [])
        .filter((task) => task.day === date)
        .map((task) => ({
          id: task.id,
          title: task.title,
          time: task.time,
          color: "var(--line-strong)",
          done: !!task.doneOn,
        })),
    ].sort(
      (a: Entry, b: Entry) =>
        Number(!!a.done) - Number(!!b.done) || byTime(a, b),
    );

  return (
    <div className="flex flex-col gap-4">
      <DateNav
        title={monthTitle(day)}
        unit="mês"
        isToday={inMonth(today)}
        onToday={() => setDay(today)}
        onStep={(step) => setDay(addMonths(day, step))}
      >
        <Button variant="primary" icon={Plus} onClick={() => create(day)}>
          Evento
        </Button>
      </DateNav>
      <Loaded queries={[events, tasks]}>
        {() => (
          <>
            <Card className="p-2.5! sm:p-4!">
              <div
                aria-hidden
                className="mb-2 grid grid-cols-7 gap-1 text-center text-xs text-ink-3 sm:gap-2"
              >
                {grid.slice(0, 7).map((date) => (
                  <span key={date}>{weekdayShort(date)}</span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1 sm:gap-2">
                {grid.map((date) => {
                  const entries = entriesOn(date);
                  const selected = date === day;
                  return (
                    <button
                      key={date}
                      type="button"
                      aria-pressed={selected}
                      aria-label={`${weekdayName(date)}, ${dayMonth(date)}${entries.length ? `, ${plural(entries.length, "item", "itens")}` : ""}`}
                      onClick={() => setDay(date)}
                      onDoubleClick={() => create(date)}
                      className={clsx(
                        "flex min-h-14 min-w-0 flex-col items-stretch gap-1 rounded-xl p-1.5 text-left transition-colors duration-150 sm:min-h-26 sm:p-2",
                        inMonth(date) ? "bg-paper" : "bg-well text-ink-3",
                        selected
                          ? "outline-2 -outline-offset-2 outline-ink"
                          : "hover:bg-well",
                      )}
                    >
                      <span
                        className={clsx(
                          "tabular flex size-6 items-center justify-center rounded-full text-[13px] font-medium",
                          date === today && "bg-ink text-on-ink",
                        )}
                      >
                        {dayNumber(date)}
                      </span>
                      <span className="flex flex-wrap gap-1 sm:hidden">
                        {entries.slice(0, 4).map((entry) => (
                          <Dot key={entry.id} color={entry.color} />
                        ))}
                      </span>
                      <span className="hidden flex-col gap-1 sm:flex">
                        {entries.slice(0, MAX_IN_CELL).map((entry) => (
                          <span
                            key={entry.id}
                            className={clsx(
                              "truncate border-l-[3px] pl-1.5 text-xs leading-4.5",
                              entry.done && "text-ink-3 line-through",
                            )}
                            style={{ borderColor: entry.color }}
                          >
                            {entry.title}
                          </span>
                        ))}
                        {entries.length > MAX_IN_CELL && (
                          <span className="text-xs text-ink-3">
                            mais {entries.length - MAX_IN_CELL}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </Card>
            <div className="grid items-start gap-4 lg:grid-cols-2">
              <DayDetail
                day={day}
                entries={entriesOn(day)}
                onCreate={() => create(day)}
              />
              <Highlights
                events={events.data!.filter(
                  (event) => event.highlight && inMonth(event.day),
                )}
              />
            </div>
          </>
        )}
      </Loaded>
    </div>
  );
}

const rowClass =
  "-mx-2 flex w-[calc(100%+1rem)] min-h-11 items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-paper";

function DayDetail({
  day,
  entries,
  onCreate,
}: {
  day: string;
  entries: Entry[];
  onCreate: () => void;
}) {
  const openEditor = useEditor();
  return (
    <Card>
      <CardHeader title={`${weekdayName(day)}, ${dayMonth(day)}`}>
        <IconButton
          label={`Novo evento em ${dayMonth(day)}`}
          icon={Plus}
          size="sm"
          variant="primary"
          onClick={onCreate}
        />
      </CardHeader>
      {entries.length ? (
        <ul>
          {entries.map((entry) => {
            const content = (
              <>
                <Dot color={entry.color} />
                <span
                  className={clsx(
                    "min-w-0 flex-1 break-words",
                    entry.done && "text-ink-3 line-through",
                  )}
                >
                  {entry.title}
                  {entry.event?.note && (
                    <span className="block text-[13px] whitespace-pre-line text-ink-3">
                      {entry.event.note}
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-[13px] text-ink-3">
                  {entry.event ? "" : entry.done ? "Tarefa feita" : "Tarefa"}
                  {!entry.event && entry.time && ", "}
                  {entry.time}
                </span>
              </>
            );
            return (
              <li key={entry.id}>
                {entry.event ? (
                  <button
                    type="button"
                    className={rowClass}
                    onClick={() =>
                      openEditor({ resource: "events", row: entry.event })
                    }
                  >
                    {content}
                  </button>
                ) : (
                  <Link href={`/tarefas?dia=${day}`} className={rowClass}>
                    {content}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty>Nada neste dia.</Empty>
      )}
    </Card>
  );
}

function Highlights({ events }: { events: Rows["events"][] }) {
  const openEditor = useEditor();
  return (
    <Card>
      <CardHeader title="Destaques do mês" />
      {events.length ? (
        <ul>
          {events.map((event) => (
            <li key={event.id}>
              <button
                type="button"
                className={rowClass}
                onClick={() => openEditor({ resource: "events", row: event })}
              >
                <Dot color={colorVar(event.color)} />
                <span className="min-w-0 flex-1 break-words">
                  {event.title}
                </span>
                <span className="text-[13px] text-ink-3">
                  {dayMonthShort(event.day)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>
          Ligue Destaque do mês num evento para ele aparecer aqui: uma viagem,
          uma prova, um aniversário.
        </Empty>
      )}
    </Card>
  );
}
