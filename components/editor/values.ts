import { moneyInput, parseMoney } from "@/lib/format";
import type { FieldConfig } from "./config";

const NUMERIC = new Set<FieldConfig["type"]>(["int", "money", "kilos", "km"]);
export const isNumeric = (field: FieldConfig) => NUMERIC.has(field.type);

/** Valor do banco para o que aparece no campo. */
export function toInput(field: FieldConfig, value: unknown): unknown {
  if (field.type === "toggle") return Boolean(value);
  if (value == null) return field.type === "weekdays" ? [] : "";
  if (field.type === "money") return moneyInput(value as number);
  if (field.type === "kilos" || field.type === "km")
    return String((value as number) / 1000).replace(".", ",");
  if (field.type === "int") return String(value);
  return value;
}

/** Caminho de volta. `undefined` quer dizer que o texto não serve. */
export function fromInput(field: FieldConfig, value: unknown): unknown {
  if (field.type === "toggle") return Boolean(value);
  if (typeof value !== "string") return value ?? null;
  const text = value.trim();
  if (!text) return null;
  if (!isNumeric(field)) return text;
  if (field.type === "money") return parseMoney(text) ?? undefined;
  const number = Number(text.replace(",", "."));
  if (!Number.isFinite(number) || number < 0) return undefined;
  if (field.type !== "int") return Math.round(number * 1000);
  const { min = 0, max = Infinity } = field;
  return Number.isInteger(number) && number >= min && number <= max
    ? number
    : undefined;
}

export function problemWith(field: FieldConfig, value: unknown) {
  if (value === undefined)
    return field.type === "int" && field.max
      ? `Use um número de ${field.min ?? 0} a ${field.max}`
      : "Esse valor não parece um número";
  if (field.required && (value === null || (value as unknown[]).length === 0))
    return field.type === "weekdays"
      ? "Escolha pelo menos um dia"
      : "Preencha este campo";
  // Só o saldo de uma conta pode ser zero ou negativo.
  if (
    field.type === "money" &&
    field.name !== "balanceCents" &&
    typeof value === "number" &&
    (value < 0 || (field.required && value === 0))
  )
    return "Use um valor maior que zero";
  return null;
}
