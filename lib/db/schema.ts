import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

// Convenções: dinheiro em centavos, dias em "AAAA-MM-DD", horas em "HH:MM",
// dias da semana no padrão ISO (1 = segunda, 7 = domingo).

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const owner = () =>
  uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" });
const sort = () => integer("sort").notNull().default(0);

export const users = pgTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  waterGoal: integer("water_goal").notNull().default(8),
  workoutGoal: integer("workout_goal").notNull().default(4),
  createdAt: createdAt(),
});

export const sessions = pgTable(
  "sessions",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: owner(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const loginAttempts = pgTable(
  "login_attempts",
  {
    id: id(),
    key: text("key").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("login_attempts_key_idx").on(t.key, t.createdAt)],
);

/** Chaves para assistentes entrarem pelo MCP. Só o hash fica guardado. */
export const apiKeys = pgTable(
  "api_keys",
  {
    id: id(),
    userId: owner(),
    name: text("name").notNull(),
    keyHash: text("key_hash").notNull().unique(),
    /** Últimos caracteres, para reconhecer a chave na lista. */
    hint: text("hint").notNull(),
    canWrite: boolean("can_write").notNull().default(false),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("api_keys_user_idx").on(t.userId)],
);

export const groups = pgTable(
  "groups",
  {
    id: id(),
    userId: owner(),
    name: text("name").notNull(),
    color: text("color").notNull().default("rose"),
    sort: sort(),
    createdAt: createdAt(),
  },
  (t) => [index("groups_user_idx").on(t.userId)],
);

export const products = pgTable(
  "products",
  {
    id: id(),
    userId: owner(),
    name: text("name").notNull(),
    note: text("note"),
    toBuy: boolean("to_buy").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("products_user_idx").on(t.userId)],
);

/** Tudo que se repete nos dias da semana e pode ser marcado num dia. */
export const items = pgTable(
  "items",
  {
    id: id(),
    userId: owner(),
    kind: text("kind", {
      enum: ["routine", "tracker", "habit", "quit", "care"],
    }).notNull(),
    title: text("title").notNull(),
    note: text("note"),
    time: text("time"),
    weekdays: integer("weekdays")
      .array()
      .notNull()
      .default(sql`'{1,2,3,4,5,6,7}'`),
    /** Gatilho: quando ou por que o hábito acontece. */
    cue: text("cue"),
    /** O que fazer no lugar de um hábito ruim. */
    swap: text("swap"),
    groupId: uuid("group_id").references(() => groups.id, {
      onDelete: "cascade",
    }),
    productId: uuid("product_id").references(() => products.id, {
      onDelete: "set null",
    }),
    startsOn: date("starts_on").notNull(),
    endsOn: date("ends_on"),
    sort: sort(),
    createdAt: createdAt(),
  },
  (t) => [
    index("items_user_kind_idx").on(t.userId, t.kind),
    index("items_group_idx").on(t.groupId),
    index("items_product_idx").on(t.productId),
  ],
);

export const checks = pgTable(
  "checks",
  {
    id: id(),
    userId: owner(),
    itemId: uuid("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    day: date("day").notNull(),
    status: text("status", { enum: ["done", "skip"] }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    unique("checks_item_day_key").on(t.itemId, t.day),
    index("checks_user_day_idx").on(t.userId, t.day),
  ],
);

/** Recaídas de um hábito que a pessoa quer largar. */
export const slips = pgTable(
  "slips",
  {
    id: id(),
    userId: owner(),
    itemId: uuid("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    day: date("day").notNull(),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [
    index("slips_user_day_idx").on(t.userId, t.day),
    index("slips_item_idx").on(t.itemId),
  ],
);

export const dayLogs = pgTable(
  "day_logs",
  {
    id: id(),
    userId: owner(),
    day: date("day").notNull(),
    label: text("label"),
    note: text("note"),
    water: integer("water").notNull().default(0),
    mood: integer("mood"),
    energy: integer("energy"),
    sleepMinutes: integer("sleep_minutes"),
    weightGrams: integer("weight_grams"),
    createdAt: createdAt(),
  },
  (t) => [
    unique("day_logs_user_day_key").on(t.userId, t.day),
    check("day_logs_mood_check", sql`${t.mood} between 1 and 5`),
    check("day_logs_energy_check", sql`${t.energy} between 1 and 5`),
  ],
);

export const tasks = pgTable(
  "tasks",
  {
    id: id(),
    userId: owner(),
    title: text("title").notNull(),
    note: text("note"),
    area: text("area", { enum: ["work", "study", "personal"] })
      .notNull()
      .default("work"),
    priority: integer("priority").notNull().default(0),
    day: date("day"),
    time: text("time"),
    doneOn: date("done_on"),
    sort: sort(),
    createdAt: createdAt(),
  },
  (t) => [index("tasks_user_day_idx").on(t.userId, t.day)],
);

export const events = pgTable(
  "events",
  {
    id: id(),
    userId: owner(),
    title: text("title").notNull(),
    note: text("note"),
    day: date("day").notNull(),
    time: text("time"),
    color: text("color").notNull().default("amber"),
    highlight: boolean("highlight").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("events_user_day_idx").on(t.userId, t.day)],
);

export const reminders = pgTable(
  "reminders",
  {
    id: id(),
    userId: owner(),
    title: text("title").notNull(),
    day: date("day"),
    doneOn: date("done_on"),
    createdAt: createdAt(),
  },
  (t) => [index("reminders_user_idx").on(t.userId)],
);

export const lists = pgTable(
  "lists",
  {
    id: id(),
    userId: owner(),
    name: text("name").notNull(),
    day: date("day"),
    createdAt: createdAt(),
  },
  (t) => [index("lists_user_idx").on(t.userId)],
);

export const listItems = pgTable(
  "list_items",
  {
    id: id(),
    userId: owner(),
    listId: uuid("list_id")
      .notNull()
      .references(() => lists.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    quantity: text("quantity"),
    done: boolean("done").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    index("list_items_list_idx").on(t.listId),
    index("list_items_user_idx").on(t.userId),
  ],
);

export const meals = pgTable(
  "meals",
  {
    id: id(),
    userId: owner(),
    day: date("day").notNull(),
    slot: text("slot", {
      enum: ["breakfast", "lunch", "snack", "dinner"],
    }).notNull(),
    title: text("title").notNull(),
    note: text("note"),
    eaten: boolean("eaten").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("meals_user_day_idx").on(t.userId, t.day)],
);

export const workoutTypes = pgTable(
  "workout_types",
  {
    id: id(),
    userId: owner(),
    name: text("name").notNull(),
    color: text("color").notNull().default("moss"),
    createdAt: createdAt(),
  },
  (t) => [index("workout_types_user_idx").on(t.userId)],
);

export const workouts = pgTable(
  "workouts",
  {
    id: id(),
    userId: owner(),
    day: date("day").notNull(),
    typeId: uuid("type_id").references(() => workoutTypes.id, {
      onDelete: "set null",
    }),
    title: text("title"),
    time: text("time"),
    minutes: integer("minutes"),
    distanceMeters: integer("distance_meters"),
    note: text("note"),
    done: boolean("done").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    index("workouts_user_day_idx").on(t.userId, t.day),
    index("workouts_type_idx").on(t.typeId),
  ],
);

export const exercises = pgTable(
  "exercises",
  {
    id: id(),
    userId: owner(),
    workoutId: uuid("workout_id")
      .notNull()
      .references(() => workouts.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    sets: integer("sets"),
    reps: integer("reps"),
    weightGrams: integer("weight_grams"),
    sort: sort(),
    createdAt: createdAt(),
  },
  (t) => [
    index("exercises_workout_idx").on(t.workoutId),
    index("exercises_user_idx").on(t.userId),
  ],
);

export type Stroke = {
  tool: "pencil" | "marker";
  color: string;
  size: number;
  points: [number, number, number][];
};

export const notes = pgTable(
  "notes",
  {
    id: id(),
    userId: owner(),
    title: text("title").notNull().default(""),
    content: jsonb("content").$type<Record<string, unknown> | null>(),
    excerpt: text("excerpt").notNull().default(""),
    drawing: jsonb("drawing").$type<Stroke[]>().notNull().default([]),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: createdAt(),
  },
  (t) => [index("notes_user_idx").on(t.userId)],
);

export const categories = pgTable(
  "categories",
  {
    id: id(),
    userId: owner(),
    name: text("name").notNull(),
    color: text("color").notNull().default("moss"),
    budgetCents: integer("budget_cents"),
    sort: sort(),
    createdAt: createdAt(),
  },
  (t) => [index("categories_user_idx").on(t.userId)],
);

export const expenses = pgTable(
  "expenses",
  {
    id: id(),
    userId: owner(),
    day: date("day").notNull(),
    amountCents: integer("amount_cents").notNull(),
    description: text("description"),
    categoryId: uuid("category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    createdAt: createdAt(),
  },
  (t) => [
    index("expenses_user_day_idx").on(t.userId, t.day),
    index("expenses_category_idx").on(t.categoryId),
  ],
);

export const bills = pgTable(
  "bills",
  {
    id: id(),
    userId: owner(),
    name: text("name").notNull(),
    amountCents: integer("amount_cents").notNull(),
    dueDay: integer("due_day").notNull(),
    categoryId: uuid("category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    startsOn: date("starts_on").notNull(),
    endsOn: date("ends_on"),
    createdAt: createdAt(),
  },
  (t) => [
    index("bills_user_idx").on(t.userId),
    index("bills_category_idx").on(t.categoryId),
    check("bills_due_day_check", sql`${t.dueDay} between 1 and 31`),
  ],
);

export const billPayments = pgTable(
  "bill_payments",
  {
    id: id(),
    userId: owner(),
    billId: uuid("bill_id")
      .notNull()
      .references(() => bills.id, { onDelete: "cascade" }),
    /** Primeiro dia do mês a que o pagamento se refere. */
    month: date("month").notNull(),
    paidOn: date("paid_on").notNull(),
    amountCents: integer("amount_cents").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    unique("bill_payments_bill_month_key").on(t.billId, t.month),
    index("bill_payments_user_idx").on(t.userId, t.month),
  ],
);

export const incomes = pgTable(
  "incomes",
  {
    id: id(),
    userId: owner(),
    day: date("day").notNull(),
    description: text("description").notNull(),
    amountCents: integer("amount_cents").notNull(),
    received: boolean("received").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("incomes_user_day_idx").on(t.userId, t.day)],
);

export const accounts = pgTable(
  "accounts",
  {
    id: id(),
    userId: owner(),
    name: text("name").notNull(),
    balanceCents: integer("balance_cents").notNull().default(0),
    updatedOn: date("updated_on").notNull(),
    sort: sort(),
    createdAt: createdAt(),
  },
  (t) => [index("accounts_user_idx").on(t.userId)],
);

export const goals = pgTable(
  "goals",
  {
    id: id(),
    userId: owner(),
    name: text("name").notNull(),
    targetCents: integer("target_cents").notNull(),
    savedCents: integer("saved_cents").notNull().default(0),
    dueOn: date("due_on"),
    createdAt: createdAt(),
  },
  (t) => [index("goals_user_idx").on(t.userId)],
);

export const rules = pgTable(
  "rules",
  {
    id: id(),
    userId: owner(),
    title: text("title").notNull(),
    note: text("note"),
    sort: sort(),
    createdAt: createdAt(),
  },
  (t) => [index("rules_user_idx").on(t.userId)],
);
