import { createHash, randomBytes } from "node:crypto";
import { and, count, desc, eq, isNull, lt, or } from "drizzle-orm";
import type { Db } from "@/lib/db";
import { apiKeys } from "@/lib/db/schema";

const PREFIX = "plj_";
export const MAX_KEYS = 20;

const hash = (key: string) => createHash("sha256").update(key).digest("hex");

const publicColumns = {
  id: apiKeys.id,
  name: apiKeys.name,
  hint: apiKeys.hint,
  canWrite: apiKeys.canWrite,
  lastUsedAt: apiKeys.lastUsedAt,
  createdAt: apiKeys.createdAt,
};

export const listApiKeys = (db: Db, userId: string) =>
  db
    .select(publicColumns)
    .from(apiKeys)
    .where(eq(apiKeys.userId, userId))
    .orderBy(desc(apiKeys.createdAt));

/** A chave inteira só existe nesta resposta. Null quando já há chaves demais. */
export async function createApiKey(
  db: Db,
  userId: string,
  name: string,
  canWrite: boolean,
) {
  const [{ total }] = await db
    .select({ total: count() })
    .from(apiKeys)
    .where(eq(apiKeys.userId, userId));
  if (total >= MAX_KEYS) return null;
  const key = PREFIX + randomBytes(32).toString("base64url");
  const [row] = await db
    .insert(apiKeys)
    .values({
      userId,
      name,
      canWrite,
      keyHash: hash(key),
      hint: key.slice(-4),
    })
    .returning(publicColumns);
  return { ...row, key };
}

export const deleteApiKey = (db: Db, userId: string, id: string) =>
  db.delete(apiKeys).where(and(eq(apiKeys.id, id), eq(apiKeys.userId, userId)));

/** Dono da chave enviada em `Authorization: Bearer`, ou null. */
export async function verifyApiKey(db: Db, header: string | null) {
  const key = header?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!key?.startsWith(PREFIX)) return null;
  const [row] = await db
    .select({
      id: apiKeys.id,
      userId: apiKeys.userId,
      canWrite: apiKeys.canWrite,
    })
    .from(apiKeys)
    .where(eq(apiKeys.keyHash, hash(key)));
  if (!row) return null;
  // Uma gravação por minuto basta para saber se a chave está em uso.
  const now = new Date();
  await db
    .update(apiKeys)
    .set({ lastUsedAt: now })
    .where(
      and(
        eq(apiKeys.id, row.id),
        or(
          isNull(apiKeys.lastUsedAt),
          lt(apiKeys.lastUsedAt, new Date(now.getTime() - 60_000)),
        ),
      ),
    );
  return row;
}
