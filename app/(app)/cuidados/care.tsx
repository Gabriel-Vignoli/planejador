"use client";

import { Pencil, Plus, ShoppingBasket } from "lucide-react";
import { useState } from "react";
import { DateNav, WeekStrip } from "@/components/date-nav";
import { useEditor } from "@/components/editor/editor";
import { EndedItems } from "@/components/ended-items";
import { ItemRow } from "@/components/item-row";
import { Loaded, WithDay } from "@/components/page";
import { Button, IconButton } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  Dot,
  Empty,
  Suggestions,
} from "@/components/ui/card";
import { Segmented } from "@/components/ui/segmented";
import { useActions, useRows } from "@/lib/client/data";
import { useItems } from "@/lib/client/items";
import { colorVar, nextColor } from "@/lib/colors";
import { addDays, weekOf, weekTitle } from "@/lib/dates";
import { isActive, isScheduled, itemProgress, ratio } from "@/lib/domain/day";
import { plural } from "@/lib/format";

type View = "routine" | "products";
type DayProps = { day: string; today: string; setDay: (day: string) => void };

export function CarePage() {
  return <WithDay>{(props) => <Care {...props} />}</WithDay>;
}

function Care({ day, today, setDay }: DayProps) {
  const [view, setView] = useState<View>("routine");
  const products = useRows("products");
  const missing = products.data?.filter((row) => row.toBuy).length ?? 0;
  return (
    <div className="flex flex-col gap-4">
      <DateNav
        title={weekTitle(day)}
        unit="semana"
        isToday={day === today}
        onToday={() => setDay(today)}
        onStep={(step) => setDay(addDays(day, 7 * step))}
      >
        <Segmented
          label="Parte dos cuidados"
          value={view}
          onChange={setView}
          options={[
            { value: "routine", label: "Passos" },
            {
              value: "products",
              label: missing ? `Produtos (${missing})` : "Produtos",
              hint: missing
                ? `${plural(missing, "produto", "produtos")} para comprar`
                : undefined,
            },
          ]}
        />
      </DateNav>
      {view === "routine" ? (
        <Steps day={day} today={today} setDay={setDay} />
      ) : (
        <Products />
      )}
    </div>
  );
}

