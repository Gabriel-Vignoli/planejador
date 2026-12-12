import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { installPack } from "@/openbot/installer";
import { loadPack } from "@/openbot/pack";

const pack = loadPack(fileURLToPath(new URL("../openbot", import.meta.url)));
const tools = readFileSync(
  new URL("../lib/mcp/tools.ts", import.meta.url),
  "utf8",
);
const known = new Set(
  [...tools.matchAll(/ {2}tool\(\s*"(\w+)"/g)].map((match) => match[1]),
);

describe("pacote do OpenBot", () => {
  // Limites de api/openapi/bots.yaml e shared/bot-templates.ts do OpenBot 1.2.13.
  test.each(pack.bots)("Bot $name cabe nos limites", (bot) => {
    expect(bot.name.length).toBeLessThanOrEqual(80);
    expect(bot.title.length).toBeLessThanOrEqual(120);
    expect(bot.instructions.length).toBeLessThanOrEqual(5000);
    expect(bot.examples.length).toBeGreaterThanOrEqual(3);
    for (const routine of bot.routines)
      expect(routine).toContain(`@${bot.name}`);
  });

  test.each(pack.skills)("skill /$slug é válida e usada", (skill) => {
    expect(skill.slug).toMatch(/^[a-z0-9][a-z0-9-]{1,39}$/);
    expect(pack.bots.some((bot) => bot.skills.includes(skill.slug))).toBe(true);
  });

  test("toda skill citada por um Bot existe", () => {
    const slugs = pack.skills.map((skill) => skill.slug);
    for (const bot of pack.bots)
      expect(slugs).toEqual(expect.arrayContaining(bot.skills));
  });

  test("toda ferramenta citada existe no MCP do Planejador", () => {
    expect(known.size).toBe(17);
    for (const { instructions } of [...pack.bots, ...pack.skills])
      for (const [, name] of instructions.matchAll(/`([a-z]+_[a-z_]+)`/g))
        if (!["sobra_prevista", "conferido_em"].includes(name))
          expect(known, name).toContain(name);
  });
});

/** OpenBot de mentira, só com as rotas que o instalador usa. */
function fakeOpenBot() {
  const skills = new Map<string, unknown>();
  const bots: { id: string; name: string; mine: boolean }[] = [];
  const grants = new Set<string>();
  const writes: string[] = [];
  const send = (async (input: string, init: RequestInit) => {
    const { pathname, searchParams } = new URL(input);
    const path = pathname.replace("/api/v2/organizations/default", "");
    const method = init.method!;
    const headers = new Headers(init.headers);
    if (headers.get("authorization") !== "Bearer certa")
      return Response.json({ title: "Unauthenticated" }, { status: 401 });
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    if (method !== "GET") {
      if (!headers.get("idempotency-key"))
        return Response.json({ title: "Bad request" }, { status: 400 });
      writes.push(`${method} ${path}`);
    }
    const [, area, id, , grant] = path.split("/");
    if (area === "skills") {
      if (method === "GET")
        return Response.json(skills.get(id) ?? {}, {
          status: skills.has(id) ? 200 : 404,
        });
      skills.set(id, body);
      return Response.json(body);
    }
    if (grant) {
      grants.add(`${id} ${decodeURIComponent(grant)}`);
      return Response.json({});
    }
    if (method === "GET")
      return Response.json({
        bots: bots.filter((bot) =>
          bot.name
            .toLowerCase()
            .includes(searchParams.get("search")!.toLowerCase()),
        ),
        nextCursor: null,
      });
    if (method === "POST") {
      const bot = { id: `agent_${bots.length}`, name: body.name, mine: true };
      bots.push(bot);
      return Response.json({ bot }, { status: 201 });
    }
    return Response.json({ bot: bots[0] });
  }) as typeof fetch;
  return { send, skills, bots, grants, writes };
}

describe("instalador", () => {
  const options = { url: "http://127.0.0.1:3001/", key: "certa", log() {} };

  test("instala tudo, e de novo não duplica nem regrava", async () => {
    const remote = fakeOpenBot();
    const run = (update: boolean) =>
      installPack(pack, { ...options, update, fetch: remote.send });
    await run(false);
    expect(remote.bots.map((bot) => bot.name).sort()).toEqual(
      pack.bots.map((bot) => bot.name).sort(),
    );
    expect(remote.skills.size).toBe(pack.skills.length);
    expect(remote.grants.size).toBe(pack.bots.flatMap((b) => b.skills).length);

    remote.writes.length = 0;
    await run(false);
    expect(remote.bots).toHaveLength(pack.bots.length);
    expect(remote.writes.every((line) => line.includes("/grants/"))).toBe(true);

    remote.writes.length = 0;
    await run(true);
    expect(remote.bots).toHaveLength(pack.bots.length);
    expect(remote.writes.some((line) => line.startsWith("PATCH /bots/"))).toBe(
      true,
    );
  });

  test("explica chave errada e OpenBot fechado", async () => {
    const remote = fakeOpenBot();
    const base = { ...options, update: false };
    await expect(
      installPack(pack, { ...base, key: "errada", fetch: remote.send }),
    ).rejects.toThrow("recusou a chave");
    await expect(
      installPack(pack, {
        ...base,
        fetch: () => Promise.reject(new TypeError("fetch failed")),
      }),
    ).rejects.toThrow("está aberto?");
  });
});
