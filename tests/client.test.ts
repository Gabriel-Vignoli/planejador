import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { ApiError } from "@/lib/client/data";
import { NoteSaver } from "@/lib/client/note-saver";
import { apply, revert, touched, type Change } from "@/lib/client/optimistic";

const rows = [
  { id: "a", title: "A", done: false },
  { id: "b", title: "B", done: false },
];
const cycle = (change: Change, later: Change[] = [], key?: string[]) => {
  const before = touched(rows, change, key);
  const shown = [change, ...later].reduce<typeof rows>(
    (list, next) => apply(list, next, key) as typeof rows,
    rows,
  );
  return revert(shown, change, before, key);
};

describe("desfazer a gravação recusada", () => {
  test("criação some, edição e exclusão voltam", () => {
    const create: Change = { type: "upsert", rows: [{ id: "c" }], blank: {} };
    expect(cycle(create)).toEqual(rows);
    expect(cycle({ type: "edit", id: "a", patch: { done: true } })).toEqual(
      rows,
    );
    expect(cycle({ type: "remove", id: "b" })).toEqual(rows);
  });
  test("as outras mudanças da fila ficam", () => {
    const result = cycle({ type: "edit", id: "a", patch: { done: true } }, [
      { type: "edit", id: "a", patch: { title: "A2" } },
      { type: "remove", id: "b" },
    ]);
    expect(result).toEqual([{ id: "a", title: "A2", done: false }]);
  });
  test("chave natural atualiza a linha existente e volta ao valor antigo", () => {
    const list = [{ id: "real", day: "2026-12-12", water: 6, mood: 4 }];
    const change: Change = {
      type: "upsert",
      rows: [{ id: "novo", day: "2026-12-12", water: 7 }],
      blank: { mood: null },
    };
    const before = touched(list, change, ["day"]);
    const shown = apply(list, change, ["day"]);
    expect(shown).toEqual([
      { id: "real", day: "2026-12-12", water: 7, mood: 4 },
    ]);
    expect(revert(shown, change, before, ["day"])).toEqual(list);
  });
});

describe("caderno", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });
  const failure = (status: number) => ({ status }) as ApiError;

  test("junta as mudanças e grava uma vez", async () => {
    const write = vi.fn().mockResolvedValue(null);
    const saver = new NoteSaver("v1", write);
    saver.change({ title: "a" });
    saver.change({ title: "ab", excerpt: "x" });
    await vi.advanceTimersByTimeAsync(800);
    expect(write).toHaveBeenCalledOnce();
    expect(write.mock.calls[0][0]).toMatchObject({ title: "ab", excerpt: "x" });
    expect(write.mock.calls[0][1]).toBe("v1");
    expect(saver.status).toBe("saved");
  });

  test("falha não perde o texto e tenta de novo, com o que veio depois", async () => {
    const write = vi
      .fn()
      .mockResolvedValueOnce(failure(0))
      .mockResolvedValue(null);
    const saver = new NoteSaver("v1", write);
    saver.change({ title: "título" });
    await vi.advanceTimersByTimeAsync(800);
    expect(saver.status).toBe("failed");
    expect(saver.draft).toEqual({ title: "título" });
    saver.change({ excerpt: "corpo" });
    await vi.advanceTimersByTimeAsync(800);
    expect(write.mock.calls[1][0]).toMatchObject({
      title: "título",
      excerpt: "corpo",
    });
    expect(saver.status).toBe("saved");
  });

  test("conflito para de gravar até a pessoa escolher", async () => {
    const write = vi.fn().mockResolvedValueOnce(failure(409));
    write.mockResolvedValue(null);
    const saver = new NoteSaver("v1", write);
    saver.change({ title: "meu" });
    await vi.advanceTimersByTimeAsync(800);
    saver.change({ title: "meu 2" });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(write).toHaveBeenCalledOnce();
    expect(saver.status).toBe("conflict");
    saver.keepMine();
    await vi.advanceTimersByTimeAsync(0);
    expect(write.mock.calls[1][0]).toMatchObject({ title: "meu 2" });
    expect(write.mock.calls[1][1]).toBeUndefined();
  });

  test("texto e desenho vão separados", async () => {
    const write = vi.fn().mockResolvedValue(null);
    const saver = new NoteSaver("v1", write);
    saver.change({ title: "a", drawing: [] });
    await vi.advanceTimersByTimeAsync(900);
    expect(write).toHaveBeenCalledTimes(2);
    expect(write.mock.calls[0][0]).not.toHaveProperty("drawing");
    expect(write.mock.calls[1][0]).toHaveProperty("drawing");
    // A segunda se apoia na versão que a primeira criou.
    expect(write.mock.calls[1][1]).toBe(write.mock.calls[0][0].updatedAt);
  });
});
