"use client";

import clsx from "clsx";
import { Copy, Pencil, Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { DateNav } from "@/components/date-nav";
import { RefChips, useEditor } from "@/components/editor/editor";
import { Loaded, WithDay } from "@/components/page";
import { Button, IconButton } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  Dot,
  Empty,
  Suggestions,
} from "@/components/ui/card";
import { Check, CheckRow } from "@/components/ui/check";
import { Input } from "@/components/ui/field";
import { Bar, StackedBar } from "@/components/ui/progress";
import { Segmented } from "@/components/ui/segmented";
import { toast } from "@/components/ui/toaster";
import { useActions, useRows } from "@/lib/client/data";
import { colorVar, nextColor } from "@/lib/colors";
import {
  addDays,
  addMonths,
  dayInMonth,
  dayMonthShort,
  endOfMonth,
  monthName,
  monthTitle,
  relativeDay,
  startOfMonth,
  weekOf,
  weekTitle,
} from "@/lib/dates";
import {
  billsInMonth,
  byCategory,
  summarize,
  type BillDue,
} from "@/lib/domain/money";
import { money, parseMoney, percent, plural } from "@/lib/format";
import type { Rows } from "@/lib/types";

type View = "month" | "week";
type DayProps = { day: string; today: string; setDay: (day: string) => void };

const columnClass = "flex min-w-0 flex-col gap-4";

export function MoneyPage() {
  return <WithDay>{(props) => <Money {...props} />}</WithDay>;
}

function Money({ day, today, setDay }: DayProps) {
  const [view, setView] = useState<View>("month");
  const month = startOfMonth(day);
  const week = weekOf(day);
  const [from, to] =
    view === "month" ? [month, endOfMonth(month)] : [week[0], week[6]];
  const period = { from, to };
  const isToday = today >= from && today <= to;
  // Fora do período de hoje, o lançamento novo já nasce no período aberto.
  const openDay = isToday ? today : from;
  const expenses = useRows("expenses", period);
  const incomes = useRows("incomes", period);
  const categories = useRows("categories");
  const bills = useRows("bills");
  const payments = useRows("billPayments", {
    from: startOfMonth(from),
    to: startOfMonth(to),
  });

  return (
    <div className="flex flex-col gap-4">
      <DateNav
        title={view === "month" ? monthTitle(day) : weekTitle(day)}
        unit={view === "month" ? "mês" : "semana"}
        isToday={isToday}
        onToday={() => setDay(today)}
        onStep={(step) =>
          setDay(
            view === "month" ? addMonths(day, step) : addDays(day, step * 7),
          )
        }
      >
        <Segmented
          label="Período"
          value={view}
          onChange={setView}
          options={[
            { value: "month", label: "Mês" },
            { value: "week", label: "Semana" },
          ]}
        />
      </DateNav>
      <Loaded queries={[expenses, incomes, categories, bills, payments]}>
        {() => {
          // A semana pode cair em dois meses: junta as contas dos dois.
          const months = [...new Set([startOfMonth(from), startOfMonth(to)])];
          const due = months
            .flatMap((first) =>
              billsInMonth(bills.data!, payments.data!, first),
            )
            .filter((row) => row.due >= from && row.due <= to);
          return (
            <>
              <Summary
                view={view}
                expenses={expenses.data!}
                incomes={incomes.data!}
                bills={due}
                categories={categories.data!}
              />
              <div className="grid items-start gap-4 lg:grid-cols-3">
                <div className={columnClass}>
                  <Spending
                    key={from}
                    initialDay={openDay}
                    today={today}
                    expenses={expenses.data!}
                    categories={categories.data!}
                  />
                  <Goals today={today} />
                </div>
                <div className={columnClass}>
                  <Bills rows={due} today={today} month={month} />
                  <WhereItWent
                    expenses={expenses.data!}
                    bills={due}
                    categories={categories.data!}
                    withBudget={view === "month"}
                  />
                </div>
                <div className={columnClass}>
                  <Incomes
                    rows={incomes.data!}
                    month={month}
                    canCopy={view === "month"}
                    initialDay={openDay}
                  />
                  <Accounts today={today} />
                </div>
              </div>
            </>
          );
        }}
      </Loaded>
    </div>
  );
}

