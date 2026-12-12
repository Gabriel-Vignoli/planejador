import { randomUUID } from "node:crypto";
import type { loadPack } from "./pack";

type Options = {
  url: string;
  key: string;
  /** Regrava textos que já existem. Sem isso, o que a pessoa editou lá fica. */
  update: boolean;
  log: (line: string) => void;
  fetch?: typeof fetch;
};
type RemoteBot = { id: string; name: string; mine: boolean };

/** Fala com a API v2 do OpenBot (api/openapi no repositório CopilotKit/OpenBot). */
export async function installPack(
  { bots, skills }: ReturnType<typeof loadPack>,
  { url, key, update, log, fetch: send = fetch }: Options,
) {
  const base = `${url.replace(/\/+$/, "")}/api/v2/organizations/default`;

  async function call(method: string, path: string, body?: unknown) {
    const response = await send(base + path, {
      method,
      headers: {
        Authorization: `Bearer ${key}`,
        ...(method !== "GET" && {
          "Content-Type": "application/json",
          "Idempotency-Key": randomUUID(),
        }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    }).catch(() => {
      throw new Error(`Nada respondeu em ${url}. O OpenBot está aberto?`);
    });
    if (response.status === 404 && method === "GET") return null;
    const data = await response.json().catch(() => null);
    if (response.status === 401)
      throw new Error("O OpenBot recusou a chave. Crie outra e tente de novo.");
    if (!response.ok)
      throw new Error(
        `${method} ${path}: ${response.status} ${data?.detail ?? data?.title ?? ""}`,
      );
    return data;
  }

  for (const { slug, ...skill } of skills) {
    const path = `/skills/${slug}`;
    const exists = await call("GET", path);
    if (exists && !update) {
      log(`/${slug} já existe, ficou como está`);
      continue;
    }
    await call("PUT", path, { ...skill, tools: [] });
    log(`/${slug} ${exists ? "atualizada" : "criada"}`);
  }

  for (const bot of bots) {
    const query = `/bots?search=${encodeURIComponent(bot.name)}`;
    const page: { bots: RemoteBot[] } | null = await call("GET", query);
    const found = page?.bots.find((row) => row.mine && row.name === bot.name);
    const fields = {
      name: bot.name,
      title: bot.title,
      roleDescription: bot.instructions,
      visibility: "private",
    };
    let id = found?.id;
    if (!id) {
      const created: { bot: RemoteBot } = await call("POST", "/bots", {
        ...fields,
        // O mesmo motor que a tela New Bot do OpenBot escolhe.
        harness: "langgraph-ts",
      });
      id = created.bot.id;
      log(`Bot ${bot.name} criado`);
    } else if (update) {
      await call("PATCH", `/bots/${id}`, fields);
      log(`Bot ${bot.name} atualizado`);
    } else log(`Bot ${bot.name} já existe, ficou como está`);

    for (const slug of bot.skills)
      await call(
        "PUT",
        `/bots/${id}/grants/${encodeURIComponent(`skill:${slug}`)}`,
        {},
      );
  }
}
