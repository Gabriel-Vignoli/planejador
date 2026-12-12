import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, describe, expect, test } from "vitest";
import {
  createApiKey,
  deleteApiKey,
  listApiKeys,
  verifyApiKey,
} from "@/lib/auth/api-key";
import type { Db } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import { createPlannerServer } from "@/lib/mcp/tools";
import { create, list } from "@/lib/store";

const today = "2026-12-12"; // sábado
let db: Db;
let ana: string;
let bia: string;

beforeAll(async () => {
  const local = drizzle(new PGlite(), { schema });
  await migrate(local, { migrationsFolder: "drizzle" });
  db = local as unknown as Db;
  const rows = await db
    .insert(schema.users)
    .values([
      { email: "ana@teste.dev", name: "Ana", passwordHash: "x" },
      { email: "bia@teste.dev", name: "Bia", passwordHash: "x" },
    ])
    .returning();
  [ana, bia] = rows.map((row) => row.id);
}, 60_000);

/** Cliente MCP de verdade falando com o servidor, sem rede no meio. */
async function connect(userId: string, canWrite = true) {
  const handler = createMcpHandler(() =>
    createPlannerServer({ db, userId, canWrite, today }),
  );
  const client = new Client({ name: "teste", version: "1" });
  await client.connect(
    new StreamableHTTPClientTransport(new URL("http://teste.local/api/mcp"), {
      fetch: (url, init) => handler.fetch(new Request(url, init)),
    }),
  );
  return async (name: string, input: object = {}) => {
    const result = await client.callTool({
      name,
      arguments: input as Record<string, unknown>,
    });
    const [content] = result.content as { text: string }[];
    if (result.isError) throw new Error(content.text);
    return JSON.parse(content.text);
  };
}

test("chave de leitura não enxerga as ferramentas de escrita", async () => {
  const names = async (canWrite: boolean) => {
    const handler = createMcpHandler(() =>
      createPlannerServer({ db, userId: ana, canWrite, today }),
    );
    const client = new Client({ name: "teste", version: "1" });
    await client.connect(
      new StreamableHTTPClientTransport(new URL("http://teste.local/api/mcp"), {
        fetch: (url, init) => handler.fetch(new Request(url, init)),
      }),
    );
    return (await client.listTools()).tools;
  };
  const read = await names(false);
  expect(read.length).toBeGreaterThan(4);
  expect(read.every((tool) => tool.name.startsWith("ver_"))).toBe(true);
  expect(read.every((tool) => tool.annotations?.readOnlyHint)).toBe(true);
  const all = await names(true);
  expect(all.length).toBeGreaterThan(read.length);
  expect(all.some((tool) => /apagar|excluir|remover/.test(tool.name))).toBe(
    false,
  );
  const call = await connect(ana, false);
  await expect(call("criar_tarefa", { titulo: "x" })).rejects.toThrow();
});

test("cria, vê e conclui uma tarefa, sem vazar para outra conta", async () => {
  const call = await connect(ana);
  const { criada } = await call("criar_tarefa", {
    titulo: "Estudar para a prova",
    dia: today,
    area: "estudo",
    prioridade: "alta",
  });
  let day = await call("ver_dia");
  expect(day.tarefas).toMatchObject([
    { id: criada, area: "estudo", prioridade: "alta", feita: false },
  ]);
  await call("alterar_tarefa", { id: criada, feita: true });
  day = await call("ver_dia");
  expect(day.progresso.Tarefas).toBe("1/1");

  const other = await connect(bia);
  expect((await other("ver_dia")).tarefas).toEqual([]);
  await expect(
    other("alterar_tarefa", { id: criada, feita: false }),
  ).rejects.toThrow("não encontrado");
});

test("marca só o que está na agenda do dia", async () => {
  const [item] = await create(db, ana, "items", {
    kind: "habit",
    title: "Ler",
    startsOn: "2026-12-01",
    weekdays: [6],
  });
  const call = await connect(ana);
  await call("marcar_item", { id: item.id });
  expect((await call("ver_habitos")).construir).toMatchObject([
    { titulo: "Ler", sequencia_dias: 1, feito_hoje: true },
  ]);
  await expect(
    call("marcar_item", { id: item.id, dia: "2026-12-11" }),
  ).rejects.toThrow("não está marcado");
  await expect(
    call("marcar_item", { id: item.id, dia: "2026-12-19" }),
  ).rejects.toThrow("ainda não chegou");
});

