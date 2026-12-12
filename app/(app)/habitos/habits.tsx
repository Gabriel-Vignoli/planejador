"use client";

import { Archive, Flame, Pencil, Plus, RotateCcw } from "lucide-react";
import { useMemo, useState } from "react";
import { useEditor } from "@/components/editor/editor";
import { EndedItems } from "@/components/ended-items";
import { Loaded, PageTitle, WithDay } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Card, Empty, Suggestions } from "@/components/ui/card";
import { Check } from "@/components/ui/check";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/field";
import { RowMenu } from "@/components/ui/menu";
import { toast } from "@/components/ui/toaster";
import { useActions, useRows } from "@/lib/client/data";
import {
  addDays,
  dayMonth,
  dayMonthShort,
  range,
  relativeDay,
  startOfWeek,
  weekdaysLabel,
} from "@/lib/dates";
import {
  cleanDays,
  indexChecks,
  isActive,
  isScheduled,
  statusOf,
  streak,
  type Checks,
} from "@/lib/domain/day";
import { percent, plural } from "@/lib/format";
import type { Item, Rows } from "@/lib/types";

const HISTORY_DAYS = 370;
const WEEKS = 18;
const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];

export function HabitsPage() {
  return <WithDay>{({ today }) => <Habits today={today} />}</WithDay>;
}

function Habits({ today }: { today: string }) {
  const openEditor = useEditor();
  const items = useRows("items");
  const checksQuery = useRows("checks", {
    from: addDays(today, -HISTORY_DAYS),
    to: today,
    kind: "habit",
  });
  const slips = useRows("slips");
  const checks = useMemo(
    () => indexChecks(checksQuery.data ?? []),
    [checksQuery.data],
  );
  const { add } = useActions("items");
  const create = (kind: "habit" | "quit") =>
    openEditor({
      resource: "items",
      initial: { kind, startsOn: today, weekdays: EVERY_DAY },
    });

  return (
    <Loaded queries={[items, checksQuery, slips]}>
      {() => {
        const current = items.data!.filter((item) => isActive(item, today));
        const habits = current.filter((item) => item.kind === "habit");
        const quits = current.filter((item) => item.kind === "quit");
        return (
          <div className="flex flex-col gap-4">
            <PageTitle>Hábitos</PageTitle>
            <div className="grid items-start gap-x-4 gap-y-8 lg:grid-cols-2">
              <section
                aria-labelledby="bons"
                className="flex min-w-0 flex-col gap-3"
              >
                <SectionHeader
                  id="bons"
                  title="Para construir"
                  onAdd={() => create("habit")}
                />
                {habits.map((item) => (
                  <HabitCard
                    key={item.id}
                    item={item}
                    checks={checks}
                    today={today}
                  />
                ))}
                {!habits.length && (
                  <Card>
                    <Empty
                      action={
                        <Suggestions
                          options={[
                            "Ler 10 páginas",
                            "Estudar 30 minutos",
                            "Caminhar 20 minutos",
                            "Dormir antes das 23h",
                          ]}
                          onPick={(title) =>
                            add({ kind: "habit", title, startsOn: today })
                          }
                        />
                      }
                    >
                      Comece com um ou dois, pequenos o bastante para não ter
                      desculpa. Dá para aumentar depois.
                    </Empty>
                  </Card>
                )}
              </section>
              <section
                aria-labelledby="ruins"
                className="flex min-w-0 flex-col gap-3"
              >
                <SectionHeader
                  id="ruins"
                  title="Para largar"
                  onAdd={() => create("quit")}
                />
                {quits.map((item) => (
                  <QuitCard
                    key={item.id}
                    item={item}
                    slips={slips.data!.filter((row) => row.itemId === item.id)}
                    today={today}
                  />
                ))}
                {!quits.length && (
                  <Card>
                    <Empty
                      action={
                        <Suggestions
                          options={[
                            "Celular na cama",
                            "Refrigerante",
                            "Comprar por impulso",
                            "Dormir tarde sem motivo",
                          ]}
                          onPick={(title) =>
                            add({ kind: "quit", title, startsOn: today })
                          }
                        />
                      }
                    >
                      Anote o que quer parar, quando costuma acontecer e o que
                      fazer no lugar. Aqui você conta os dias sem.
                    </Empty>
                  </Card>
                )}
              </section>
            </div>
            <EndedItems today={today} kinds={["habit", "quit"]} />
          </div>
        );
      }}
    </Loaded>
  );
}

