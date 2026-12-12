// Regras puras da gravação otimista, separadas do React para poderem ser testadas.

export type AnyRow = Record<string, unknown> & { id: string };

/** Uma mudança que a tela mostra antes de o servidor confirmar. */
export type Change =
  | { type: "upsert"; rows: AnyRow[]; blank: Record<string, unknown> }
  | { type: "edit"; id: string; patch: Record<string, unknown> }
  | { type: "remove"; id: string };

type Key = string[] | undefined;

/** Mesmo registro: pelo id ou pela chave natural (item e dia, por exemplo). */
export const sameRow = (a: AnyRow, b: AnyRow, key: Key) =>
  a.id === b.id || (!!key && key.every((field) => a[field] === b[field]));

export function apply(rows: AnyRow[], change: Change, key?: Key): AnyRow[] {
  if (change.type === "remove")
    return rows.filter((row) => row.id !== change.id);
  if (change.type === "edit")
    return rows.map((row) =>
      row.id === change.id ? { ...row, ...change.patch } : row,
    );
  const next = [...rows];
  for (const row of change.rows) {
    const at = next.findIndex((other) => sameRow(other, row, key));
    if (at === -1) next.push({ ...change.blank, ...row });
    else next[at] = { ...next[at], ...row, id: next[at].id };
  }
  return next;
}

/** Linhas que a mudança vai alterar, como estão antes dela. */
export const touched = (rows: AnyRow[], change: Change, key?: Key) =>
  rows.filter((row) =>
    change.type === "upsert"
      ? change.rows.some((other) => sameRow(row, other, key))
      : row.id === change.id,
  );

/**
 * Desfaz só esta mudança. As outras que entraram na fila depois dela ficam:
 * por isso volta campo a campo, e não a lista inteira.
 */
export function revert(
  rows: AnyRow[],
  change: Change,
  before: AnyRow[],
  key?: Key,
): AnyRow[] {
  if (change.type === "remove")
    return before.some((row) => rows.some((other) => other.id === row.id))
      ? rows
      : [...rows, ...before];
  const restore = (row: AnyRow, patch: Record<string, unknown>) => {
    const old = before.find((other) => other.id === row.id);
    if (!old) return null;
    const fields = Object.keys(patch).filter((field) => field !== "id");
    return {
      ...row,
      ...Object.fromEntries(fields.map((field) => [field, old[field]])),
    };
  };
  return rows.flatMap((row) => {
    const patch =
      change.type === "edit"
        ? row.id === change.id && change.patch
        : change.rows.find((other) => sameRow(row, other, key));
    if (!patch) return [row];
    return restore(row, patch) ?? [];
  });
}
