"use client";

import clsx from "clsx";
import { Copy, Pencil, Plus, Trash2 } from "lucide-react";
import { useCallback, useState, type FormEvent } from "react";
import { DateNav } from "@/components/date-nav";
import { MEAL_SLOTS } from "@/components/editor/config";
import { useEditor } from "@/components/editor/editor";
import { Loaded, PageTitle, WithDay } from "@/components/page";
import { Button, IconButton } from "@/components/ui/button";
import { Card, CardHeader, Empty, Suggestions } from "@/components/ui/card";
import { Check, CheckRow } from "@/components/ui/check";
import { Input } from "@/components/ui/field";
import { RowMenu } from "@/components/ui/menu";
import { toast } from "@/components/ui/toaster";
import { useActions, useRows } from "@/lib/client/data";
import {
  addDays,
  dayNumber,
  relativeDay,
  weekdayName,
  weekOf,
  weekTitle,
} from "@/lib/dates";
import { plural } from "@/lib/format";
import type { Rows } from "@/lib/types";

type DayProps = { day: string; today: string; setDay: (day: string) => void };

export function FoodPage() {
  return (
    <WithDay>
      {(props) => (
        <div className="flex flex-col gap-4">
          <PageTitle>Comida</PageTitle>
          <Meals {...props} />
          <Shopping today={props.today} />
        </div>
      )}
    </WithDay>
  );
}

function Meals({ day, today, setDay }: DayProps) {
  const week = weekOf(day);
  const query = useRows("meals", { from: addDays(week[0], -7), to: week[6] });
  const { add, remove } = useActions("meals");

  // No celular os dias rolam para o lado: abre já no dia escolhido.
  const showDay = useCallback(
    (box: HTMLDivElement | null) => {
      const target = box?.querySelector(`[data-day="${day}"]`);
      if (!box || !target) return;
      box.scrollLeft +=
        target.getBoundingClientRect().left -
        box.getBoundingClientRect().left -
        16;
    },
    [day],
  );

  function copyLastWeek(meals: Rows["meals"][]) {
    const free = (date: string, slot: string) =>
      !meals.some((meal) => meal.day === date && meal.slot === slot);
    const copies = meals
      .filter((meal) => meal.day < week[0])
      .map(({ day: from, slot, title, note }) => ({
        day: addDays(from, 7),
        slot,
        title,
        note,
      }))
      .filter((meal) => free(meal.day, meal.slot));
    if (!copies.length) return;
    const { ids } = add(copies);
    toast({
      title: `${plural(ids.length, "refeição copiada", "refeições copiadas")}`,
      action: {
        label: "Desfazer",
        run: () => ids.forEach((id) => void remove(id)),
      },
    });
  }

  return (
    <Card className="p-4! sm:p-5!">
      <DateNav
        as="h2"
        title={`Refeições de ${weekTitle(day)}`}
        unit="semana"
        isToday={week.includes(today)}
        onToday={() => setDay(today)}
        onStep={(step) => setDay(addDays(day, 7 * step))}
      >
        {query.data?.some((meal) => meal.day < week[0]) && (
          <Button
            size="sm"
            icon={Copy}
            onClick={() => copyLastWeek(query.data!)}
          >
            Copiar a semana anterior
          </Button>
        )}
      </DateNav>
      <div className="mt-4">
        <Loaded queries={[query]}>
          {() => (
            <div
              key={week[0]}
              ref={showDay}
              className="-mx-4 flex snap-x scroll-px-4 gap-2.5 overflow-x-auto p-0.5 px-4 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:px-0.5 md:grid-cols-4 xl:grid-cols-7"
            >
              {week.map((date) => (
                <MealDay
                  key={date}
                  day={date}
                  today={today}
                  meals={query.data!.filter((meal) => meal.day === date)}
                />
              ))}
            </div>
          )}
        </Loaded>
      </div>
    </Card>
  );
}

