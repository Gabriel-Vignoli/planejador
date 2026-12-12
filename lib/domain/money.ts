import { dayInMonth, endOfMonth, startOfMonth } from "@/lib/dates";
import type { Rows } from "@/lib/types";

type Bill = Rows["bills"];

export type BillDue = {
  bill: Bill;
  due: string;
  payment: Rows["billPayments"] | undefined;
  /** O que foi pago de fato, ou o previsto enquanto não foi. */
  amountCents: number;
};

export function billsInMonth(
  bills: Bill[],
  payments: Rows["billPayments"][],
  month: string,
): BillDue[] {
  const first = startOfMonth(month);
  const last = endOfMonth(month);
  return bills
    .filter(
      (bill) => bill.startsOn <= last && (!bill.endsOn || bill.endsOn >= first),
    )
    .map((bill) => {
      const payment = payments.find(
        (row) => row.billId === bill.id && row.month === first,
      );
      return {
        bill,
        due: dayInMonth(first, bill.dueDay),
        payment,
        amountCents: payment?.amountCents ?? bill.amountCents,
      };
    })
    .sort((a, b) => a.due.localeCompare(b.due));
}

const total = (rows: { amountCents: number }[]) =>
  rows.reduce((sum, row) => sum + row.amountCents, 0);

export function summarize(
  incomes: Rows["incomes"][],
  expenses: Rows["expenses"][],
  bills: BillDue[],
) {
  const income = total(incomes);
  const received = total(incomes.filter((row) => row.received));
  const spent = total(expenses);
  const billed = total(bills);
  const paid = total(bills.filter((row) => row.payment));
  return {
    income,
    received,
    spent,
    billed,
    paid,
    /** Sobra prevista: conta tudo que ainda vai entrar e vencer no período. */
    left: income - spent - billed,
  };
}

/** Gastos e contas somados por categoria, do maior para o menor. */
export function byCategory(
  categories: Rows["categories"][],
  expenses: Rows["expenses"][],
  bills: BillDue[],
) {
  const totals = new Map<string | null, number>();
  const add = (id: string | null, cents: number) => {
    const key = categories.some((category) => category.id === id) ? id : null;
    totals.set(key, (totals.get(key) ?? 0) + cents);
  };
  for (const row of expenses) add(row.categoryId, row.amountCents);
  for (const row of bills) add(row.bill.categoryId, row.amountCents);
  return [...totals]
    .map(([id, cents]) => {
      const category = categories.find((row) => row.id === id);
      return {
        id,
        name: category?.name ?? "Sem categoria",
        color: category?.color ?? "clay",
        budgetCents: category?.budgetCents ?? null,
        cents,
      };
    })
    .sort((a, b) => b.cents - a.cents);
}
