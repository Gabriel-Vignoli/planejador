"use client";

import { Archive, Pencil, SkipForward, Undo2 } from "lucide-react";
import type { ReactNode } from "react";
import { useEditor } from "@/components/editor/editor";
import { CheckRow } from "@/components/ui/check";
import { RowMenu } from "@/components/ui/menu";
import { toast } from "@/components/ui/toaster";
import { useActions } from "@/lib/client/data";
import type { useItems } from "@/lib/client/items";
import { useToday } from "@/lib/client/today";
import { addDays } from "@/lib/dates";
import { statusOf } from "@/lib/domain/day";
import type { Item } from "@/lib/types";

type Recurring = Pick<
  ReturnType<typeof useItems>,
  "checks" | "toggle" | "toggleSkip"
>;

/** Linha de qualquer item que se marca no dia: rotina, hábito, cuidado ou acompanhamento. */
export function ItemRow({
  item,
  day,
  source,
  lead,
  detail,
}: {
  item: Item;
  day: string;
  source: Recurring;
  lead?: ReactNode;
  detail?: ReactNode;
}) {
  const openEditor = useEditor();
  const today = useToday();
  const { edit } = useActions("items");
  const status = statusOf(source.checks, item.id, day);
  const skipped = status === "skip";
  return (
    <CheckRow
      checked={status === "done"}
      skipped={skipped}
      onChange={() => source.toggle(item, day)}
      title={item.title}
      detail={detail ?? item.note}
      lead={lead}
    >
      <RowMenu
        label={item.title}
        items={[
          {
            label: "Editar",
            icon: Pencil,
            onSelect: () => openEditor({ resource: "items", row: item }),
          },
          {
            label: skipped ? "Não pular" : "Pular neste dia",
            icon: skipped ? Undo2 : SkipForward,
            onSelect: () => source.toggleSkip(item, day),
          },
          // Item que começou hoje não tem passado para guardar: é só apagar.
          item.startsOn < today && {
            label: "Encerrar",
            icon: Archive,
            onSelect: () => {
              // Termina ontem: o passado fica, de hoje em diante ele some.
              void edit(item.id, { endsOn: addDays(today, -1) });
              toast({
                title: "Encerrado. O histórico continua guardado",
                action: {
                  label: "Desfazer",
                  run: () => void edit(item.id, { endsOn: null }),
                },
              });
            },
          },
        ]}
      />
    </CheckRow>
  );
}
