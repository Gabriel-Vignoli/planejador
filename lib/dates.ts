// Dias circulam como texto "AAAA-MM-DD", sempre no fuso de quem está usando.
// A conta é feita em UTC para o horário de verão nunca pular ou repetir um dia.

const parse = (day: string) => new Date(`${day}T00:00:00Z`);
const toDay = (date: Date) => date.toISOString().slice(0, 10);
const pad = (n: number) => String(n).padStart(2, "0");

export function localDay(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Dia de agora noutro fuso, para o servidor, que roda em UTC. */
export const dayIn = (timeZone: string, now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);

export const isDay = (value: string | null | undefined): value is string =>
  !!value &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(parse(value).getTime()) &&
  toDay(parse(value)) === value;

export function addDays(day: string, amount: number) {
  const date = parse(day);
  date.setUTCDate(date.getUTCDate() + amount);
  return toDay(date);
}

export const daysBetween = (from: string, to: string) =>
  Math.round((parse(to).getTime() - parse(from).getTime()) / 86_400_000);

export const range = (from: string, to: string) =>
  Array.from({ length: Math.max(0, daysBetween(from, to) + 1) }, (_, i) =>
    addDays(from, i),
  );

/** 1 = segunda, 7 = domingo. */
export const weekday = (day: string) => parse(day).getUTCDay() || 7;
export const startOfWeek = (day: string) => addDays(day, 1 - weekday(day));
export const weekOf = (day: string) =>
  range(startOfWeek(day), addDays(startOfWeek(day), 6));

export const startOfMonth = (day: string) => `${day.slice(0, 7)}-01`;
export function addMonths(day: string, amount: number) {
  const date = parse(startOfMonth(day));
  date.setUTCMonth(date.getUTCMonth() + amount);
  return toDay(date);
}
export const endOfMonth = (day: string) => addDays(addMonths(day, 1), -1);

/** Semanas completas que cobrem o mês. */
export const monthGrid = (day: string) =>
  range(
    startOfWeek(startOfMonth(day)),
    addDays(startOfWeek(endOfMonth(day)), 6),
  );

/** Mesmo dia noutro mês, sem passar do fim dele (31 vira 30, 29 ou 28). */
export function dayInMonth(month: string, dayOfMonth: number) {
  const last = Number(endOfMonth(month).slice(8));
  return `${month.slice(0, 7)}-${pad(Math.min(dayOfMonth, last))}`;
}

const formatter = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat("pt-BR", {
    ...options,
    timeZone: "UTC",
  });
  return (day: string) => format.format(parse(day)).replaceAll(".", "");
};
const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1);

const longWeekday = formatter({ weekday: "long" });
const shortWeekday = formatter({ weekday: "short" });
const monthYear = formatter({ month: "long", year: "numeric" });
const monthOnly = formatter({ month: "long" });
/** dez */
export const monthShort = formatter({ month: "short" });

/** Segunda, Sábado: sem o "-feira", que só ocupa espaço. */
export const weekdayName = (day: string) =>
  capitalize(longWeekday(day).replace("-feira", ""));
export const weekdayShort = (day: string) => capitalize(shortWeekday(day));
export const monthName = (day: string) => capitalize(monthOnly(day));
export const monthTitle = (day: string) => capitalize(monthYear(day));
/** 12 de dezembro */
export const dayMonth = formatter({ day: "numeric", month: "long" });
/** 12 de dez */
export const dayMonthShort = formatter({ day: "numeric", month: "short" });
export const dayNumber = (day: string) => String(Number(day.slice(8)));

export function weekTitle(day: string) {
  const week = weekOf(day);
  const sameMonth = week[0].slice(0, 7) === week[6].slice(0, 7);
  const from = sameMonth ? dayNumber(week[0]) : dayMonthShort(week[0]);
  return `${from} a ${dayMonthShort(week[6])}`;
}

export function relativeDay(day: string, today: string) {
  const distance = daysBetween(today, day);
  if (distance === 0) return "Hoje";
  if (distance === 1) return "Amanhã";
  if (distance === -1) return "Ontem";
  if (distance > 1 && distance < 7) return weekdayName(day);
  return dayMonthShort(day);
}

export const WEEKDAYS = [
  { value: 1, letter: "S", name: "Segunda" },
  { value: 2, letter: "T", name: "Terça" },
  { value: 3, letter: "Q", name: "Quarta" },
  { value: 4, letter: "Q", name: "Quinta" },
  { value: 5, letter: "S", name: "Sexta" },
  { value: 6, letter: "S", name: "Sábado" },
  { value: 7, letter: "D", name: "Domingo" },
];

export function weekdaysLabel(days: number[]) {
  const key = days.join("");
  if (key === "1234567") return "Todo dia";
  if (key === "12345") return "Dias úteis";
  if (key === "67") return "Fim de semana";
  return days
    .map((day) => WEEKDAYS[day - 1].name.slice(0, 3).toLowerCase())
    .join(", ");
}
