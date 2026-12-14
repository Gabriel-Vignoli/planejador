"use client";

import clsx from "clsx";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Ring } from "@/components/ui/progress";
import {
  dayMonth,
  dayNumber,
  weekdayName,
  weekdayShort,
  weekOf,
} from "@/lib/dates";
import { percent } from "@/lib/format";

/** Título do período com anterior, próximo e a volta para hoje. */
export function DateNav({
  title,
  unit,
  onStep,
  onToday,
  isToday,
  children,
  as: Title = "h1",
}: {
  title: string;
  /** "semana", "mês" ou "dia": entra no nome dos botões. */
  unit: string;
  onStep: (direction: 1 | -1) => void;
  onToday: () => void;
  isToday: boolean;
  children?: ReactNode;
  as?: "h1" | "h2";
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <Title
        className={
          Title === "h1"
            ? "text-[26px] leading-tight font-semibold tracking-[-0.01em]"
            : "text-[15px] font-medium"
        }
      >
        {title}
      </Title>
      <div className="flex items-center gap-1.5">
        <IconButton
          size="sm"
          label={`Voltar um ${unit}`.replace("um semana", "uma semana")}
          icon={ChevronLeft}
          onClick={() => onStep(-1)}
        />
        <IconButton
          size="sm"
          label={`Avançar um ${unit}`.replace("um semana", "uma semana")}
          icon={ChevronRight}
          onClick={() => onStep(1)}
        />
        {!isToday && (
          <Button size="sm" onClick={onToday}>
            Hoje
          </Button>
        )}
      </div>
      {children && (
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">{children}</div>
      )}
    </div>
  );
}

export function WeekStrip({
  day,
  today,
  onSelect,
  progress,
  caption,
}: {
  day: string;
  today: string;
  onSelect: (day: string) => void;
  progress: (day: string) => number;
  caption?: (day: string) => string | null | undefined;
}) {
  return (
    <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5">
      {weekOf(day).map((date) => {
        const selected = date === day;
        const value = progress(date);
        const note = caption?.(date);
        return (
          <button
            key={date}
            type="button"
            onClick={() => onSelect(date)}
            aria-pressed={selected}
            aria-label={`${weekdayName(date)}, ${dayMonth(date)}, ${percent(value)} feito`}
            className={clsx(
              "flex min-w-0 flex-col items-center gap-1.5 rounded-2xl py-3 transition-colors duration-150",
              selected ? "bg-ink text-on-ink" : "bg-sheet hover:bg-paper",
            )}
          >
            <span
              className={clsx(
                "text-xs",
                !selected && "text-ink-3",
                date === today && "font-semibold",
                date === today && !selected && "text-ink!",
              )}
            >
              {date === today ? "Hoje" : weekdayShort(date)}
            </span>
            <Ring value={value}>{dayNumber(date)}</Ring>
            {caption && (
              <span
                className={clsx(
                  "w-full truncate px-1 text-[11px]",
                  !selected && "text-ink-3",
                )}
              >
                {note || " "}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
