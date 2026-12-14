import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import { z } from "zod";
import { COLOR_NAMES } from "@/lib/colors";
import * as s from "@/lib/db/schema";
import { MAX_STROKES } from "@/lib/domain/drawing";

// Lista fechada do que a API aceita ler e gravar. Nenhum esquema tem default:
// no PATCH, um default viraria uma alteração que ninguém pediu.

const day = z.iso.date();
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const title = z.string().trim().min(1).max(200);
const note = z.string().trim().max(2000).nullable();
const cents = z.int().min(0).max(1_000_000_000);
const ref = z.uuid().nullable();
const color = z.enum(COLOR_NAMES);
const sort = z.int().min(-1_000_000).max(1_000_000);
const weekdays = z
  .array(z.int().min(1).max(7))
  .min(1)
  .max(7)
  .transform((days) => [...new Set(days)].sort());

type ResourceTable = PgTable & { id: PgColumn; userId: PgColumn };

type Resource = {
  table: ResourceTable;
  schema: z.ZodObject;
  /** Colunas do filtro de período: basta uma delas cair nele. */
  range?: PgColumn[];
  /** Linhas com esta coluna vazia entram em qualquer período (pendências). */
  open?: PgColumn;
  /** Colunas da chave natural: gravar de novo atualiza em vez de duplicar. */
  upsert?: PgColumn[];
  /** Campos que apontam para outro recurso, que precisa ser do mesmo dono. */
  refs?: Record<string, ResourceTable>;
  order: PgColumn[];
};