function MealDay({
  day,
  today,
  meals,
}: {
  day: string;
  today: string;
  meals: Rows["meals"][];
}) {
  const openEditor = useEditor();
  const { edit } = useActions("meals");
  return (
    <section
      data-day={day}
      aria-label={weekdayName(day)}
      className={clsx(
        "w-[78%] shrink-0 snap-start rounded-2xl bg-well p-2 sm:w-auto sm:min-w-0",
        day === today && "outline-2 outline-ink",
      )}
    >
      <h3 className="flex justify-between px-1.5 pt-1 pb-2 text-sm font-medium">
        {weekdayName(day)}
        <span className="tabular font-normal text-ink-3">{dayNumber(day)}</span>
      </h3>
      <ul className="flex flex-col gap-1.5">
        {MEAL_SLOTS.map((slot) => {
          const own = meals.filter((meal) => meal.slot === slot.value);
          return own.length ? (
            own.map((meal) => (
              <li
                key={meal.id}
                className="flex items-start gap-2 rounded-xl bg-paper p-2.5"
              >
                <button
                  type="button"
                  onClick={() => openEditor({ resource: "meals", row: meal })}
                  className="min-w-0 flex-1 text-left"
                >
                  <span className="block text-xs text-ink-3">{slot.label}</span>
                  <span
                    className={clsx(
                      "block text-sm leading-snug font-medium break-words",
                      meal.eaten && "text-ink-3",
                    )}
                  >
                    {meal.title}
                  </span>
                  {meal.note && (
                    <span className="block text-xs break-words text-ink-3">
                      {meal.note}
                    </span>
                  )}
                </button>
                <Check
                  checked={meal.eaten}
                  onChange={() => void edit(meal.id, { eaten: !meal.eaten })}
                  label={`Comi ${meal.title}`}
                />
              </li>
            ))
          ) : (
            <li key={slot.value}>
              <button
                type="button"
                onClick={() =>
                  openEditor({
                    resource: "meals",
                    initial: { day, slot: slot.value },
                  })
                }
                className="flex min-h-10 w-full items-center justify-between rounded-xl px-2.5 text-left text-[13px] text-ink-3 transition-colors hover:bg-paper hover:text-ink"
              >
                {slot.label}
                <Plus size={14} aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Shopping({ today }: { today: string }) {
  const openEditor = useEditor();
  const lists = useRows("lists");
  const items = useRows("listItems");
  const { add } = useActions("lists");
  const [chosen, setChosen] = useState<string | null>(null);

  return (
    <Loaded queries={[lists, items]}>
      {() => {
        // Sem escolha, abre a mais nova; a escolhida pode ter sido apagada.
        const list =
          lists.data!.find((row) => row.id === chosen) ?? lists.data!.at(-1);
        return (
          <div className="grid items-start gap-4 lg:grid-cols-[1fr_2fr]">
            <Card>
              <CardHeader title="Listas de compras">
                <IconButton
                  label="Nova lista"
                  icon={Plus}
                  size="sm"
                  variant="primary"
                  onClick={() => openEditor({ resource: "lists" })}
                />
              </CardHeader>
              {lists.data!.length ? (
                <ul className="flex flex-col gap-1.5">
                  {lists.data!.map((row) => {
                    const own = items.data!.filter(
                      (item) => item.listId === row.id,
                    );
                    return (
                      <li key={row.id}>
                        <button
                          type="button"
                          aria-pressed={row.id === list?.id}
                          onClick={() => setChosen(row.id)}
                          className={clsx(
                            "flex min-h-13 w-full items-center gap-3 rounded-xl px-3.5 py-2 text-left transition-colors",
                            row.id === list?.id
                              ? "bg-ink text-on-ink"
                              : "bg-paper hover:bg-well",
                          )}
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block font-medium break-words">
                              {row.name}
                            </span>
                            {row.day && (
                              <span className="block text-[13px] opacity-70">
                                {relativeDay(row.day, today)}
                              </span>
                            )}
                          </span>
                          <span className="tabular text-[13px] opacity-70">
                            {own.filter((item) => item.done).length}/
                            {own.length}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <Empty
                  action={
                    <Suggestions
                      options={["Mercado da semana", "Farmácia"]}
                      onPick={(name) => add({ name })}
                    />
                  }
                >
                  Crie uma lista e marque os itens enquanto compra.
                </Empty>
              )}
            </Card>
            {list && (
              <ListDetail
                key={list.id}
                list={list}
                items={items.data!.filter((item) => item.listId === list.id)}
              />
            )}
          </div>
        );
      }}
    </Loaded>
  );
}

function ListDetail({
  list,
  items,
}: {
  list: Rows["lists"];
  items: Rows["listItems"][];
}) {
  const openEditor = useEditor();
  const { add, edit, remove, removeWithUndo } = useActions("listItems");
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("");
  const done = items.filter((item) => item.done);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    add({
      listId: list.id,
      name: name.trim(),
      quantity: quantity.trim() || null,
    });
    setName("");
    setQuantity("");
    (event.target as HTMLFormElement).querySelector("input")?.focus();
  }

  function clearDone() {
    done.forEach((item) => void remove(item.id));
    toast({
      title: plural(done.length, "item tirado", "itens tirados"),
      action: {
        label: "Desfazer",
        run: () =>
          void add(
            done.map(({ id, listId, name, quantity }) => ({
              id,
              listId,
              name,
              quantity,
              done: true,
            })),
          ),
      },
    });
  }

  return (
    <Card>
      <CardHeader title={list.name}>
        {done.length > 0 && (
          <Button size="sm" onClick={clearDone}>
            Tirar os comprados
          </Button>
        )}
        <IconButton
          label="Editar lista"
          icon={Pencil}
          size="sm"
          onClick={() => openEditor({ resource: "lists", row: list })}
        />
      </CardHeader>
      <form onSubmit={submit} className="flex gap-2">
        <Input
          aria-label="Novo item"
          placeholder="Adicionar item"
          value={name}
          maxLength={200}
          onChange={(event) => setName(event.target.value)}
        />
        <Input
          aria-label="Quantidade"
          placeholder="Qtd"
          value={quantity}
          maxLength={40}
          className="w-20! shrink-0"
          onChange={(event) => setQuantity(event.target.value)}
        />
        <Button
          type="submit"
          variant="primary"
          className="h-11"
          disabled={!name.trim()}
        >
          Adicionar
        </Button>
      </form>
      {items.length > 0 && (
        <ul className="mt-2 divide-y divide-line">
          {[...items]
            .sort((a, b) => Number(a.done) - Number(b.done))
            .map((item) => (
              <CheckRow
                key={item.id}
                checked={item.done}
                onChange={() => void edit(item.id, { done: !item.done })}
                title={item.name}
                detail={item.quantity}
              >
                <RowMenu
                  label={item.name}
                  items={[
                    {
                      label: "Editar",
                      icon: Pencil,
                      onSelect: () =>
                        openEditor({ resource: "listItems", row: item }),
                    },
                    {
                      label: "Apagar",
                      icon: Trash2,
                      danger: true,
                      onSelect: () => removeWithUndo(item, "Item apagado"),
                    },
                  ]}
                />
              </CheckRow>
            ))}
        </ul>
      )}
    </Card>
  );
}
