"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Button } from "./button";

/** Falha ao carregar nunca vira "sem dados": diz o que houve e deixa tentar de novo. */
export function LoadError({ error }: { error: Error }) {
  const client = useQueryClient();
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-3 rounded-[20px] bg-sheet p-6"
    >
      <h2 className="text-lg font-semibold">Não deu para carregar</h2>
      <p className="text-sm text-ink-2">
        {error.message}. Nada do que você salvou foi perdido.
      </p>
      <Button variant="primary" onClick={() => client.refetchQueries()}>
        Tentar de novo
      </Button>
    </div>
  );
}
