"use client";

import clsx from "clsx";
import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import { useEditor } from "@/components/editor/editor";
import { ItemRow } from "@/components/item-row";
import { Button, IconButton } from "@/components/ui/button";
import { Card, CardHeader, Suggestions } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { toast } from "@/components/ui/toaster";
import { useActions, useMe } from "@/lib/client/data";
import { useDayLog, type useWeek } from "@/lib/client/items";
import { isScheduled, itemProgress } from "@/lib/domain/day";
import { duration, parseHours } from "@/lib/format";
import type { Rows } from "@/lib/types";

const MOODS = ["Péssimo", "Ruim", "Normal", "Bom", "Ótimo"].map(
  (label, index) => ({ value: index + 1, label }),
);
const ENERGY = ["Esgotado", "Cansado", "Normal", "Disposto", "Com tudo"].map(
  (hint, index) => ({ value: index + 1, label: String(index + 1), hint }),
);

export function Trackers({
  day,
  week,
}: {
  day: string;
  week: ReturnType<typeof useWeek>;
}) {
  const openEditor = useEditor();
  const { add } = useActions("items");
  const { log, ready, save } = useDayLog(day);
  const trackers = week.items.filter((item) => item.kind === "tracker");
  const scheduled = trackers.filter((item) => isScheduled(item, day));
  const { done, total } = itemProgress(trackers, week.checks, day);

  return (
    <Card>
      <CardHeader title="Acompanhar" meta={total ? `${done}/${total}` : null}>
        <IconButton
          label="Novo acompanhamento"
          icon={Plus}
          size="sm"
          variant="primary"
          onClick={() =>
            openEditor({
              resource: "items",
              initial: {
                kind: "tracker",
                startsOn: day,
                weekdays: [1, 2, 3, 4, 5, 6, 7],
              },
            })
          }
        />
      </CardHeader>
      {scheduled.length > 0 ? (
        <ul>
          {scheduled.map((item) => (
            <ItemRow key={item.id} item={item} day={day} source={week} />
          ))}
        </ul>
      ) : (
        !trackers.length && (
          <Suggestions
            options={["Creatina", "Vitamina D", "Whey", "Ler 10 páginas"]}
            onPick={(title) => add({ kind: "tracker", title, startsOn: day })}
          />
        )
      )}
      <div
        inert={!ready}
        aria-busy={!ready}
        className={clsx(
          "mt-4 flex flex-col gap-5 border-t border-line pt-4 transition-opacity",
          !ready && "opacity-45",
        )}
      >
        <Water log={log} save={save} />
        <Scale
          label="Humor"
          value={log?.mood ?? null}
          options={MOODS}
          onChange={(mood) => save({ mood })}
        />
        <Scale
          label="Energia"
          value={log?.energy ?? null}
          options={ENERGY}
          onChange={(energy) => save({ energy })}
        />
        <Sleep key={day} log={log} save={save} />
      </div>
    </Card>
  );
}

type LogProps = {
  log: Rows["dayLogs"] | undefined;
  save: ReturnType<typeof useDayLog>["save"];
};

function Water({ log, save }: LogProps) {
  const goal = useMe().data?.waterGoal ?? 8;
  const water = log?.water ?? 0;
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between text-sm">
        <h3 className="font-medium">Água</h3>
        <span className="tabular text-[13px] text-ink-3">
          {water} de {goal} copos
        </span>
      </div>
      <div className="flex items-center gap-2">
        <IconButton
          label="Tirar um copo"
          icon={Minus}
          size="sm"
          disabled={water === 0}
          onClick={() => save({ water: water - 1 })}
        />
        <div aria-hidden className="flex h-8 flex-1 items-end gap-1">
          {Array.from({ length: Math.max(goal, water) }, (_, index) => (
            <span
              key={index}
              className="h-full flex-1 rounded-[5px] transition-colors duration-200"
              style={{
                background: index < water ? "var(--c-slate)" : "var(--stone)",
              }}
            />
          ))}
        </div>
        <IconButton
          label="Mais um copo"
          icon={Plus}
          size="sm"
          disabled={water >= 40}
          onClick={() => save({ water: water + 1 })}
        />
      </div>
    </div>
  );
}

function Scale({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: number | null;
  options: { value: number; label: string; hint?: string }[];
  onChange: (value: number | null) => void;
}) {
  const current = options.find((option) => option.value === value);
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between text-sm">
        <h3 className="font-medium">{label}</h3>
        {current?.hint && (
          <span className="text-[13px] text-ink-3">{current.hint}</span>
        )}
      </div>
      <Segmented
        stretch
        label={label}
        value={value}
        options={options}
        onChange={(next) => onChange(next === value ? null : next)}
      />
    </div>
  );
}

function Sleep({ log, save }: LogProps) {
  const [text, setText] = useState<string | null>(null);
  const minutes = log?.sleepMinutes ?? null;

  function commit() {
    if (text === null) return;
    const value = parseHours(text);
    if (!text.trim()) save({ sleepMinutes: null });
    else if (value !== null) save({ sleepMinutes: value });
    else toast({ title: "Use um formato como 7h30", tone: "error" });
    setText(null);
  }

  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <h3 className="font-medium">Sono</h3>
      {text === null ? (
        <Button
          size="sm"
          onClick={() => setText(minutes ? duration(minutes) : "")}
        >
          {minutes === null ? "Anotar horas" : duration(minutes)}
        </Button>
      ) : (
        <Input
          autoFocus
          aria-label="Horas de sono"
          placeholder="7h30"
          value={text}
          className="h-9! w-28! text-right"
          onChange={(event) => setText(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Enter") commit();
            if (event.key === "Escape") setText(null);
          }}
        />
      )}
    </div>
  );
}
