import "server-only";
import { attachDatabasePool } from "@vercel/functions";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

export type Db = NodePgDatabase<typeof schema>;

const globalForDb = globalThis as unknown as { pool?: Pool };

function createPool(connectionString: string) {
  const pool = new Pool({
    connectionString,
    max: Number(process.env.DATABASE_POOL_MAX ?? 5),
    idleTimeoutMillis: 10_000,
  });
  // Conexão ociosa que cai não pode derrubar o processo: o pool abre outra.
  pool.on("error", (error) => console.error("Conexão ociosa caiu", error));
  // Na Vercel, fecha as ociosas antes de a função congelar.
  attachDatabasePool(pool);
  return pool;
}

export function getDb(): Db {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL não definida");
  globalForDb.pool ??= createPool(process.env.DATABASE_URL);
  return drizzle(globalForDb.pool, { schema });
}