export const resources = {
  items: {
    table: s.items,
    schema: z.strictObject({
      kind: z.enum(["routine", "tracker", "habit", "quit", "care"]),
      title,
      note: note.optional(),
      time: time.nullable().optional(),
      weekdays: weekdays.optional(),
      cue: note.optional(),
      swap: note.optional(),
      groupId: ref.optional(),
      productId: ref.optional(),
      startsOn: day,
      endsOn: day.nullable().optional(),
      sort: sort.optional(),
    }),
    refs: { groupId: s.groups, productId: s.products },
    order: [s.items.sort, s.items.createdAt],
  },
  checks: {
    table: s.checks,
    schema: z.strictObject({
      itemId: z.uuid(),
      day,
      status: z.enum(["done", "skip"]),
    }),
    range: [s.checks.day],
    upsert: [s.checks.itemId, s.checks.day],
    refs: { itemId: s.items },
    order: [s.checks.day],
  },
  slips: {
    table: s.slips,
    schema: z.strictObject({ itemId: z.uuid(), day, note: note.optional() }),
    refs: { itemId: s.items },
    order: [s.slips.day, s.slips.createdAt],
  },
  dayLogs: {
    table: s.dayLogs,
    schema: z.strictObject({
      day,
      label: z.string().trim().max(60).nullable().optional(),
      note: note.optional(),
      water: z.int().min(0).max(40).optional(),
      mood: z.int().min(1).max(5).nullable().optional(),
      energy: z.int().min(1).max(5).nullable().optional(),
      sleepMinutes: z.int().min(0).max(1440).nullable().optional(),
      weightGrams: z.int().min(1000).max(400_000).nullable().optional(),
    }),
    range: [s.dayLogs.day],
    upsert: [s.dayLogs.userId, s.dayLogs.day],
    order: [s.dayLogs.day],
  },
  tasks: {
    table: s.tasks,
    schema: z.strictObject({
      title,
      note: note.optional(),
      area: z.enum(["work", "study", "personal"]).optional(),
      priority: z.int().min(0).max(3).optional(),
      day: day.nullable().optional(),
      time: time.nullable().optional(),
      doneOn: day.nullable().optional(),
      sort: sort.optional(),
    }),
    range: [s.tasks.day, s.tasks.doneOn],
    open: s.tasks.doneOn,
    order: [s.tasks.sort, s.tasks.createdAt],
  },
  events: {
    table: s.events,
    schema: z.strictObject({
      title,
      note: note.optional(),
      day,
      time: time.nullable().optional(),
      color: color.optional(),
      highlight: z.boolean().optional(),
    }),
    range: [s.events.day],
    order: [s.events.day, s.events.time],
  },
  reminders: {
    table: s.reminders,
    schema: z.strictObject({
      title,
      day: day.nullable().optional(),
      doneOn: day.nullable().optional(),
    }),
    range: [s.reminders.doneOn],
    open: s.reminders.doneOn,
    order: [s.reminders.day, s.reminders.createdAt],
  },
  lists: {
    table: s.lists,
    schema: z.strictObject({ name: title, day: day.nullable().optional() }),
    order: [s.lists.createdAt],
  },
  listItems: {
    table: s.listItems,
    schema: z.strictObject({
      listId: z.uuid(),
      name: title,
      quantity: z.string().trim().max(40).nullable().optional(),
      done: z.boolean().optional(),
    }),
    refs: { listId: s.lists },
    order: [s.listItems.createdAt],
  },
  meals: {
    table: s.meals,
    schema: z.strictObject({
      day,
      slot: z.enum(["breakfast", "lunch", "snack", "dinner"]),
      title,
      note: note.optional(),
      eaten: z.boolean().optional(),
    }),
    range: [s.meals.day],
    order: [s.meals.day, s.meals.createdAt, s.meals.id],
  },
  groups: {
    table: s.groups,
    schema: z.strictObject({
      name: title,
      color: color.optional(),
      sort: sort.optional(),
    }),
    order: [s.groups.sort, s.groups.createdAt],
  },
  products: {
    table: s.products,
    schema: z.strictObject({
      name: title,
      note: note.optional(),
      toBuy: z.boolean().optional(),
    }),
    order: [s.products.name],
  },
  workoutTypes: {
    table: s.workoutTypes,
    schema: z.strictObject({ name: title, color: color.optional() }),
    order: [s.workoutTypes.createdAt],
  },
  workouts: {
    table: s.workouts,
    schema: z.strictObject({
      day,
      typeId: ref.optional(),
      title: z.string().trim().max(200).nullable().optional(),
      time: time.nullable().optional(),
      minutes: z.int().min(0).max(1440).nullable().optional(),
      distanceMeters: z.int().min(0).max(1_000_000).nullable().optional(),
      note: note.optional(),
      done: z.boolean().optional(),
    }),
    range: [s.workouts.day],
    refs: { typeId: s.workoutTypes },
    order: [
      s.workouts.day,
      s.workouts.time,
      s.workouts.createdAt,
      s.workouts.id,
    ],
  },
  exercises: {
    table: s.exercises,
    schema: z.strictObject({
      workoutId: z.uuid(),
      name: title,
      sets: z.int().min(0).max(100).nullable().optional(),
      reps: z.int().min(0).max(1000).nullable().optional(),
      weightGrams: z.int().min(0).max(1_000_000).nullable().optional(),
      sort: sort.optional(),
    }),
    refs: { workoutId: s.workouts },
    order: [s.exercises.sort, s.exercises.createdAt],
  },
  notes: {
    table: s.notes,
    schema: z.strictObject({
      title: z.string().max(200).optional(),
      content: z.record(z.string(), z.unknown()).nullable().optional(),
      excerpt: z.string().max(200).optional(),
      drawing: z
        .array(
          z.strictObject({
            tool: z.enum(["pencil", "marker"]),
            color: z.string().max(32),
            size: z.number().min(1).max(64),
            points: z
              .array(z.tuple([z.number(), z.number(), z.number()]))
              .max(5000),
          }),
        )
        .max(MAX_STROKES)
        .optional(),
      updatedAt: z.iso
        .datetime()
        .transform((value) => new Date(value))
        .optional(),
    }),
    order: [s.notes.createdAt],
  },
  categories: {
    table: s.categories,
    schema: z.strictObject({
      name: title,
      color: color.optional(),
      budgetCents: cents.nullable().optional(),
      sort: sort.optional(),
    }),
    order: [s.categories.sort, s.categories.createdAt],
  },
  expenses: {
    table: s.expenses,
    schema: z.strictObject({
      day,
      amountCents: cents.min(1),
      description: z.string().trim().max(200).nullable().optional(),
      categoryId: ref.optional(),
    }),
    range: [s.expenses.day],
    refs: { categoryId: s.categories },
    order: [s.expenses.day, s.expenses.createdAt],
  },
  bills: {
    table: s.bills,
    schema: z.strictObject({
      name: title,
      amountCents: cents.min(1),
      dueDay: z.int().min(1).max(31),
      categoryId: ref.optional(),
      startsOn: day,
      endsOn: day.nullable().optional(),
    }),
    refs: { categoryId: s.categories },
    order: [s.bills.dueDay, s.bills.createdAt],
  },
  billPayments: {
    table: s.billPayments,
    schema: z.strictObject({
      billId: z.uuid(),
      month: day.refine((value) => value.endsWith("-01")),
      paidOn: day,
      amountCents: cents,
    }),
    range: [s.billPayments.month],
    upsert: [s.billPayments.billId, s.billPayments.month],
    refs: { billId: s.bills },
    order: [s.billPayments.month],
  },
  incomes: {
    table: s.incomes,
    schema: z.strictObject({
      day,
      description: title,
      amountCents: cents.min(1),
      received: z.boolean().optional(),
    }),
    range: [s.incomes.day],
    order: [s.incomes.day, s.incomes.createdAt],
  },
  accounts: {
    table: s.accounts,
    schema: z.strictObject({
      name: title,
      balanceCents: z.int().min(-1_000_000_000).max(1_000_000_000).optional(),
      updatedOn: day,
      sort: sort.optional(),
    }),
    order: [s.accounts.sort, s.accounts.createdAt],
  },
  goals: {
    table: s.goals,
    schema: z.strictObject({
      name: title,
      targetCents: cents.min(1),
      savedCents: cents.optional(),
      dueOn: day.nullable().optional(),
    }),
    order: [s.goals.createdAt],
  },
  rules: {
    table: s.rules,
    schema: z.strictObject({
      title,
      note: note.optional(),
      sort: sort.optional(),
    }),
    order: [s.rules.sort, s.rules.createdAt],
  },
} satisfies Record<string, Resource>;

export type ResourceName = keyof typeof resources;
export const resourceNames = Object.keys(resources) as ResourceName[];

export function getResource(name: string): Resource | null {
  return Object.hasOwn(resources, name)
    ? (resources as Record<string, Resource>)[name]
    : null;
}
