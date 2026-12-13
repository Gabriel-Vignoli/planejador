// Conta e dados fictícios para desenvolver e testar. Só roda no banco local.
import { config } from "dotenv";
import { drizzle } from "drizzle-orm/node-postgres";
import { Client } from "pg";
import { hashPassword } from "../lib/auth/password";
import {
  addDays,
  localDay,
  startOfMonth,
  startOfWeek,
  weekday,
} from "../lib/dates";
import type { Db } from "../lib/db";
import { users } from "../lib/db/schema";
import { create } from "../lib/store";

config({ path: ".env.local", quiet: true });
const url = process.env.DATABASE_URL ?? "";
if (!/@(127\.0\.0\.1|localhost)[:/]/.test(url)) {
  console.error("Este script apaga tudo e só aceita um banco local.");
  process.exit(1);
}
const client = new Client({ connectionString: url });
await client.connect();
const db = drizzle(client) as unknown as Db;

await db.delete(users);
const [user] = await db
  .insert(users)
  .values({
    email: "dev@planejador.local",
    name: "Dev",
    passwordHash: await hashPassword("planejador-dev"),
  })
  .returning();
const add = (resource: string, rows: object | object[]) =>
  create(db, user.id, resource, rows);

const today = localDay();
const monday = startOfWeek(today);
const start = addDays(monday, -35);
const month = startOfMonth(today);
const [week, weekend] = [
  [1, 2, 3, 4, 5],
  [6, 7],
];

const groups = await add("groups", [
  { name: "Pele de manhã", color: "amber", sort: 1 },
  { name: "Pele à noite", color: "rose", sort: 2 },
]);
const products = await add("products", [
  { name: "Gel de limpeza", toBuy: true },
  { name: "Protetor FPS 50", note: "Passar de novo ao meio-dia" },
]);
const items = await add(
  "items",
  [
    ["06:30", "Acordar, arrumar a cama e beber água", week],
    ["07:00", "Café da manhã", [...week, ...weekend]],
    ["08:00", "Trabalho", week],
    ["12:00", "Almoço", [...week, ...weekend]],
    ["17:30", "Academia", [1, 2, 4, 5]],
    ["19:30", "Aula", week],
    ["22:45", "Separar as coisas de amanhã e dormir", [...week, ...weekend]],
  ].map(([time, title, weekdays], sort) => ({
    kind: "routine",
    time,
    title,
    weekdays,
    sort,
    startsOn: start,
  })),
);
const habits = await add("items", [
  {
    kind: "habit",
    title: "Ler 10 páginas",
    cue: "Depois do jantar, na cama",
    startsOn: start,
  },
  {
    kind: "habit",
    title: "Estudar inglês",
    cue: "No ônibus",
    weekdays: week,
    startsOn: start,
  },
  { kind: "habit", title: "Caminhar 20 minutos", startsOn: start },
]);
const others = await add("items", [
  { kind: "tracker", title: "Creatina", startsOn: start },
  {
    kind: "tracker",
    title: "Vitamina D",
    note: "Com o almoço",
    startsOn: start,
  },
  {
    kind: "care",
    title: "Lavar o rosto",
    groupId: groups[0].id,
    productId: products[0].id,
    startsOn: start,
  },
  {
    kind: "care",
    title: "Protetor solar",
    groupId: groups[0].id,
    productId: products[1].id,
    startsOn: start,
  },
  {
    kind: "care",
    title: "Lavar o rosto",
    groupId: groups[1].id,
    productId: products[0].id,
    startsOn: start,
  },
]);
const quits = await add("items", [
  {
    kind: "quit",
    title: "Celular na cama",
    cue: "Antes de dormir",
    swap: "Deixar o celular na sala",
    startsOn: start,
  },
  {
    kind: "quit",
    title: "Refrigerante durante a semana",
    swap: "Água com gás",
    startsOn: addDays(start, 14),
  },
]);
await add("slips", [
  { itemId: quits[0].id, day: addDays(today, -19), note: "Fiquei vendo vídeo" },
  { itemId: quits[0].id, day: addDays(today, -6) },
]);

// Marcações variadas, mas sempre iguais a cada execução. O dia de hoje usa uma posição
// fixa: os testes contam com os mesmos itens marcados em qualquer dia da semana.
const TODAY_POSITION = 40;
const checks = [];
for (const [index, item] of [...items, ...habits, ...others].entries())
  for (let day = start, n = 0; day <= today; day = addDays(day, 1), n++)
    if (
      (item.weekdays as number[]).includes(weekday(day)) &&
      ((day === today ? TODAY_POSITION : n) * 7 + index * 5) % 11 >
        (day === today ? 6 : 2)
    )
      checks.push({ itemId: item.id, day, status: "done" });
for (let i = 0; i < checks.length; i += 300)
  await add("checks", checks.slice(i, i + 300));
await add("dayLogs", [
  {
    day: today,
    water: 3,
    mood: 4,
    energy: 3,
    sleepMinutes: 435,
    label: "Dia de prova",
    weightGrams: 71200,
  },
  { day: addDays(today, -7), water: 8, mood: 3, weightGrams: 71800 },
  { day: addDays(today, -14), water: 7, mood: 5, weightGrams: 72300 },
]);

