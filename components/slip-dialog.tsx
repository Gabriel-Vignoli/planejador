"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/field";
import { useActions } from "@/lib/client/data";
import { dayMonthShort } from "@/lib/dates";
import type { Item } from "@/lib/types";

export function SlipDialog({
  item,
  initialDay,
  today,
  onClose,
}: {
  item: Item;
  initialDay: string;
  today: string;
  onClose: () => void;
}) {
  const { add } = useActions("slips");
  const [day, setDay] = useState(initialDay);
  const [note, setNote] = useState("");
  const valid = !!day && day <= today && day >= item.startsOn;
  return (
    <Dialog
      open
      onClose={onClose}
      title="Anotar recaída"
      description="Saber o que levou a isso vale mais que a contagem perdida."
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!valid) return;
          add({ itemId: item.id, day, note: note.trim() || null });
          onClose();
        }}
      >
        <Field
          label="Dia"
          htmlFor="slip-day"
          error={
            valid
              ? undefined
              : `Use um dia entre ${dayMonthShort(item.startsOn)} e hoje`
          }
        >
          <Input
            id="slip-day"
            type="date"
            value={day}
            min={item.startsOn}
            max={today}
            onChange={(event) => setDay(event.target.value)}
          />
        </Field>
        <Field label="O que aconteceu antes" htmlFor="slip-note">
          <Textarea
            id="slip-note"
            value={note}
            maxLength={2000}
            placeholder="Cansaço, tédio, estava com alguém"
            onChange={(event) => setNote(event.target.value)}
          />
        </Field>
        <Button type="submit" variant="primary" className="self-end px-6">
          Anotar
        </Button>
      </form>
    </Dialog>
  );
}
