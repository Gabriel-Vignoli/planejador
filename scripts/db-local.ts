// Postgres local para desenvolver sem tocar na produção: PGlite em disco, na porta 5433.
import { mkdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

mkdirSync(".data", { recursive: true });
const db = await PGlite.create(".data/pg");
const server = new PGLiteSocketServer({ db, port: 5433, host: "127.0.0.1" });
await server.start();
console.log(
  "Banco local em postgresql://postgres:postgres@127.0.0.1:5433/postgres",
);

process.on("SIGINT", async () => {
  await server.stop();
  await db.close();
  process.exit(0);
});