await add("tasks", [
  {
    title: "Entregar o trabalho de banco de dados",
    area: "study",
    priority: 3,
    day: today,
    time: "19:00",
  },
  {
    title: "Responder o cliente sobre o orçamento",
    area: "work",
    priority: 2,
    day: today,
  },
  {
    title: "Comprar presente",
    area: "personal",
    priority: 1,
    day: today,
    doneOn: today,
  },
  { title: "Renovar a carteirinha", area: "personal", day: addDays(today, -3) },
  {
    title: "Revisar o relatório",
    area: "work",
    priority: 2,
    day: addDays(today, 2),
  },
  { title: "Pesquisar curso de inglês", area: "study" },
]);
await add("events", [
  { title: "Dentista", day: addDays(today, 2), time: "14:30", color: "teal" },
  {
    title: "Aniversário da avó",
    day: addDays(today, 5),
    color: "rose",
    highlight: true,
  },
  {
    title: "Início das férias",
    day: addDays(month, 19),
    color: "amber",
    highlight: true,
  },
]);
await add("reminders", [{ title: "Pagar o boleto da faculdade", day: today }]);

const lists = await add("lists", [
  { name: "Mercado da semana", day: addDays(today, 1) },
  { name: "Farmácia" },
]);
await add("listItems", [
  { listId: lists[0].id, name: "Arroz", quantity: "5 kg" },
  { listId: lists[0].id, name: "Frango", quantity: "2 kg" },
  { listId: lists[0].id, name: "Banana", quantity: "1 dúzia", done: true },
]);
await add(
  "meals",
  [0, 1, 2, 3, 4, 5, 6].flatMap((n) => {
    const day = addDays(monday, n);
    return [
      {
        day,
        slot: "breakfast",
        title: "Ovos mexidos e pão",
        eaten: day < today,
      },
      {
        day,
        slot: "lunch",
        title: n % 2 ? "Macarrão com carne" : "Arroz, feijão e frango",
        eaten: day < today,
      },
    ];
  }),
);

const types = await add("workoutTypes", [
  { name: "Musculação", color: "moss" },
  { name: "Corrida", color: "slate" },
  { name: "Bicicleta", color: "amber" },
]);
const workouts = await add(
  "workouts",
  [-21, -19, -17, -14, -12, -10, -8, -7, -5, -3, 0, 1, 3].map((n, i) => {
    const day = addDays(monday, n);
    const run = i % 3 === 2;
    return {
      day,
      typeId: types[run ? 1 : i % 5 === 3 ? 2 : 0].id,
      title: run ? null : i % 2 ? "Costas e bíceps" : "Peito e tríceps",
      time: "17:30",
      minutes: run ? 30 : 60,
      distanceMeters: run ? 5200 : null,
      done: day <= today,
    };
  }),
);
await add(
  "exercises",
  workouts
    .filter((_, i) => i % 3 !== 2)
    .flatMap((workout, i) => [
      {
        workoutId: workout.id,
        name: "Supino reto",
        sets: 4,
        reps: 10,
        weightGrams: 40000 + i * 1000,
        sort: 1,
      },
      {
        workoutId: workout.id,
        name: "Tríceps corda",
        sets: 3,
        reps: 12,
        weightGrams: 20000,
        sort: 2,
      },
    ]),
);

const categories = await add("categories", [
  { name: "Mercado", color: "moss", budgetCents: 40000, sort: 1 },
  { name: "Transporte", color: "slate", sort: 2 },
  { name: "Lazer", color: "amber", budgetCents: 15000, sort: 3 },
  { name: "Assinaturas", color: "plum", sort: 4 },
]);
await add("expenses", [
  {
    day: month,
    amountCents: 18740,
    description: "Compra do mês",
    categoryId: categories[0].id,
  },
  {
    day: addDays(month, 4),
    amountCents: 5500,
    description: "Gasolina",
    categoryId: categories[1].id,
  },
  {
    day: today,
    amountCents: 3890,
    description: "Cinema",
    categoryId: categories[2].id,
  },
  { day: today, amountCents: 1250 },
]);
const bills = await add("bills", [
  { name: "Academia", amountCents: 9990, dueDay: 5, startsOn: start },
  {
    name: "Celular",
    amountCents: 4500,
    dueDay: 15,
    categoryId: categories[3].id,
    startsOn: start,
  },
  {
    name: "Música",
    amountCents: 2390,
    dueDay: 28,
    categoryId: categories[3].id,
    startsOn: start,
  },
]);
await add("billPayments", {
  billId: bills[0].id,
  month,
  paidOn: addDays(month, 4),
  amountCents: 9990,
});
await add("incomes", [
  {
    day: addDays(month, 4),
    description: "Salário",
    amountCents: 120000,
    received: true,
  },
  {
    day: addDays(month, 19),
    description: "Trabalho extra",
    amountCents: 30000,
  },
]);
await add("accounts", [
  { name: "Conta", balanceCents: 64210, updatedOn: today, sort: 1 },
  {
    name: "Reserva",
    balanceCents: 350000,
    updatedOn: addDays(today, -12),
    sort: 2,
  },
]);
await add("goals", [
  {
    name: "Notebook novo",
    targetCents: 500000,
    savedCents: 185000,
    dueOn: addDays(today, 200),
  },
]);
await add("rules", [
  {
    title: "Nunca falhar dois dias seguidos",
    note: "Um dia é acidente, dois é o começo de outro hábito.",
    sort: 1,
  },
  { title: "Celular fora do quarto depois das 22h30", sort: 2 },
]);
await add("notes", [
  { title: "Ideias de projeto", excerpt: "Anotações soltas do dia a dia" },
]);
await client.end();
console.log("Pronto: dev@planejador.local / planejador-dev");