function Steps({ day, today, setDay }: DayProps) {
  const openEditor = useEditor();
  const week = weekOf(day);
  const recurring = useItems(week[0], week[6]);
  const groups = useRows("groups");
  const products = useRows("products");
  const { add } = useActions("groups");
  const steps = recurring.items.filter((item) => item.kind === "care");

  return (
    <Loaded
      queries={[
        groups,
        products,
        {
          data: recurring.loading ? undefined : true,
          isPlaceholderData: recurring.stale,
          error: recurring.error,
        },
      ]}
    >
      {() => (
        <>
          <WeekStrip
            day={day}
            today={today}
            onSelect={setDay}
            progress={(date) =>
              ratio(itemProgress(steps, recurring.checks, date))
            }
          />
          <div className="grid items-start gap-4 md:grid-cols-2 lg:grid-cols-3">
            {groups.data!.map((group) => {
              const all = steps.filter(
                (item) => item.groupId === group.id && isActive(item, day),
              );
              const own = all.filter((item) => isScheduled(item, day));
              const { done, total } = itemProgress(own, recurring.checks, day);
              return (
                <Card key={group.id}>
                  <CardHeader
                    title={
                      <span className="flex items-center gap-2.5">
                        <Dot color={colorVar(group.color)} />
                        {group.name}
                      </span>
                    }
                    meta={total ? `${done}/${total}` : null}
                  >
                    <IconButton
                      label={`Editar ${group.name}`}
                      icon={Pencil}
                      size="sm"
                      variant="quiet"
                      onClick={() =>
                        openEditor({ resource: "groups", row: group })
                      }
                    />
                  </CardHeader>
                  {own.length ? (
                    <ul className="divide-y divide-line">
                      {own.map((item) => {
                        const product = products.data!.find(
                          (row) => row.id === item.productId,
                        );
                        return (
                          <ItemRow
                            key={item.id}
                            item={item}
                            day={day}
                            source={recurring}
                            detail={
                              <>
                                {product?.name}
                                {product?.toBuy && (
                                  <span className="ml-1.5 inline-block rounded-full bg-(--c-amber)/25 px-2 py-px text-xs font-medium text-ink">
                                    comprar
                                  </span>
                                )}
                                {item.note && <p>{item.note}</p>}
                              </>
                            }
                          />
                        );
                      })}
                    </ul>
                  ) : (
                    <Empty>
                      {all.length
                        ? "Nenhum passo neste dia da semana."
                        : "Nenhum passo ainda."}
                    </Empty>
                  )}
                  <Button
                    size="sm"
                    icon={Plus}
                    className="mt-3"
                    onClick={() =>
                      openEditor({
                        resource: "items",
                        initial: {
                          kind: "care",
                          groupId: group.id,
                          startsOn: day,
                          weekdays: [1, 2, 3, 4, 5, 6, 7],
                          sort: all.length,
                        },
                      })
                    }
                  >
                    Passo
                  </Button>
                </Card>
              );
            })}
            <Card>
              <CardHeader title="Novo bloco" />
              <Empty
                action={
                  <>
                    <Suggestions
                      options={[
                        "Pele de manhã",
                        "Pele à noite",
                        "Cabelo",
                        "Barba",
                      ].filter(
                        (name) =>
                          !groups.data!.some((group) => group.name === name),
                      )}
                      onPick={(name) =>
                        add({
                          name,
                          color: nextColor(groups.data!),
                          sort: groups.data!.length,
                        })
                      }
                    />
                    <Button
                      size="sm"
                      icon={Plus}
                      onClick={() =>
                        openEditor({
                          resource: "groups",
                          initial: {
                            color: nextColor(groups.data!),
                            sort: groups.data!.length,
                          },
                        })
                      }
                    >
                      Outro bloco
                    </Button>
                  </>
                }
              >
                Um bloco junta os passos que você faz de uma vez.
              </Empty>
            </Card>
          </div>
          <EndedItems today={today} kinds={["care"]} />
        </>
      )}
    </Loaded>
  );
}

function Products() {
  const openEditor = useEditor();
  const query = useRows("products");
  const { edit } = useActions("products");
  return (
    <Loaded queries={[query]}>
      {() => (
        <Card>
          <CardHeader title="Produtos">
            <Button
              size="sm"
              variant="primary"
              icon={Plus}
              onClick={() => openEditor({ resource: "products" })}
            >
              Produto
            </Button>
          </CardHeader>
          {query.data!.length ? (
            <ul className="divide-y divide-line">
              {[...query.data!]
                .sort(
                  (a, b) =>
                    Number(b.toBuy) - Number(a.toBuy) ||
                    a.name.localeCompare(b.name),
                )
                .map((product) => (
                  <li
                    key={product.id}
                    className="flex items-center gap-2 py-2.5"
                  >
                    <span className="min-w-0 flex-1 break-words">
                      {product.name}
                      {product.note && (
                        <span className="block text-[13px] text-ink-3">
                          {product.note}
                        </span>
                      )}
                    </span>
                    <Button
                      size="sm"
                      icon={ShoppingBasket}
                      variant={product.toBuy ? "primary" : "soft"}
                      aria-pressed={product.toBuy}
                      onClick={() =>
                        void edit(product.id, { toBuy: !product.toBuy })
                      }
                    >
                      {product.toBuy ? "Para comprar" : "Tenho"}
                    </Button>
                    <IconButton
                      label={`Editar ${product.name}`}
                      icon={Pencil}
                      size="sm"
                      variant="quiet"
                      onClick={() =>
                        openEditor({ resource: "products", row: product })
                      }
                    />
                  </li>
                ))}
            </ul>
          ) : (
            <Empty>
              Cadastre o que você usa e marque quando estiver acabando. O aviso
              de comprar aparece no passo que usa o produto.
            </Empty>
          )}
        </Card>
      )}
    </Loaded>
  );
}