function SectionHeader({
  id,
  title,
  onAdd,
}: {
  id: string;
  title: string;
  onAdd: () => void;
}) {
  return (
    <header className="flex items-center justify-between">
      <h2 id={id} className="text-[17px] font-semibold">
        {title}
      </h2>
      <Button size="sm" variant="primary" icon={Plus} onClick={onAdd}>
        Adicionar
      </Button>
    </header>
  );
}

function ItemMenu({ item, today }: { item: Item; today: string }) {
  const openEditor = useEditor();
  const { edit } = useActions("items");
  return (
    <RowMenu
      label={item.title}
      items={[
        {
          label: "Editar",
          icon: Pencil,
          onSelect: () => openEditor({ resource: "items", row: item }),
        },
        item.startsOn < today && {
          label: "Encerrar",
          icon: Archive,
          onSelect: () => {
            void edit(item.id, { endsOn: addDays(today, -1) });
            toast({
              title: "Encerrado. Ele fica no fim desta página",
              action: {
                label: "Desfazer",
                run: () => void edit(item.id, { endsOn: null }),
              },
            });
          },
        },
      ]}
    />
  );
}

function HabitCard({
  item,
  checks,
  today,
}: {
  item: Item;
  checks: Checks;
  today: string;
}) {
  const { add, remove } = useActions("checks");
  const monthAgo = addDays(today, -29);
  const recent = range(
    item.startsOn > monthAgo ? item.startsOn : monthAgo,
    today,
  ).filter(
    (day) =>
      isScheduled(item, day) && statusOf(checks, item.id, day) !== "skip",
  );
  const done = recent.filter(
    (day) => statusOf(checks, item.id, day) === "done",
  ).length;
  const count = streak(item, checks, today);
  const todayCheck = checks.get(`${item.id} ${today}`);
  const doneToday = todayCheck?.status === "done";

  return (
    <Card label={item.title}>
      <div className="flex items-start gap-3">
        <Check
          checked={doneToday}
          onChange={() =>
            doneToday
              ? void remove(todayCheck.id)
              : void add({ itemId: item.id, day: today, status: "done" })
          }
          label={`${item.title}, hoje`}
        />
        <div className="min-w-0 flex-1">
          <h3 className="text-base leading-snug font-medium break-words">
            {item.title}
          </h3>
          <p className="mt-0.5 text-[13px] text-ink-3">
            {[weekdaysLabel(item.weekdays), item.cue]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <ItemMenu item={item} today={today} />
      </div>
      <Heatmap item={item} checks={checks} today={today} />
      <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-ink-2">
        <span className="inline-flex items-center gap-1.5">
          <Flame
            size={15}
            strokeWidth={1.75}
            aria-hidden
            className={count ? "text-(--c-amber)" : "text-ink-3"}
          />
          {count
            ? plural(count, "dia seguido", "dias seguidos")
            : "Sem sequência agora"}
        </span>
        <span className="tabular">
          {percent(recent.length ? done / recent.length : 0)} nos últimos 30
          dias
        </span>
      </p>
      {item.note && (
        <p className="mt-2 text-[13px] whitespace-pre-line text-ink-3">
          {item.note}
        </p>
      )}
    </Card>
  );
}

/** Uma coluna por semana, uma linha por dia, das mais antigas para as novas. */
function Heatmap({
  item,
  checks,
  today,
}: {
  item: Item;
  checks: Checks;
  today: string;
}) {
  const monday = startOfWeek(today);
  const days = range(addDays(monday, -7 * (WEEKS - 1)), addDays(monday, 6));
  const done = days.filter(
    (day) => statusOf(checks, item.id, day) === "done",
  ).length;

  function look(day: string) {
    const status = statusOf(checks, item.id, day);
    if (status === "done") return { text: "feito", color: "var(--done)" };
    if (status === "skip") return { text: "pulado", color: "var(--well)" };
    return isScheduled(item, day) && day <= today
      ? { text: "não feito", color: "var(--stone)" }
      : { text: "", color: "var(--well)" };
  }

  return (
    <div
      role="img"
      aria-label={`${plural(done, "dia feito", "dias feitos")} nas últimas ${WEEKS} semanas`}
      className="mt-4 grid grid-flow-col grid-rows-7 gap-[3px]"
      style={{ gridTemplateColumns: `repeat(${WEEKS}, minmax(0, 1fr))` }}
    >
      {days.map((day) => {
        const { text, color } = look(day);
        return (
          <span
            key={day}
            title={[dayMonth(day), text].filter(Boolean).join(": ")}
            className="h-2.5 rounded-[3px]"
            style={{
              background: color,
              outline: day === today ? "1.5px solid var(--ink)" : undefined,
              outlineOffset: 1,
            }}
          />
        );
      })}
    </div>
  );
}

function QuitCard({
  item,
  slips,
  today,
}: {
  item: Item;
  slips: Rows["slips"][];
  today: string;
}) {
  const [slipping, setSlipping] = useState(false);
  const { removeWithUndo } = useActions("slips");
  const { current, best } = cleanDays(item, slips, today);
  const recent = [...slips]
    .sort((a, b) => b.day.localeCompare(a.day))
    .slice(0, 3);

  return (
    <Card label={item.title}>
      <div className="flex items-start gap-4">
        <p className="w-20 shrink-0">
          <span className="tabular block text-[40px] leading-none font-semibold tracking-[-0.02em]">
            {current}
          </span>
          <span className="text-[13px] text-ink-3">
            {current === 1 ? "dia sem" : "dias sem"}
          </span>
        </p>
        <div className="min-w-0 flex-1">
          <h3 className="text-base leading-snug font-medium break-words">
            {item.title}
          </h3>
          <dl className="mt-1 text-[13px] text-ink-2">
            {item.cue && (
              <div>
                <dt className="inline text-ink-3">Acontece: </dt>
                <dd className="inline">{item.cue}</dd>
              </div>
            )}
            {item.swap && (
              <div>
                <dt className="inline text-ink-3">No lugar: </dt>
                <dd className="inline">{item.swap}</dd>
              </div>
            )}
          </dl>
        </div>
        <ItemMenu item={item} today={today} />
      </div>
      {item.note && (
        <p className="mt-3 text-[13px] whitespace-pre-line text-ink-3">
          {item.note}
        </p>
      )}
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3">
        <p className="text-[13px] text-ink-2">
          Melhor período: {plural(best, "dia", "dias")}
        </p>
        <Button
          size="sm"
          className="text-alert!"
          icon={RotateCcw}
          onClick={() => setSlipping(true)}
        >
          Tive uma recaída
        </Button>
      </div>
      {recent.length > 0 && (
        <ul aria-label="Últimas recaídas" className="mt-2 text-[13px]">
          {recent.map((slip) => (
            <li key={slip.id} className="flex items-center gap-2 text-ink-3">
              <span className="min-w-0 flex-1 truncate">
                {relativeDay(slip.day, today)}
                {slip.note && `: ${slip.note}`}
              </span>
              <Button
                size="sm"
                variant="quiet"
                className="-mr-3"
                onClick={() => removeWithUndo(slip, "Recaída apagada")}
              >
                Apagar
              </Button>
            </li>
          ))}
        </ul>
      )}
      {slipping && (
        <SlipDialog
          item={item}
          today={today}
          onClose={() => setSlipping(false)}
        />
      )}
    </Card>
  );
}

function SlipDialog({
  item,
  today,
  onClose,
}: {
  item: Item;
  today: string;
  onClose: () => void;
}) {
  const { add } = useActions("slips");
  const [day, setDay] = useState(today);
  const [note, setNote] = useState("");
  const valid = !!day && day <= today && day >= item.startsOn;
  return (
    <Dialog
      open
      onClose={onClose}
      title="Anotar recaída"
      description="Saber o que levou a isso vale mais que a contagem perdida."
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!valid) return;
          add({ itemId: item.id, day, note: note.trim() || null });
          onClose();
        }}
      >
        <Field
          label="Dia"
          htmlFor="slip-day"
          error={
            valid
              ? undefined
              : `Use um dia entre ${dayMonthShort(item.startsOn)} e hoje`
          }
        >
          <Input
            id="slip-day"
            type="date"
            value={day}
            min={item.startsOn}
            max={today}
            onChange={(event) => setDay(event.target.value)}
          />
        </Field>
        <Field label="O que aconteceu antes" htmlFor="slip-note">
          <Textarea
            id="slip-note"
            value={note}
            maxLength={2000}
            placeholder="Cansaço, tédio, estava com alguém"
            onChange={(event) => setNote(event.target.value)}
          />
        </Field>
        <Button type="submit" variant="primary" className="self-end px-6">
          Anotar
        </Button>
      </form>
    </Dialog>
  );
}
