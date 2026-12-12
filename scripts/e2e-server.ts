// Sobe banco local, migrações e o Next para os testes de ponta a ponta.
import { spawn, spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";

const run = (command: string) => {
  const { status } = spawnSync(command, { shell: true, stdio: "inherit" });
  if (status) process.exit(status);
};

if (process.env.CI)
  writeFileSync(
    ".env.local",
    "DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5433/postgres\nDATABASE_POOL_MAX=1\n",
  );
spawn("npm run db:local", { shell: true, stdio: "inherit" });
await wait(5_000);
run("npm run db:migrate");
run("npm run db:seed");
spawn("npx next dev -p 3210", { shell: true, stdio: "inherit" });