describe("dinheiro", () => {
  test("registra em centavos e acha a categoria sem acento", async () => {
    await create(db, ana, "categories", { name: "Alimentação" });
    const call = await connect(ana);
    await call("registrar_gasto", {
      valor: 19.99,
      categoria: "alimentacao",
      descricao: "Lanche",
    });
    const [row] = await list(db, ana, { resource: "expenses" });
    expect(row).toMatchObject({ amountCents: 1999, day: today });
    expect(await call("ver_dinheiro")).toMatchObject({
      gastos: 19.99,
      sobra_prevista: -19.99,
      por_categoria: [{ categoria: "Alimentação", total: 19.99 }],
    });
  });
  test("categoria desconhecida não grava nada e diz quais existem", async () => {
    const call = await connect(ana);
    await expect(
      call("registrar_gasto", { valor: 5, categoria: "Viagem" }),
    ).rejects.toThrow("Existem: Alimentação");
    expect(await list(db, ana, { resource: "expenses" })).toHaveLength(1);
  });
});

test("refeição já planejada não é trocada", async () => {
  const call = await connect(ana);
  const meal = { dia: today, refeicao: "almoco", prato: "Arroz e feijão" };
  await call("planejar_refeicoes", { refeicoes: [meal] });
  await expect(
    call("planejar_refeicoes", {
      refeicoes: [
        { ...meal, refeicao: "jantar" },
        { ...meal, prato: "Outro" },
      ],
    }),
  ).rejects.toThrow("Nada foi gravado");
  expect(await list(db, ana, { resource: "meals" })).toHaveLength(1);
});

test("compras não repetem o que já está em aberto", async () => {
  const call = await connect(ana);
  const itens = [{ nome: "Arroz", quantidade: "5 kg" }, { nome: "Ovos" }];
  await call("adicionar_compras", { lista: "Mercado", itens });
  expect(
    await call("adicionar_compras", {
      lista: "mercado",
      itens: [{ nome: "arroz" }, { nome: "Leite" }],
    }),
  ).toEqual({ lista: "Mercado", adicionados: 1, ja_estavam: 1 });
  expect((await call("ver_compras")).listas).toEqual([
    { lista: "Mercado", faltam: ["Arroz, 5 kg", "Ovos", "Leite"] },
  ]);
});

test("treino com exercícios e registro do dia", async () => {
  const call = await connect(ana);
  await call("planejar_treino", {
    dia: "2026-12-14",
    descricao: "Peito",
    exercicios: [{ nome: "Supino", series: 4, repeticoes: 10, carga_kg: 42.5 }],
  });
  await call("anotar_dia", { agua_copos: 5 });
  await call("anotar_dia", { sono_horas: 7.5 });
  expect((await call("ver_treinos")).treinos).toMatchObject([
    { descricao: "Peito", feito: false, exercicios: [{ carga_kg: 42.5 }] },
  ]);
  expect((await call("ver_dia")).registro).toMatchObject({
    agua_copos: 5,
    sono_horas: 7.5,
  });
});

test("chave: só o hash fica no banco, e apagar corta o acesso", async () => {
  const created = (await createApiKey(db, ana, "OpenBot", true))!;
  const [stored] = await db.select().from(schema.apiKeys);
  expect(JSON.stringify(stored)).not.toContain(created.key);
  const bearer = `Bearer ${created.key}`;
  expect(await verifyApiKey(db, bearer)).toMatchObject({ userId: ana });
  expect((await listApiKeys(db, ana))[0].lastUsedAt).not.toBeNull();
  for (const bad of [null, "", "Bearer", "Bearer plj_errada", created.key])
    expect(await verifyApiKey(db, bad)).toBeNull();
  await deleteApiKey(db, bia, created.id);
  expect(await verifyApiKey(db, bearer)).not.toBeNull();
  await deleteApiKey(db, ana, created.id);
  expect(await verifyApiKey(db, bearer)).toBeNull();
});
