import { describe, expect, test } from "vitest";
import * as dates from "@/lib/dates";
import { batches, copiesTo } from "@/lib/domain/copy";
import {
  cleanDays,
  dayProgress,
  indexChecks,
  isScheduled,
  itemProgress,
  streak,
} from "@/lib/domain/day";
import { billsInMonth, byCategory, summarize } from "@/lib/domain/money";
import { lastLoad, weekStreak } from "@/lib/domain/training";
import { duration, money, parseHours, parseMoney } from "@/lib/format";
import type { Check, Item, Rows, Task, Workout } from "@/lib/types";

const everyDay = [1, 2, 3, 4, 5, 6, 7];
const item = (patch: Partial<Item> = {}) =>
  ({
    id: "i",
    kind: "habit",
    startsOn: "2026-12-01",
    endsOn: null,
    weekdays: everyDay,
    ...patch,
  }) as Item;
const checks = (days: string[], status: Check["status"] = "done", id = "i") =>
  days.map((day) => ({ itemId: id, day, status }) as Check);

describe("datas", () => {
  test("semana começa na segunda", () => {
    expect(dates.weekday("2026-12-12")).toBe(6);
    expect(dates.weekOf("2026-12-13")[0]).toBe("2026-12-07");
    expect(dates.weekOf("2026-12-13")[6]).toBe("2026-12-13");
  });
  test("grade do mês tem semanas completas", () => {
    const grid = dates.monthGrid("2026-12-12");
    expect(grid[0]).toBe("2026-11-30");
    expect(grid.at(-1)).toBe("2027-01-03");
    expect(grid.length % 7).toBe(0);
  });
  test("dia 31 cai no último dia dos meses curtos", () => {
    expect(dates.dayInMonth("2027-02-01", 31)).toBe("2027-02-28");
    expect(dates.dayInMonth("2028-02-01", 30)).toBe("2028-02-29");
  });
  test("virada de ano", () => {
    expect(dates.addMonths("2026-12-31", 1)).toBe("2027-01-01");
    expect(dates.addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
  test("recusa dia que não existe", () => {
    expect(dates.isDay("2026-02-30")).toBe(false);
    expect(dates.isDay("abc")).toBe(false);
    expect(dates.isDay("2026-12-12")).toBe(true);
  });
});

describe("dinheiro em texto", () => {
  test.each([
    ["35", 3500],
    ["35,9", 3590],
    ["1.234,56", 123456],
    ["1234.56", 123456],
    ["1.500", 150000],
    ["R$ 10,00", 1000],
    ["19,99", 1999],
  ])("%s", (text, cents) => expect(parseMoney(text)).toBe(cents));
  test.each(["", "abc", "1,2,3"])("recusa %j", (text) =>
    expect(parseMoney(text)).toBeNull(),
  );
  test("mostra centavos só quando existem", () => {
    expect(money(123400).replace(/\s/g, " ")).toBe("R$ 1.234");
    expect(money(123450).replace(/\s/g, " ")).toBe("R$ 1.234,50");
  });
  test("duração", () => {
    expect([45, 60, 95].map(duration)).toEqual(["45 min", "1h", "1h35"]);
  });
});

test.each([
  ["7", 420],
  ["7,5", 450],
  ["7h30", 450],
  ["7:05", 425],
  ["8h", 480],
  ["7h75", null],
  ["25", null],
  ["sete", null],
])("horas em texto: %s", (text, minutes) =>
  expect(parseHours(text)).toBe(minutes),
);

describe("dia", () => {
  test("respeita dias da semana, início e fim", () => {
    const weekdaysOnly = item({ weekdays: [1, 2, 3, 4, 5] });
    expect(isScheduled(weekdaysOnly, "2026-12-11")).toBe(true);
    expect(isScheduled(weekdaysOnly, "2026-12-12")).toBe(false);
    expect(isScheduled(item(), "2026-11-30")).toBe(false);
    expect(isScheduled(item({ endsOn: "2026-12-05" }), "2026-12-06")).toBe(
      false,
    );
  });
  test("item pulado sai da conta", () => {
    const items = [item(), item({ id: "j" })];
    const index = indexChecks(checks(["2026-12-02"], "skip", "j"));
    expect(itemProgress(items, index, "2026-12-02")).toEqual({
      done: 0,
      total: 1,
    });
  });
  test("hábito a largar não entra no progresso", () => {
    const progress = dayProgress(
      {
        items: [item({ kind: "quit" })],
        checks: new Map(),
        tasks: [],
        workouts: [],
      },
      "2026-12-02",
    );
    expect(Object.values(progress).every((part) => part.total === 0)).toBe(
      true,
    );
  });
  test("tarefa concluída depois fica em aberto no dia planejado", () => {
    const tasks = [{ day: "2026-12-01", doneOn: "2026-12-03" } as Task];
    const of = (day: string) =>
      dayProgress({ items: [], checks: new Map(), tasks, workouts: [] }, day)
        .tasks;
    expect(of("2026-12-01")).toEqual({ done: 0, total: 1 });
    expect(of("2026-12-02")).toEqual({ done: 0, total: 0 });
    expect(of("2026-12-03")).toEqual({ done: 1, total: 1 });
  });
});

describe("sequência", () => {
  const count = (rows: Check[], patch?: Partial<Item>) =>
    streak(item(patch), indexChecks(rows), "2026-12-05");
  test("hoje em aberto não quebra", () =>
    expect(count(checks(["2026-12-03", "2026-12-04"]))).toBe(2));
  test("dia perdido quebra", () =>
    expect(count(checks(["2026-12-02", "2026-12-04"]))).toBe(1));
  test("dia pulado não quebra nem soma", () =>
    expect(
      count([
        ...checks(["2026-12-03", "2026-12-05"]),
        ...checks(["2026-12-04"], "skip"),
      ]),
    ).toBe(2));
  test("dia fora da agenda não quebra", () =>
    // 2026-12-05 é sábado.
    expect(
      count(checks(["2026-12-03", "2026-12-04"]), {
        weekdays: [1, 2, 3, 4, 5],
      }),
    ).toBe(2));
});

describe("dias sem recaída", () => {
  const clean = (...days: string[]) =>
    cleanDays(
      { startsOn: "2026-12-01" },
      days.map((day) => ({ day })),
      "2026-12-12",
    );
  test("sem recaída conta desde o início", () =>
    expect(clean()).toEqual({ current: 11, best: 11 }));
  test("recaída zera e guarda o recorde", () =>
    expect(clean("2026-12-10")).toEqual({ current: 2, best: 9 }));
  test("recaída hoje", () =>
    expect(clean("2026-12-12")).toEqual({ current: 0, best: 11 }));
  test("começou hoje", () =>
    expect(cleanDays({ startsOn: "2026-12-12" }, [], "2026-12-12")).toEqual({
      current: 0,
      best: 0,
    }));
});

describe("mês de dinheiro", () => {
  const bill = {
    id: "b",
    name: "Internet",
    amountCents: 10000,
    dueDay: 31,
    categoryId: "casa",
    startsOn: "2026-11-15",
    endsOn: null,
  } as Rows["bills"];
  const payment = {
    billId: "b",
    month: "2026-12-01",
    amountCents: 9500,
  } as Rows["billPayments"];

  test("conta vale do mês em que começou até o que terminou", () => {
    expect(billsInMonth([bill], [], "2026-10-01")).toHaveLength(0);
    expect(billsInMonth([bill], [], "2026-11-01")[0].due).toBe("2026-11-30");
    const ended = { ...bill, endsOn: "2026-11-30" };
    expect(billsInMonth([ended], [], "2026-12-01")).toHaveLength(0);
  });
  test("pagamento usa o valor pago e só vale no mês dele", () => {
    expect(billsInMonth([bill], [payment], "2026-12-01")[0].amountCents).toBe(
      9500,
    );
    expect(
      billsInMonth([bill], [payment], "2027-01-01")[0].payment,
    ).toBeUndefined();
  });
  test("sobra, recebido e categorias", () => {
    const bills = billsInMonth([bill], [payment], "2026-12-01");
    const incomes = [
      { amountCents: 80000, received: true },
      { amountCents: 30000, received: false },
    ] as Rows["incomes"][];
    const expenses = [
      { amountCents: 5000, categoryId: null },
      { amountCents: 2000, categoryId: "casa" },
    ] as Rows["expenses"][];
    expect(summarize(incomes, expenses, bills)).toMatchObject({
      income: 110000,
      received: 80000,
      paid: 9500,
      left: 93500,
    });
    const categories = [
      { id: "casa", name: "Casa", color: "moss", budgetCents: null },
    ] as Rows["categories"][];
    expect(
      byCategory(categories, expenses, bills).map((row) => [
        row.name,
        row.cents,
      ]),
    ).toEqual([
      ["Casa", 11500],
      ["Sem categoria", 5000],
    ]);
  });
});

describe("treino", () => {
  const workout = (id: string, day: string, done = true) =>
    ({ id, day, done }) as Workout;
  test("semanas seguidas na meta", () => {
    const rows = [
      workout("a", "2026-11-24"),
      workout("b", "2026-11-25"),
      workout("c", "2026-12-01"),
      workout("d", "2026-12-03"),
      workout("e", "2026-12-08"),
    ];
    expect(weekStreak(rows, 2, "2026-12-09")).toBe(2);
    expect(weekStreak(rows, 1, "2026-12-09")).toBe(3);
    expect(weekStreak([], 2, "2026-12-09")).toBe(0);
  });
  test("última carga ignora o treino aberto e os não feitos", () => {
    const rows = [
      workout("a", "2026-12-01"),
      workout("b", "2026-12-03"),
      workout("c", "2026-12-05", false),
      workout("d", "2026-12-08", false),
    ];
    const exercises = rows.map((row, index) => ({
      workoutId: row.id,
      name: index === 1 ? "supino " : "Supino",
      weightGrams: index * 1000,
    })) as Rows["exercises"][];
    expect(lastLoad("Supino", rows[3], rows, exercises)?.workoutId).toBe("b");
  });
});

describe("copiar para outros dias", () => {
  const row = (id: string, day: string, title: string) => ({ id, day, title });
  const same = (a: { title: string }, b: { title: string }) =>
    a.title === b.title;
  const banana = row("1", "2026-12-14", "Banana");
  const bread = row("2", "2026-12-14", "Pão");

  test("cada registro vai para cada dia, na ordem", () => {
    expect(
      copiesTo([banana, bread], ["2026-12-15", "2026-12-16"], [], same).map(
        (copy) => `${copy.day} ${copy.from.title}`,
      ),
    ).toEqual([
      "2026-12-15 Banana",
      "2026-12-15 Pão",
      "2026-12-16 Banana",
      "2026-12-16 Pão",
    ]);
  });
  test("não repete o que o dia já tem, e mantém o que é diferente", () => {
    const existing = [banana, bread, row("3", "2026-12-15", "Banana")];
    expect(copiesTo([banana, bread], ["2026-12-15"], existing, same)).toEqual([
      { day: "2026-12-15", from: bread },
    ]);
  });
  test("iguais marcados em dias diferentes entram uma vez só", () => {
    const other = row("4", "2026-12-15", "Banana");
    expect(copiesTo([banana, other], ["2026-12-16"], [], same)).toHaveLength(1);
  });
  test("divide o que passa do limite da API", () => {
    const sizes = batches(Array.from({ length: 650 }, (_, i) => i)).map(
      (batch) => batch.length,
    );
    expect(sizes).toEqual([300, 300, 50]);
    expect(batches([])).toEqual([]);
  });
});
