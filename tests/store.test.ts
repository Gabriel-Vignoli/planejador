import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, describe, expect, test } from "vitest";
import { hashPassword } from "@/lib/auth/password";
import {
  changePassword,
  createSession,
  getSessionUser,
  login,
} from "@/lib/auth/session";
import type { Db } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import { create, exportAll, list, remove, update } from "@/lib/store";

let db: Db;
let ana: string;
let bia: string;

beforeAll(async () => {
  const local = drizzle(new PGlite(), { schema });
  await migrate(local, { migrationsFolder: "drizzle" });
  db = local as unknown as Db;
  const passwordHash = await hashPassword("senha-da-ana-1");
  const rows = await db
    .insert(schema.users)
    .values([
      { email: "ana@teste.dev", name: "Ana", passwordHash },
      { email: "bia@teste.dev", name: "Bia", passwordHash },
    ])
    .returning();
  [ana, bia] = rows.map((row) => row.id);
}, 60_000);

const habit = { kind: "habit", title: "Ler", startsOn: "2026-12-01" };

describe("isolamento entre contas", () => {
  test("ninguém lê, altera ou apaga o que é do outro", async () => {
    const [item] = await create(db, ana, "items", habit);
    expect(await list(db, bia, { resource: "items" })).toEqual([]);
    await expect(
      update(db, bia, "items", item.id, { title: "x" }),
    ).rejects.toMatchObject({ status: 404 });
    await remove(db, bia, "items", item.id);
    expect(await list(db, ana, { resource: "items" })).toHaveLength(1);
  });

  test("não dá para apontar para um registro do outro", async () => {
    const [item] = await create(db, ana, "items", habit);
    const check = { itemId: item.id, day: "2026-12-02", status: "done" };
    await expect(create(db, bia, "checks", check)).rejects.toMatchObject({
      status: 400,
    });
  });

  test("userId no corpo é recusado", async () => {
    await expect(
      create(db, bia, "rules", { title: "x", userId: ana }),
    ).rejects.toMatchObject({ status: 400 });
  });

  test("a exportação traz só o que é do dono", async () => {
    await create(db, bia, "rules", { title: "Regra da Bia" });
    const data = await exportAll(db, bia);
    expect(data.rules).toHaveLength(1);
    expect(data.items).toHaveLength(0);
  });
});

describe("gravação", () => {
  test("marcar o mesmo dia de novo atualiza em vez de duplicar", async () => {
    const [item] = await create(db, ana, "items", habit);
    const check = { itemId: item.id, day: "2026-12-03", status: "done" };
    const [first] = await create(db, ana, "checks", check);
    const [second] = await create(db, ana, "checks", {
      ...check,
      status: "skip",
    });
    expect(second).toMatchObject({ id: first.id, status: "skip" });
  });

  test("o registro do dia preserva os campos que não vieram", async () => {
    await create(db, ana, "dayLogs", { day: "2026-12-04", water: 3 });
    await create(db, ana, "dayLogs", { day: "2026-12-04", mood: 4 });
    const query = { resource: "dayLogs", from: "2026-12-04", to: "2026-12-04" };
    expect(await list(db, ana, query)).toMatchObject([{ water: 3, mood: 4 }]);
  });

  test("editar um campo não mexe nos outros", async () => {
    const [task] = await create(db, ana, "tasks", {
      title: "Prova",
      area: "study",
      priority: 3,
      day: "2026-12-10",
    });
    const saved = await update(db, ana, "tasks", task.id, { title: "Prova 2" });
    expect(saved).toMatchObject({
      title: "Prova 2",
      area: "study",
      priority: 3,
    });
  });

  test("não grava por cima de uma versão mais nova", async () => {
    const [note] = await create(db, ana, "notes", { title: "v1" });
    const base = (note.updatedAt as Date).toISOString();
    const next = { title: "v2", updatedAt: "2026-12-12T10:00:00.123Z" };
    await update(db, ana, "notes", note.id, next, base);
    await expect(
      update(db, ana, "notes", note.id, { title: "velho" }, base),
    ).rejects.toMatchObject({ status: 409 });
    await update(db, ana, "notes", note.id, { title: "v3" }, next.updatedAt);
    await expect(
      update(db, bia, "notes", note.id, { title: "x" }, next.updatedAt),
    ).rejects.toMatchObject({ status: 404 });
  });

  test.each([
    ["items", { ...habit, weekdays: [0] }],
    ["items", { ...habit, time: "25:00" }],
    ["expenses", { day: "2026-13-01", amountCents: 100 }],
    ["expenses", { day: "2026-12-01", amountCents: -5 }],
    ["expenses", { day: "2026-12-01", amountCents: 10.5 }],
    ["constructor", {}],
  ])("recusa valor inválido em %s: %j", async (resource, body) => {
    await expect(create(db, ana, resource, body)).rejects.toHaveProperty(
      "status",
    );
  });
});

test("tarefa atrasada aparece fora do período; a concluída não", async () => {
  await create(db, bia, "tasks", [
    { title: "atrasada", day: "2026-11-01" },
    { title: "feita", day: "2026-11-01", doneOn: "2026-11-01" },
    { title: "sem data" },
  ]);
  const rows = await list(db, bia, {
    resource: "tasks",
    from: "2026-12-01",
    to: "2026-12-31",
  });
  expect(rows.map((row) => row.title).sort()).toEqual(["atrasada", "sem data"]);
});

describe("login", () => {
  test("entra com a senha certa, em qualquer caixa de e-mail", async () => {
    const result = await login(db, " ANA@teste.dev ", "senha-da-ana-1", "ip-1");
    if (typeof result === "string") throw new Error(result);
    expect(await getSessionUser(db, result.token)).toMatchObject({
      name: "Ana",
    });
  });

  test("bloqueia depois de muitas tentativas do mesmo IP", async () => {
    const enter = (password: string, ip: string) =>
      login(db, "ana@teste.dev", password, ip);
    for (let i = 0; i < 8; i++)
      expect(await enter("errada", "ip-2")).toBe("invalid");
    expect(await enter("senha-da-ana-1", "ip-2")).toBe("blocked");
    expect(await enter("senha-da-ana-1", "ip-3")).toHaveProperty("token");
  });

  test("tentativas paralelas não escapam do limite", async () => {
    const results = await Promise.all(
      Array.from({ length: 20 }, () =>
        login(db, "ana@teste.dev", "errada", "ip-4"),
      ),
    );
    expect(results.filter((r) => r === "invalid").length).toBeLessThanOrEqual(
      8,
    );
  });

  test("endereços da mesma rede IPv6 contam juntos", async () => {
    for (let i = 0; i < 8; i++)
      await login(db, "ana@teste.dev", "errada", `2001:db8:1:2::${i}`);
    expect(
      await login(db, "ana@teste.dev", "senha-da-ana-1", "2001:db8:1:2:9::1"),
    ).toBe("blocked");
  });

  test("trocar a senha derruba as outras sessões", async () => {
    const here = await createSession(db, bia);
    const other = await createSession(db, bia);
    const change = (current: string) =>
      changePassword(db, bia, current, "nova-senha-10", here.token);
    expect(await change("errada")).toBe(false);
    expect(await change("senha-da-ana-1")).toBe(true);
    expect(await getSessionUser(db, other.token)).toBeNull();
    expect(await getSessionUser(db, here.token)).not.toBeNull();
  });
});
