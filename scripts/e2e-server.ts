// Sobe banco local, migrações e o build de produção para os testes de ponta a ponta.
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { writeFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";

const run = (command: string) => {
  const { status } = spawnSync(command, { shell: true, stdio: "inherit" });
  if (status) stop(status);
};
// Sem shell no meio: encerrar este processo encerra os filhos de verdade.
const start = (...args: string[]) =>
  spawn(process.execPath, args, { stdio: "inherit" });

const children: ChildProcess[] = [];
function stop(code = 0): never {
  children.forEach((child) => child.kill());
  process.exit(code);
}
process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());

if (process.env.CI)
  writeFileSync(
    ".env.local",
    "DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5433/postgres\nDATABASE_POOL_MAX=1\n",
  );
run("npm run build");
children.push(start("--import", "tsx", "scripts/db-local.ts"));
await wait(5_000);
run("npm run db:migrate");
run("npm run db:seed");
children.push(start("node_modules/next/dist/bin/next", "start", "-p", "3210"));
