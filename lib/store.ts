import {
  and,
  asc,
  between,
  eq,
  getTableColumns,
  inArray,
  isNull,
  or,
  sql,
} from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import { z } from "zod";
import type { Db } from "@/lib/db";
import { checks, items } from "@/lib/db/schema";
import { getResource, resourceNames } from "@/lib/resources";

// Única porta para os dados: toda consulta daqui é filtrada pelo dono.

export class StoreError extends Error {
  constructor(
    public status: 400 | 404 | 409,
    message: string,
  ) {
    super(message);
  }
}

export const querySchema = z
  .array(
    z.strictObject({
      resource: z.string(),
      from: z.iso.date().optional(),
      to: z.iso.date().optional(),
      /** Só para checks: marcações de itens deste tipo. */
      kind: z.enum(["routine", "tracker", "habit", "care"]).optional(),
    }),
  )
  .min(1)
  .max(30);
export type Query = z.infer<typeof querySchema>[number];

type Row = Record<string, unknown> & { id: string };

function resourceOrThrow(name: string) {
  const resource = getResource(name);
  if (!resource) throw new StoreError(404, "Recurso desconhecido");
  return resource;
}

/** Tudo menos o dono, que o navegador já sabe quem é. */
function visible(table: PgTable) {
  const columns = { ...getTableColumns(table) };
  delete columns.userId;
  return columns;
}

function assertId(id: string) {
  if (!z.uuid().safeParse(id).success)
    throw new StoreError(404, "Registro não encontrado");
}

export async function list(db: Db, userId: string, query: Query) {
  const { table, range, open, order } = resourceOrThrow(query.resource);
  const period =
    range && query.from && query.to
      ? or(
          ...range.map((column) => between(column, query.from!, query.to!)),
          open ? isNull(open) : undefined,
        )
      : undefined;
  const ofKind =
    query.kind && query.resource === "checks"
      ? inArray(
          checks.itemId,
          db
            .select({ id: items.id })
            .from(items)
            .where(and(eq(items.userId, userId), eq(items.kind, query.kind))),
        )
      : undefined;
  return (await db
    .select(visible(table))
    .from(table)
    .where(and(eq(table.userId, userId), period, ofKind))
    .orderBy(...order.map((column) => asc(column)))) as Row[];
}

async function checkRefs(
  db: Db,
  userId: string,
  name: string,
  rows: Record<string, unknown>[],
) {
  const refs = Object.entries(resourceOrThrow(name).refs ?? {});
  for (const [field, target] of refs) {
    const ids = [
      ...new Set(rows.map((row) => row[field]).filter(Boolean)),
    ] as string[];
    if (!ids.length) continue;
    const found = await db
      .select({ id: target.id })
      .from(target)
      .where(and(eq(target.userId, userId), inArray(target.id, ids)));
    if (found.length !== ids.length)
      throw new StoreError(400, `Referência inválida em ${field}`);
  }
}

export async function create(
  db: Db,
  userId: string,
  name: string,
  input: unknown,
) {
  const { table, schema, upsert } = resourceOrThrow(name);
  const parsed = z
    .array(schema.extend({ id: z.uuid().optional() }))
    .min(1)
    .max(300)
    .safeParse(Array.isArray(input) ? input : [input]);
  if (!parsed.success) throw new StoreError(400, z.prettifyError(parsed.error));
  const rows = parsed.data as Record<string, unknown>[];
  await checkRefs(db, userId, name, rows);

  const insert = db
    .insert(table)
    .values(rows.map((row) => ({ ...row, userId })));
  try {
    if (!upsert) return (await insert.returning(visible(table))) as Row[];
    const columns = getTableColumns(table);
    const keys = new Set(upsert.map((column) => column.name));
    const changed = Object.keys(columns).filter(
      (key) =>
        key !== "id" &&
        !keys.has(columns[key].name) &&
        rows.some((row) => row[key] !== undefined),
    );
    return (await insert
      .onConflictDoUpdate({
        target: upsert,
        set: Object.fromEntries(
          // Sem nada a mudar, regrava o dono só para devolver a linha existente.
          (changed.length ? changed : ["userId"]).map((key) => [
            key,
            sql.raw(`excluded."${columns[key].name}"`),
          ]),
        ),
      })
      .returning(visible(table))) as Row[];
  } catch (error) {
    const code = (error as { cause?: { code?: string } }).cause?.code;
    if (code === "23505") throw new StoreError(409, "Este registro já existe");
    throw error;
  }
}

export async function update(
  db: Db,
  userId: string,
  name: string,
  id: string,
  input: unknown,
  /** Só grava se a linha ainda for desta versão (recursos com `updatedAt`). */
  base?: string | null,
) {
  const { table, schema } = resourceOrThrow(name);
  assertId(id);
  if (base && !z.iso.datetime().safeParse(base).success)
    throw new StoreError(400, "Versão inválida");
  const version = getTableColumns(table).updatedAt;
  const mine = and(eq(table.id, id), eq(table.userId, userId));
  // O navegador só conhece milissegundos; o Postgres guarda microssegundos.
  const sameVersion =
    base && version
      ? sql`date_trunc('milliseconds', ${version}) = ${base}::timestamptz`
      : undefined;
  const parsed = schema.partial().safeParse(input);
  if (!parsed.success) throw new StoreError(400, z.prettifyError(parsed.error));
  const patch = parsed.data as Record<string, unknown>;
  if (!Object.values(patch).some((value) => value !== undefined))
    throw new StoreError(400, "Nada para alterar");
  await checkRefs(db, userId, name, [patch]);
  const [row] = (await db
    .update(table)
    .set(patch)
    .where(and(mine, sameVersion))
    .returning(visible(table))) as Row[];
  if (!row) {
    const [current] = await db.select({ id: table.id }).from(table).where(mine);
    throw current
      ? new StoreError(409, "Mudou em outro aparelho")
      : new StoreError(404, "Registro não encontrado");
  }
  return row;
}

export async function remove(db: Db, userId: string, name: string, id: string) {
  const { table } = resourceOrThrow(name);
  assertId(id);
  await db.delete(table).where(and(eq(table.id, id), eq(table.userId, userId)));
}

export async function exportAll(db: Db, userId: string) {
  const data: Record<string, unknown[]> = {};
  for (const resource of resourceNames)
    data[resource] = await list(db, userId, { resource });
  return data;
}
