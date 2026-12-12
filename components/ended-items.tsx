"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useActions, useRows } from "@/lib/client/data";
import { dayMonthShort } from "@/lib/dates";
import type { Item } from "@/lib/types";

/** O que foi encerrado: dá para retomar, ou apagar junto com o histórico. */
export function EndedItems({
  today,
  kinds,
}: {
  today: string;
  kinds: Item["kind"][];
}) {
  const { data = [] } = useRows("items");
  const { edit, remove } = useActions("items");
  const [deleting, setDeleting] = useState<Item | null>(null);
  const items = data.filter(
    (item) =>
      kinds.includes(item.kind) && item.endsOn !== null && item.endsOn < today,
  );
  if (!items.length) return null;
  return (
    <Card>
      <CardHeader title="Encerrados" meta={items.length} />
      <ul className="divide-y divide-line">
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-2 py-2">
            <span className="min-w-0 flex-1 break-words text-ink-2">
              {item.title}
              <span className="block text-[13px] text-ink-3">
                {dayMonthShort(item.startsOn)} a {dayMonthShort(item.endsOn!)}
              </span>
            </span>
            <Button
              size="sm"
              onClick={() => void edit(item.id, { endsOn: null })}
            >
              Retomar
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() => setDeleting(item)}
            >
              Apagar
            </Button>
          </li>
        ))}
      </ul>
      {deleting && (
        <ConfirmDialog
          open
          onClose={() => setDeleting(null)}
          title="Apagar de vez?"
          description={`O histórico de "${deleting.title}" some junto e não dá para desfazer.`}
          confirmLabel="Apagar"
          onConfirm={() => void remove(deleting.id, ["checks", "slips"])}
        />
      )}
    </Card>
  );
}
