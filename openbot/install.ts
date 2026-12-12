// Cria os Bots e as skills deste pacote num OpenBot que já está rodando.
// Uso: OPENBOT_API_KEY=... npm run openbot:install [-- --update] [--dry-run]
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { installPack } from "./installer";
import { loadPack } from "./pack";

const { values } = parseArgs({
  options: {
    url: {
      type: "string",
      default: process.env.OPENBOT_URL ?? "http://127.0.0.1:3001",
    },
    update: { type: "boolean", default: false },
    "dry-run": { type: "boolean", default: false },
  },
});

const pack = loadPack(fileURLToPath(new URL(".", import.meta.url)));
if (values["dry-run"]) {
  for (const bot of pack.bots)
    console.log(`${bot.name} (${bot.title}): /${bot.skills.join(", /")}`);
  process.exit(0);
}
const key = process.env.OPENBOT_API_KEY;
if (!key) {
  console.error(
    "Falta OPENBOT_API_KEY. Crie uma no OpenBot, em Settings, API keys.",
  );
  process.exit(1);
}
try {
  await installPack(pack, {
    url: values.url,
    key,
    update: values.update,
    log: console.log,
  });
  console.log(
    "\nFalta conectar o Planejador a cada Bot. Veja openbot/README.md, passo 4.",
  );
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}
