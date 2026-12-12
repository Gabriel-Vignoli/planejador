"use client";

import clsx from "clsx";
import { ChevronLeft, Plus, Trash2 } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { Loaded } from "@/components/page";
import { Button, IconButton } from "@/components/ui/button";
import { Card, CardHeader, Empty, Skeleton } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useActions, useRows } from "@/lib/client/data";
import { forgetNote } from "@/lib/client/note-saver";
import { useToday } from "@/lib/client/today";
import { localDay, relativeDay } from "@/lib/dates";
import type { Rows } from "@/lib/types";

// O editor é a parte mais pesada do app: só carrega nesta tela.
const NoteEditor = dynamic(
  () => import("./note-editor").then((module) => module.NoteEditor),
  { ssr: false, loading: () => <Skeleton className="h-[70dvh]" /> },
);

export function NotebookPage() {
  const query = useRows("notes");
  const { add, remove } = useActions("notes");
  const [chosen, setChosen] = useState<string | null>(null);
  // Página recém-criada, que ainda pode não ter chegado à lista.
  const [created, setCreated] = useState<string | null>(null);
  // No celular a lista e a página aberta ocupam a tela uma de cada vez.
  const [reading, setReading] = useState(false);
  const [deleting, setDeleting] = useState<Rows["notes"] | null>(null);

  function create() {
    const { ids, saved } = add({ updatedAt: new Date().toISOString() });
    setChosen(ids[0]);
    setCreated(ids[0]);
    // Gravada ou recusada, a lista já diz se ela existe.
    void saved.then(() => setCreated(null));
    setReading(true);
  }

  return (
    <Loaded queries={[query]}>
      {() => {
        const notes = [...query.data!].sort((a, b) =>
          b.updatedAt.localeCompare(a.updatedAt),
        );
        const found = notes.find((row) => row.id === chosen);
        // Mostrar outra página neste intervalo faria o texto novo cair nela.
        const arriving = !found && chosen !== null && chosen === created;
        const note = found ?? (arriving ? undefined : notes[0]);
        return (
          <div className="grid items-start gap-4 lg:grid-cols-[17rem_1fr]">
            <h1 className="sr-only">Caderno</h1>
            <Pages
              notes={notes}
              openId={note?.id}
              className={clsx(reading && "hidden lg:block")}
              onCreate={create}
              onOpen={(id) => {
                setChosen(id);
                setReading(true);
              }}
            />
            {arriving ? (
              <Skeleton className="h-[70dvh]" />
            ) : note ? (
              <div className={clsx("min-w-0", !reading && "hidden lg:block")}>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <Button
                    size="sm"
                    icon={ChevronLeft}
                    className="lg:hidden"
                    onClick={() => setReading(false)}
                  >
                    Páginas
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    icon={Trash2}
                    className="ml-auto"
                    onClick={() => setDeleting(note)}
                  >
                    Apagar página
                  </Button>
                </div>
                <KeepOpen id={note.id} chosen={chosen} onKeep={setChosen} />
                <NoteEditor key={note.id} note={note} />
              </div>
            ) : (
              <Card>
                <Empty
                  action={
                    <Button variant="primary" icon={Plus} onClick={create}>
                      Primeira página
                    </Button>
                  }
                >
                  Escreva, faça listas e desenhe por cima. Tudo salva sozinho.
                </Empty>
              </Card>
            )}
            {deleting && (
              <ConfirmDialog
                open
                onClose={() => setDeleting(null)}
                title="Apagar esta página?"
                description={`"${deleting.title || "Sem título"}" some com o texto e os desenhos, e não dá para desfazer.`}
                confirmLabel="Apagar"
                onConfirm={() => {
                  setChosen(null);
                  setCreated(null);
                  setReading(false);
                  forgetNote(deleting.id);
                  void remove(deleting.id);
                }}
              />
            )}
          </div>
        );
      }}
    </Loaded>
  );
}

/**
 * Fixa a página aberta por padrão. Sem isso, salvar outra página mudaria a
 * ordem da lista e trocaria o editor debaixo de quem está escrevendo.
 */
function KeepOpen({
  id,
  chosen,
  onKeep,
}: {
  id: string;
  chosen: string | null;
  onKeep: (id: string) => void;
}) {
  useEffect(() => {
    if (chosen !== id) onKeep(id);
  }, [id, chosen, onKeep]);
  return null;
}

function Pages({
  notes,
  openId,
  className,
  onCreate,
  onOpen,
}: {
  notes: Rows["notes"][];
  openId: string | undefined;
  className?: string;
  onCreate: () => void;
  onOpen: (id: string) => void;
}) {
  const today = useToday();
  return (
    <Card className={className}>
      <CardHeader title="Páginas">
        <IconButton
          label="Nova página"
          icon={Plus}
          size="sm"
          variant="primary"
          onClick={onCreate}
        />
      </CardHeader>
      {notes.length ? (
        <ul className="flex flex-col gap-1.5">
          {notes.map((note) => (
            <li key={note.id}>
              <button
                type="button"
                aria-current={note.id === openId ? "true" : undefined}
                onClick={() => onOpen(note.id)}
                className={clsx(
                  "block min-h-13 w-full rounded-xl px-3.5 py-2.5 text-left transition-colors",
                  note.id === openId
                    ? "bg-paper shadow-lift lg:bg-ink lg:text-on-ink"
                    : "bg-paper hover:bg-well",
                )}
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 truncate font-medium">
                    {note.title || "Sem título"}
                  </span>
                  <span className="shrink-0 text-xs opacity-70">
                    {relativeDay(localDay(new Date(note.updatedAt)), today)}
                  </span>
                </span>
                {note.excerpt && (
                  <span className="mt-0.5 block truncate text-[13px] opacity-70">
                    {note.excerpt}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>Nenhuma página ainda.</Empty>
      )}
    </Card>
  );
}
