"use client";

import clsx from "clsx";
import { Copy, ListChecks, X } from "lucide-react";
import { useState } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import {
  addDays,
  dayMonth,
  dayNumber,
  weekdayName,
  weekdayShort,
  weekOf,
  weekTitle,
} from "@/lib/dates";
import { plural } from "@/lib/format";

type Dated = { id: string; day: string };

/** Escolha de vários registros e a lista dos que vão ser copiados. */
export function useCopy<T extends Dated>() {
  const [marked, setMarked] = useState<string[] | null>(null);
  const [copying, setCopying] = useState<T[] | null>(null);
  return {
    selecting: marked !== null,
    isMarked: (row: T) => !!marked?.includes(row.id),
    start: () => setMarked([]),
    stop: () => setMarked(null),
    /** Marca todos; se já estavam todos marcados, desmarca. */
    toggle: (rows: T[]) =>
      setMarked((current) => {
        const ids = rows.map((row) => row.id);
        const rest = (current ?? []).filter((id) => !ids.includes(id));
        return ids.every((id) => current?.includes(id))
          ? rest
          : [...rest, ...ids];
      }),
    copying,
    copy: (rows: T[]) => setCopying(rows),
    closeCopy: () => setCopying(null),
    finish: () => {
      setCopying(null);
      setMarked(null);
    },
  };
}

export type CopyState<T extends Dated> = ReturnType<typeof useCopy<T>>;

export function SelectButton({ onClick }: { onClick: () => void }) {
  return (
    <Button size="sm" icon={ListChecks} onClick={onClick}>
      Selecionar
    </Button>
  );
}

/** Barra fixa enquanto escolhe, acima do menu no celular. */
export function SelectionBar({
  count,
  onCopy,
  onCancel,
}: {
  count: number;
  onCopy: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 flex justify-center px-4 lg:bottom-6">
      <div
        role="group"
        aria-label="Seleção"
        className="pointer-events-auto flex items-center gap-2 rounded-full bg-paper py-1.5 pr-1.5 pl-4 shadow-float"
      >
        <span className="tabular pr-1 text-sm" aria-live="polite">
          {count ? `${count} na seleção` : "Toque no que quer copiar"}
        </span>
        <Button
          variant="primary"
          size="sm"
          icon={Copy}
          disabled={!count}
          onClick={onCopy}
        >
          Copiar
        </Button>
        <IconButton
          label="Cancelar seleção"
          icon={X}
          size="sm"
          variant="quiet"
          onClick={onCancel}
        />
      </div>
    </div>
  );
}

/** Para que dias copiar: a semana aberta e a seguinte. */
export function CopyDialog({
  title,
  rows,
  week,
  today,
  onClose,
  onCopy,
}: {
  title: string;
  rows: Dated[];
  week: string[];
  today: string;
  onClose: () => void;
  onCopy: (days: string[]) => void;
}) {
  const [chosen, setChosen] = useState<string[]>([]);
  // Copiar para o próprio dia não muda nada.
  const isSource = (day: string) => rows.every((row) => row.day === day);

  return (
    <Dialog
      open
      onClose={onClose}
      title="Copiar para outros dias"
      description={`${title}. O que já está no dia continua.`}
    >
      <div className="flex flex-col gap-5">
        {[week, weekOf(addDays(week[0], 7))].map((days) => {
          const ahead = days.filter((day) => day >= today);
          const target = (ahead.length ? ahead : days).filter(
            (day) => !isSource(day),
          );
          const all =
            target.length > 0 && target.every((day) => chosen.includes(day));
          const name = weekTitle(days[0]);
          return (
            <section key={days[0]} aria-label={`Semana de ${name}`}>
              <header className="mb-2 flex items-center justify-between gap-3">
                <h3 className="text-sm font-medium">{name}</h3>
                {target.length > 0 && (
                  <Button
                    size="sm"
                    variant="quiet"
                    aria-pressed={all}
                    onClick={() =>
                      setChosen((current) => {
                        const rest = current.filter(
                          (day) => !target.includes(day),
                        );
                        return all ? rest : [...rest, ...target];
                      })
                    }
                  >
                    {ahead.length > 0 && ahead.length < 7
                      ? "De hoje em diante"
                      : "Todos os dias"}
                  </Button>
                )}
              </header>
              <div className="grid grid-cols-7 gap-1.5">
                {days.map((day) => {
                  const on = chosen.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      aria-pressed={on}
                      aria-label={`${weekdayName(day)}, ${dayMonth(day)}`}
                      disabled={isSource(day)}
                      onClick={() =>
                        setChosen(
                          on
                            ? chosen.filter((other) => other !== day)
                            : [...chosen, day],
                        )
                      }
                      className={clsx(
                        "flex min-h-14 min-w-0 flex-col items-center justify-center rounded-xl transition-colors disabled:opacity-35",
                        on
                          ? "bg-ink text-on-ink"
                          : "bg-paper enabled:hover:bg-well",
                      )}
                    >
                      <span className="text-xs opacity-70">
                        {weekdayShort(day)}
                      </span>
                      <span className="tabular font-medium">
                        {dayNumber(day)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
      <footer className="mt-6 flex justify-end">
        <Button
          variant="primary"
          className="px-6"
          disabled={!chosen.length}
          onClick={() => onCopy([...chosen].sort())}
        >
          {chosen.length
            ? `Copiar para ${plural(chosen.length, "dia", "dias")}`
            : "Escolha os dias"}
        </Button>
      </footer>
    </Dialog>
  );
}
