"use client";

import { useState } from "react";
import { Stones } from "@/components/today/stones";
import { Button } from "@/components/ui/button";
import { Dot } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { useDayLog } from "@/lib/client/items";
import { colorVar } from "@/lib/colors";
import { dayMonth, weekdayName } from "@/lib/dates";
import {
  AREAS,
  ratio,
  sumProgress,
  type AreaKey,
  type Progress,
} from "@/lib/domain/day";
import { percent } from "@/lib/format";

export function Hero({
  day,
  progress,
}: {
  day: string;
  progress: Record<AreaKey, Progress>;
}) {
  const total = sumProgress(Object.values(progress));
  return (
    <section
      aria-label="Resumo do dia"
      className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-5 rounded-[28px] bg-sheet p-5 sm:p-7 lg:grid-cols-[1fr_auto_1fr] lg:gap-x-12"
    >
      <div className="min-w-0">
        <h1 className="text-[34px] leading-none font-semibold tracking-[-0.02em] sm:text-[44px]">
          {weekdayName(day)}
        </h1>
        <p className="mt-2 text-ink-2">{dayMonth(day)}</p>
        <DayLabel key={day} day={day} />
      </div>
      <Stones
        progress={progress}
        className="h-32 sm:h-40 lg:order-none lg:h-48"
      />
      <div className="col-span-2 sm:max-w-sm lg:col-span-1 lg:w-full lg:justify-self-end">
        <p className="flex items-baseline gap-2.5">
          <span className="tabular text-[44px] leading-none font-semibold tracking-[-0.02em] sm:text-[52px]">
            {percent(ratio(total))}
          </span>
          <span className="tabular text-sm text-ink-3">
            {total.total
              ? `${total.done} de ${total.total} feitos`
              : "nada planejado ainda"}
          </span>
        </p>
        <ul className="mt-3 grid grid-cols-2 gap-x-6 text-sm sm:grid-cols-1">
          {AREAS.map((area) => {
            const part = progress[area.key];
            return (
              <li key={area.key} className="flex items-center gap-2.5 py-0.75">
                <Dot color={colorVar(area.color)} />
                <span className="flex-1 text-ink-2">{area.label}</span>
                <span className="tabular font-medium">
                  {part.total ? `${part.done}/${part.total}` : "livre"}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/** Nome que a pessoa dá ao dia: "Dia de prova", "Folga". */
function DayLabel({ day }: { day: string }) {
  const { log, ready, save } = useDayLog(day);
  const [text, setText] = useState<string | null>(null);
  if (text === null)
    return (
      <Button
        size="sm"
        variant={log?.label ? "soft" : "quiet"}
        className={log?.label ? "mt-3 max-w-full" : "mt-3 -ml-3"}
        disabled={!ready}
        onClick={() => setText(log?.label ?? "")}
      >
        <span className="truncate">{log?.label ?? "Dar um nome ao dia"}</span>
      </Button>
    );
  const commit = () => {
    if (text.trim() !== (log?.label ?? ""))
      save({ label: text.trim() || null });
    setText(null);
  };
  return (
    <Input
      autoFocus
      aria-label="Nome do dia"
      placeholder="Dia de prova"
      maxLength={60}
      value={text}
      className="mt-3 h-9! max-w-56"
      onChange={(event) => setText(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") commit();
        if (event.key === "Escape") setText(null);
      }}
    />
  );
}
