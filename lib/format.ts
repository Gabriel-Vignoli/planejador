const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
const brlRound = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 0,
});
const decimal = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

/** R$ 1.234,50; sem centavos quando o valor é redondo. */
export const money = (cents: number) =>
  (cents % 100 ? brl : brlRound).format(cents / 100);

/** "1.234,56", "1234.56", "35" ou "R$ 10" viram centavos; inválido vira null. */
export function parseMoney(text: string): number | null {
  const clean = text.replace(/[R$\s]/g, "");
  if (!/^-?[\d.,]+$/.test(clean)) return null;
  const normalized = clean.includes(",")
    ? clean.replaceAll(".", "").replace(",", ".")
    : /^-?\d{1,3}(\.\d{3})+$/.test(clean)
      ? clean.replaceAll(".", "")
      : clean;
  const value = Number(normalized);
  return Number.isFinite(value) ? Math.round(value * 100) : null;
}

export const moneyInput = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

/** 95 vira "1h35". */
export function duration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours}h${String(rest).padStart(2, "0")}` : `${hours}h`;
}

export const kilos = (grams: number) => `${decimal.format(grams / 1000)} kg`;
export const kilometers = (meters: number) =>
  `${decimal.format(meters / 1000)} km`;
export const percent = (ratio: number) => `${Math.round(ratio * 100)}%`;
export const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/** Horas como a pessoa escreve ("7", "7,5", "7h30", "7:30") em minutos. */
export function parseHours(text: string): number | null {
  const match = text
    .trim()
    .toLowerCase()
    .replace(",", ".")
    .match(/^(\d{1,2})(?:[h:](\d{1,2})?|(\.\d+))?$/);
  if (!match) return null;
  const [, hours, rest, fraction] = match;
  const minutes = fraction
    ? Math.round(Number(fraction) * 60)
    : Number(rest ?? 0);
  const total = Number(hours) * 60 + minutes;
  return minutes < 60 && total <= 1440 ? total : null;
}
