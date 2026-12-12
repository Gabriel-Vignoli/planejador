// A ordem foi validada para vizinhas continuarem distintas para daltônicos, nos dois
// temas. Argila é a cor neutra, usada também para "sem categoria".
export const COLOR_NAMES = [
  "moss",
  "slate",
  "rose",
  "amber",
  "plum",
  "brick",
  "teal",
  "clay",
] as const;
export type ColorName = (typeof COLOR_NAMES)[number];

export const COLOR_LABELS: Record<ColorName, string> = {
  moss: "Musgo",
  rose: "Rosa",
  amber: "Âmbar",
  slate: "Ardósia",
  clay: "Argila",
  plum: "Ameixa",
  teal: "Água",
  brick: "Tijolo",
};

/** Cor para usar em style; a variável muda sozinha no tema escuro. */
export const colorVar = (name: string | null | undefined) =>
  `var(--c-${COLOR_NAMES.includes(name as ColorName) ? name : "clay"})`;

/** Primeira cor que ninguém da lista usa; com todas em uso, recomeça. */
export function nextColor(used: { color: string }[]): ColorName {
  const palette = COLOR_NAMES.filter((name) => name !== "clay");
  return (
    palette.find((name) => !used.some((row) => row.color === name)) ??
    palette[used.length % palette.length]
  );
}
