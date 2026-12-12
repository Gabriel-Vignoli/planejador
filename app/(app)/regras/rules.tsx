"use client";

import { ArrowDown, ArrowUp, Pencil, Plus } from "lucide-react";
import { useEditor } from "@/components/editor/editor";
import { Loaded, PageTitle } from "@/components/page";
import { Button, IconButton } from "@/components/ui/button";
import { Card, Empty, Suggestions } from "@/components/ui/card";
import { useActions, useRows } from "@/lib/client/data";

export function RulesPage() {
  const openEditor = useEditor();
  const query = useRows("rules");
  const { add, edit } = useActions("rules");
  const rules = [...(query.data ?? [])].sort((a, b) => a.sort - b.sort);

  /** Renumera tudo: a ordem fica certa mesmo com números repetidos. */
  function move(from: number, to: number) {
    const next = [...rules];
    next.splice(to, 0, ...next.splice(from, 1));
    next.forEach((rule, index) => {
      if (rule.sort !== index) void edit(rule.id, { sort: index });
    });
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <PageTitle
        action={
          <Button
            variant="primary"
            icon={Plus}
            onClick={() =>
              openEditor({
                resource: "rules",
                initial: { sort: (rules.at(-1)?.sort ?? -1) + 1 },
              })
            }
          >
            Regra
          </Button>
        }
      >
        Minhas regras
      </PageTitle>
      <Loaded queries={[query]}>
        {() =>
          rules.length ? (
            <ol className="flex flex-col gap-3">
              {rules.map((rule, index) => (
                <li
                  key={rule.id}
                  className="flex items-start gap-4 rounded-[20px] bg-sheet p-5"
                >
                  <span
                    aria-hidden
                    className="tabular w-7 shrink-0 text-2xl leading-7 font-semibold text-ink-3"
                  >
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-lg leading-7 font-medium break-words">
                      {rule.title}
                    </h2>
                    {rule.note && (
                      <p className="mt-1 max-w-prose text-sm whitespace-pre-line text-ink-2">
                        {rule.note}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <IconButton
                      label="Subir"
                      icon={ArrowUp}
                      size="sm"
                      variant="quiet"
                      disabled={index === 0}
                      onClick={() => move(index, index - 1)}
                    />
                    <IconButton
                      label="Descer"
                      icon={ArrowDown}
                      size="sm"
                      variant="quiet"
                      disabled={index === rules.length - 1}
                      onClick={() => move(index, index + 1)}
                    />
                    <IconButton
                      label={`Editar ${rule.title}`}
                      icon={Pencil}
                      size="sm"
                      variant="quiet"
                      onClick={() =>
                        openEditor({ resource: "rules", row: rule })
                      }
                    />
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <Card>
              <Empty
                action={
                  <Suggestions
                    options={[
                      "Nunca falhar dois dias seguidos",
                      "Guardar primeiro, gastar depois",
                      "Celular longe na hora de estudar",
                    ]}
                    onPick={(title) => add({ title })}
                  />
                }
              >
                Escreva as decisões que você já tomou, para não precisar decidir
                de novo na hora difícil.
              </Empty>
            </Card>
          )
        }
      </Loaded>
    </div>
  );
}
