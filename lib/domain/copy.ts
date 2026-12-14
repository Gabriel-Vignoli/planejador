type Dated = { id: string; day: string };

/**
 * O que criar para repetir estes registros nos dias escolhidos. O que já está
 * no dia continua lá; só não entra de novo o que for igual.
 */
export function copiesTo<T extends Dated>(
  rows: T[],
  days: string[],
  existing: T[],
  same: (a: T, b: T) => boolean,
) {
  const copies: { day: string; from: T }[] = [];
  for (const day of days)
    for (const from of rows) {
      const repeated =
        existing.some((other) => other.day === day && same(other, from)) ||
        copies.some((copy) => copy.day === day && same(copy.from, from));
      if (!repeated) copies.push({ day, from });
    }
  return copies;
}

/** Ids em ordem: criados no mesmo instante, é o id que desempata na lista. */
export const orderedIds = (amount: number) =>
  Array.from({ length: amount }, () => crypto.randomUUID() as string).sort();

/** A API aceita até 300 registros por gravação. */
export const batches = <T>(rows: T[], size = 300) =>
  Array.from({ length: Math.ceil(rows.length / size) }, (_, i) =>
    rows.slice(i * size, (i + 1) * size),
  );
