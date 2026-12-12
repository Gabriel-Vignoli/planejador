"use client";

import clsx from "clsx";
import type { ComponentProps, ReactNode } from "react";
import { COLOR_LABELS, COLOR_NAMES, colorVar } from "@/lib/colors";
import { WEEKDAYS } from "@/lib/dates";

export const inputClass =
  "h-11 w-full min-w-0 rounded-xl border border-transparent bg-paper px-3 text-base text-ink shadow-lift placeholder:text-ink-3 hover:border-line-strong focus:border-ink focus:outline-none sm:text-sm";

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
  group,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  /** O campo é um conjunto de botões, e não um único input. */
  group?: boolean;
}) {
  const labelClass = "mb-1.5 block text-[13px] font-medium text-ink-2";
  return (
    <div
      className="min-w-0"
      {...(group
        ? { role: "group", "aria-labelledby": `${htmlFor}-label` }
        : {})}
    >
      {group ? (
        <span id={`${htmlFor}-label`} className={labelClass}>
          {label}
        </span>
      ) : (
        <label htmlFor={htmlFor} className={labelClass}>
          {label}
        </label>
      )}
      {children}
      {error ? (
        <p
          id={`${htmlFor}-error`}
          role="alert"
          className="mt-1.5 text-[13px] text-alert"
        >
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-[13px] text-ink-3">{hint}</p>
      )}
    </div>
  );
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input {...props} className={clsx(inputClass, className)} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      rows={2}
      {...props}
      className={clsx(
        inputClass,
        "field-sizing-content h-auto min-h-20 resize-none py-2.5",
        className,
      )}
    />
  );
}

export function Chips<T extends string | number>({
  options,
  value,
  onChange,
  inline,
}: {
  options: { value: T; label: string; color?: string }[];
  value: T | null;
  onChange: (value: T) => void;
  /** Sem caixa própria: os botões fluem junto com os vizinhos. */
  inline?: boolean;
}) {
  return (
    <div className={inline ? "contents" : "flex flex-wrap gap-1.5"}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={clsx(
            "inline-flex min-h-9 items-center gap-2 rounded-full px-3 text-[13px] font-medium transition-colors duration-150",
            option.value === value
              ? "bg-ink text-on-ink"
              : "bg-paper text-ink-2 shadow-lift hover:text-ink",
          )}
        >
          {option.color && (
            <span
              aria-hidden
              className="size-2 rounded-full"
              style={{ background: option.color }}
            />
          )}
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function WeekdayPicker({
  value,
  onChange,
}: {
  value: number[];
  onChange: (value: number[]) => void;
}) {
  return (
    <div className="grid grid-cols-7 gap-1.5">
      {WEEKDAYS.map((day) => {
        const on = value.includes(day.value);
        return (
          <button
            key={day.value}
            type="button"
            aria-pressed={on}
            aria-label={day.name}
            onClick={() =>
              onChange(
                on
                  ? value.filter((other) => other !== day.value)
                  : [...value, day.value].sort(),
              )
            }
            className={clsx(
              "h-11 rounded-xl text-sm font-medium transition-colors duration-150",
              on ? "bg-ink text-on-ink" : "bg-paper text-ink-3 shadow-lift",
            )}
          >
            {day.letter}
          </button>
        );
      })}
    </div>
  );
}

export function ColorPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {COLOR_NAMES.map((name) => (
        <button
          key={name}
          type="button"
          aria-pressed={value === name}
          aria-label={COLOR_LABELS[name]}
          title={COLOR_LABELS[name]}
          onClick={() => onChange(name)}
          className={clsx(
            "size-9 rounded-full border-[3px] border-sheet outline-2 transition-[outline-color]",
            value === name ? "outline-ink" : "outline-transparent",
          )}
          style={{ background: colorVar(name) }}
        />
      ))}
    </div>
  );
}

export function Switch({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex min-h-11 w-full items-center justify-between gap-4 text-left text-sm font-medium"
    >
      {label}
      <span
        aria-hidden
        className={clsx(
          "flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors duration-150",
          checked ? "bg-ink" : "bg-line-strong",
        )}
      >
        <span
          className={clsx(
            "size-5 rounded-full shadow-lift transition-transform duration-150",
            checked ? "translate-x-4 bg-on-ink" : "bg-paper",
          )}
        />
      </span>
    </button>
  );
}