function Summary({
  view,
  expenses,
  incomes,
  bills,
  categories,
}: {
  view: View;
  expenses: Rows["expenses"][];
  incomes: Rows["incomes"][];
  bills: BillDue[];
  categories: Rows["categories"][];
}) {
  const sum = summarize(incomes, expenses, bills);
  const parts = byCategory(categories, expenses, bills).map((row) => ({
    key: row.id ?? "none",
    label: row.name,
    value: row.cents,
    color: colorVar(row.color),
    display: money(row.cents),
  }));
  const stats = [
    {
      label: "Entradas",
      value: sum.income,
      note: `${money(sum.received)} recebido`,
    },
    { label: "Contas", value: sum.billed, note: `${money(sum.paid)} pago` },
    {
      label: "Gastos",
      value: sum.spent,
      note: plural(expenses.length, "lançamento", "lançamentos"),
    },
  ];
  return (
    <Card label="Resumo do período" className="p-5! sm:p-6!">
      <div className="grid items-center gap-6 lg:grid-cols-[auto_1fr] lg:gap-12">
        <div>
          <h2 className="text-sm text-ink-2">
            {sum.left >= 0 ? "Deve sobrar" : "Vai faltar"}{" "}
            {view === "month" ? "no mês" : "na semana"}
          </h2>
          <p
            className={clsx(
              "tabular mt-1 text-[44px] leading-none font-semibold tracking-[-0.02em] sm:text-[52px]",
              sum.left < 0 && "text-alert",
            )}
          >
            {money(Math.abs(sum.left))}
          </p>
          <p className="mt-1.5 max-w-60 text-[13px] text-ink-3">
            Conta tudo que ainda vai entrar e vencer.
          </p>
        </div>
        <div className="min-w-0">
          <dl className="grid grid-cols-3 gap-x-4 gap-y-3">
            {stats.map((stat) => (
              <div key={stat.label} className="min-w-0">
                <dt className="text-[13px] text-ink-3">{stat.label}</dt>
                <dd className="tabular mt-0.5 text-lg font-medium break-words">
                  {money(stat.value)}
                </dd>
                <dd className="tabular text-[13px] text-ink-3">{stat.note}</dd>
              </div>
            ))}
          </dl>
          {parts.length > 0 && (
            <div className="mt-5">
              <StackedBar
                parts={parts}
                total={sum.income}
                label="Gastos e contas por categoria, dentro do que entra"
              />
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

function Spending({
  initialDay,
  today,
  expenses,
  categories,
}: {
  initialDay: string;
  today: string;
  expenses: Rows["expenses"][];
  categories: Rows["categories"][];
}) {
  const openEditor = useEditor();
  const { add } = useActions("expenses");
  const addCategory = useActions("categories").add;
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  // Vazio segue o dia de hoje, inclusive depois da meia-noite com a tela aberta.
  const [chosenDay, setDay] = useState<string | null>(null);
  const day = chosenDay ?? initialDay;
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const rows = [...expenses].sort(
    (a, b) =>
      b.day.localeCompare(a.day) ||
      (b.createdAt ?? "~").localeCompare(a.createdAt ?? "~"),
  );
  const shown = all ? rows : rows.slice(0, 8);

  function submit(event: FormEvent) {
    event.preventDefault();
    const amountCents = parseMoney(amount);
    if (!amountCents || amountCents < 0)
      return toast({ title: "Use um valor como 35,90", tone: "error" });
    if (!day) return toast({ title: "Escolha o dia", tone: "error" });
    add({
      amountCents,
      description: description.trim() || null,
      day,
      categoryId,
    });
    setAmount("");
    setDescription("");
  }

  return (
    <Card>
      <CardHeader
        title="Gastos"
        meta={
          rows.length
            ? money(rows.reduce((sum, row) => sum + row.amountCents, 0))
            : null
        }
      />
      <form onSubmit={submit} className="flex flex-col gap-2.5">
        <div className="flex gap-2">
          <Input
            aria-label="Valor"
            placeholder="R$ 0,00"
            inputMode="decimal"
            autoComplete="off"
            value={amount}
            className="tabular w-28! shrink-0"
            onChange={(event) => setAmount(event.target.value)}
          />
          <Input
            aria-label="Com o quê"
            placeholder="Com o quê"
            value={description}
            maxLength={200}
            onChange={(event) => setDescription(event.target.value)}
          />
        </div>
        {(amount || description) && (
          <div className="flex animate-[fade_.2s] flex-col gap-2.5">
            <Input
              type="date"
              aria-label="Dia"
              value={day}
              onChange={(event) => setDay(event.target.value)}
            />
            <div role="group" aria-label="Categoria">
              <RefChips
                resource="categories"
                optional
                value={categoryId}
                onChange={setCategoryId}
              />
            </div>
            {!categories.length && (
              <Suggestions
                options={[
                  "Mercado",
                  "Transporte",
                  "Lazer",
                  "Estudos",
                  "Roupas",
                ]}
                onPick={(name) => {
                  const { ids } = addCategory({ name, color: nextColor([]) });
                  setCategoryId(ids[0]);
                }}
              />
            )}
          </div>
        )}
        <Button
          type="submit"
          variant="primary"
          className="h-11"
          disabled={!amount.trim()}
        >
          Adicionar gasto
        </Button>
      </form>
      {rows.length ? (
        <ul className="mt-3 divide-y divide-line">
          {shown.map((row) => {
            const category = categories.find((c) => c.id === row.categoryId);
            return (
              <li key={row.id}>
                <button
                  type="button"
                  onClick={() => openEditor({ resource: "expenses", row })}
                  className="-mx-2 flex min-h-12 w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-paper"
                >
                  <Dot color={colorVar(category?.color)} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">
                      {row.description ?? category?.name ?? "Gasto"}
                    </span>
                    <span className="block text-[13px] text-ink-3">
                      {relativeDay(row.day, today)}
                      {row.description && category && ` · ${category.name}`}
                    </span>
                  </span>
                  <span className="tabular shrink-0 font-medium">
                    {money(row.amountCents)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-ink-3">
          Nenhum gasto lançado neste período.
        </p>
      )}
      {rows.length > shown.length && (
        <Button size="sm" className="mt-2" onClick={() => setAll(true)}>
          Ver os {rows.length}
        </Button>
      )}
    </Card>
  );
}

function Bills({
  rows,
  today,
  month,
}: {
  rows: BillDue[];
  today: string;
  month: string;
}) {
  const openEditor = useEditor();
  const { add, remove } = useActions("billPayments");
  const paid = rows.filter((row) => row.payment).length;
  const total = rows.reduce((sum, row) => sum + row.amountCents, 0);

  return (
    <Card>
      <CardHeader
        title="Contas do mês"
        meta={rows.length ? `${paid}/${rows.length} · ${money(total)}` : null}
      >
        <IconButton
          label="Nova conta do mês"
          icon={Plus}
          size="sm"
          variant="primary"
          onClick={() =>
            openEditor({ resource: "bills", initial: { startsOn: month } })
          }
        />
      </CardHeader>
      {rows.length ? (
        <ul className="divide-y divide-line">
          {rows.map((row) => {
            const { bill, payment, due } = row;
            const late = !payment && due < today;
            return (
              <CheckRow
                key={`${bill.id} ${due}`}
                checked={!!payment}
                onChange={() =>
                  payment
                    ? void remove(payment.id)
                    : void add({
                        billId: bill.id,
                        month: startOfMonth(due),
                        paidOn: today,
                        amountCents: bill.amountCents,
                      })
                }
                title={bill.name}
                detail={
                  <span className={clsx(late && "font-medium text-alert")}>
                    {payment
                      ? `Paga em ${dayMonthShort(payment.paidOn)}`
                      : late
                        ? `Venceu em ${dayMonthShort(due)}`
                        : `Vence em ${dayMonthShort(due)}`}
                  </span>
                }
              >
                <span className="tabular pt-0.5 font-medium">
                  {money(row.amountCents)}
                </span>
                <IconButton
                  label={`Editar ${bill.name}`}
                  icon={Pencil}
                  size="sm"
                  variant="quiet"
                  className="-mt-0.5"
                  onClick={() => openEditor({ resource: "bills", row: bill })}
                />
              </CheckRow>
            );
          })}
        </ul>
      ) : (
        <Empty>
          O que se repete todo mês: academia, celular, assinaturas. Cadastre uma
          vez e só marque quando pagar.
        </Empty>
      )}
    </Card>
  );
}

function Incomes({
  rows,
  month,
  canCopy,
  initialDay,
}: {
  rows: Rows["incomes"][];
  month: string;
  canCopy: boolean;
  initialDay: string;
}) {
  const openEditor = useEditor();
  const { add, edit, remove } = useActions("incomes");
  const last = addMonths(month, -1);
  const { data: before = [] } = useRows("incomes", {
    from: last,
    to: endOfMonth(last),
  });
  const copies = before.filter((row) => row.day < month);

  function copy() {
    const { ids } = add(
      copies.map(({ day, description, amountCents }) => ({
        day: dayInMonth(month, Number(day.slice(8))),
        description,
        amountCents,
      })),
    );
    toast({
      title: plural(ids.length, "entrada copiada", "entradas copiadas"),
      action: {
        label: "Desfazer",
        run: () => ids.forEach((id) => void remove(id)),
      },
    });
  }

  return (
    <Card>
      <CardHeader
        title="Entradas"
        meta={
          rows.length
            ? money(rows.reduce((sum, row) => sum + row.amountCents, 0))
            : null
        }
      >
        <IconButton
          label="Nova entrada"
          icon={Plus}
          size="sm"
          variant="primary"
          onClick={() =>
            openEditor({ resource: "incomes", initial: { day: initialDay } })
          }
        />
      </CardHeader>
      {rows.length ? (
        <ul className="divide-y divide-line">
          {rows.map((row) => (
            <li key={row.id} className="flex items-center gap-3 py-2">
              <Check
                checked={row.received}
                onChange={() => void edit(row.id, { received: !row.received })}
                label={`Recebi ${row.description}`}
              />
              <button
                type="button"
                onClick={() => openEditor({ resource: "incomes", row })}
                className="-my-1 flex min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-1 text-left transition-colors hover:bg-paper"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{row.description}</span>
                  <span className="block text-[13px] text-ink-3">
                    {row.received ? "Recebido" : "Previsto"} em{" "}
                    {dayMonthShort(row.day)}
                  </span>
                </span>
                <span className="tabular font-medium">
                  {money(row.amountCents)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <Empty
          action={
            canCopy &&
            copies.length > 0 && (
              <Button size="sm" icon={Copy} onClick={copy}>
                Copiar de {monthName(last).toLowerCase()}
              </Button>
            )
          }
        >
          Lance o que vai entrar e marque quando cair.
        </Empty>
      )}
    </Card>
  );
}

function WhereItWent({
  expenses,
  bills,
  categories,
  withBudget,
}: {
  expenses: Rows["expenses"][];
  bills: BillDue[];
  categories: Rows["categories"][];
  withBudget: boolean;
}) {
  const openEditor = useEditor();
  const spent = byCategory(categories, expenses, bills);
  const total = spent.reduce((sum, row) => sum + row.cents, 0);
  const unused = categories
    .filter((category) => !spent.some((row) => row.id === category.id))
    .map((category) => ({ ...category, cents: 0 }));
  const create = () =>
    openEditor({
      resource: "categories",
      initial: {
        color: nextColor(categories),
        sort: categories.length,
      },
    });
  return (
    <Card>
      <CardHeader title="Para onde foi" meta={total ? money(total) : null}>
        <IconButton
          label="Nova categoria"
          icon={Plus}
          size="sm"
          variant="primary"
          onClick={create}
        />
      </CardHeader>
      {spent.length + unused.length ? (
        <ul className="flex flex-col gap-1">
          {[...spent, ...unused].map((row) => {
            const limit = withBudget ? row.budgetCents : null;
            const over = limit !== null && row.cents > limit;
            const category = categories.find((c) => c.id === row.id);
            const content = (
              <>
                <span className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate">{row.name}</span>
                  <span className="tabular shrink-0 font-medium">
                    {money(row.cents)}
                    {limit !== null && (
                      <span className="font-normal text-ink-3">
                        {" "}
                        de {money(limit)}
                      </span>
                    )}
                  </span>
                </span>
                {/* Todas na mesma escala: a maior categoria enche a barra. */}
                <Bar
                  label={`${row.name}, comparado à maior categoria`}
                  value={row.cents / (spent[0]?.cents || 1)}
                  color={colorVar(row.color)}
                />
                {limit !== null && (
                  <span
                    className={clsx(
                      "mt-1 block text-[13px]",
                      over ? "font-medium text-alert" : "text-ink-3",
                    )}
                  >
                    {over
                      ? `Passou ${money(row.cents - limit)} do limite`
                      : `${percent(limit ? row.cents / limit : 0)} do limite`}
                  </span>
                )}
              </>
            );
            return (
              <li key={row.id ?? "none"}>
                {category ? (
                  <button
                    type="button"
                    aria-label={`Editar ${row.name}, ${money(row.cents)}`}
                    onClick={() =>
                      openEditor({ resource: "categories", row: category })
                    }
                    className="-mx-2 block w-[calc(100%+1rem)] rounded-xl p-2 text-left transition-colors hover:bg-paper"
                  >
                    {content}
                  </button>
                ) : (
                  <div className="py-2">{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty>
          Com categorias nos gastos, aqui aparece para onde o dinheiro vai. Dá
          para pôr um limite por mês em cada uma.
        </Empty>
      )}
    </Card>
  );
}

function Accounts({ today }: { today: string }) {
  const openEditor = useEditor();
  const { data = [] } = useRows("accounts");
  const { add } = useActions("accounts");
  return (
    <Card>
      <CardHeader
        title="Onde está"
        meta={
          data.length
            ? money(data.reduce((sum, row) => sum + row.balanceCents, 0))
            : null
        }
      >
        <IconButton
          label="Nova conta ou reserva"
          icon={Plus}
          size="sm"
          variant="primary"
          onClick={() =>
            openEditor({
              resource: "accounts",
              initial: { updatedOn: today, sort: data.length },
            })
          }
        />
      </CardHeader>
      {data.length ? (
        <ul className="divide-y divide-line">
          {data.map((row) => (
            <li key={row.id}>
              <button
                type="button"
                onClick={() =>
                  openEditor({
                    resource: "accounts",
                    row: { ...row, updatedOn: today },
                  })
                }
                className="-mx-2 flex min-h-12 w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-paper"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{row.name}</span>
                  <span className="block text-[13px] text-ink-3">
                    Conferido em {dayMonthShort(row.updatedOn)}
                  </span>
                </span>
                <span
                  className={clsx(
                    "tabular font-medium",
                    row.balanceCents < 0 && "text-alert",
                  )}
                >
                  {money(row.balanceCents)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <Empty
          action={
            <Suggestions
              options={["Conta do banco", "Reserva", "Dinheiro vivo"]}
              onPick={(name) => add({ name, updatedOn: today })}
            />
          }
        >
          Quanto você tem em cada lugar. O saldo é você quem confere e atualiza.
        </Empty>
      )}
    </Card>
  );
}

function Goals({ today }: { today: string }) {
  const openEditor = useEditor();
  const { data = [] } = useRows("goals");
  return (
    <Card>
      <CardHeader title="Metas">
        <IconButton
          label="Nova meta"
          icon={Plus}
          size="sm"
          variant="primary"
          onClick={() => openEditor({ resource: "goals" })}
        />
      </CardHeader>
      {data.length ? (
        <ul className="flex flex-col gap-1">
          {data.map((goal) => {
            const value = goal.savedCents / goal.targetCents;
            const missing = goal.targetCents - goal.savedCents;
            return (
              <li key={goal.id}>
                <button
                  type="button"
                  onClick={() => openEditor({ resource: "goals", row: goal })}
                  className="-mx-2 block w-[calc(100%+1rem)] rounded-xl p-2 text-left transition-colors hover:bg-paper"
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 break-words">{goal.name}</span>
                    <span className="tabular font-medium">
                      {percent(value)}
                    </span>
                  </span>
                  <span className="my-2 block">
                    <Bar
                      label={goal.name}
                      value={value}
                      color={colorVar("moss")}
                    />
                  </span>
                  <span className="tabular block text-[13px] text-ink-3">
                    {money(goal.savedCents)} de {money(goal.targetCents)}
                    {missing > 0 && goal.dueOn && goal.dueOn > today
                      ? `. Guardando ${money(perMonth(missing, today, goal.dueOn))} por mês, chega em ${dayMonthShort(goal.dueOn)}`
                      : missing <= 0 && ". Meta batida"}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty>
          Dê nome e valor ao que você está juntando. Com data, a conta de quanto
          guardar por mês aparece sozinha.
        </Empty>
      )}
    </Card>
  );
}

/** Quanto guardar por mês, arredondado para cima em reais inteiros. */
function perMonth(missing: number, today: string, due: string) {
  const months =
    (Number(due.slice(0, 4)) - Number(today.slice(0, 4))) * 12 +
    Number(due.slice(5, 7)) -
    Number(today.slice(5, 7));
  return Math.ceil(missing / Math.max(1, months) / 100) * 100;
}
