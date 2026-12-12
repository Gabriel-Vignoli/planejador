"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { toast } from "@/components/ui/toaster";
import type { Draft, ResourceName, Rows } from "@/lib/types";
import {
  apply,
  revert,
  sameRow,
  touched,
  type AnyRow,
  type Change,
} from "./optimistic";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init).catch(() => {
    throw new ApiError(0, "Sem conexão com a internet");
  });
  if (response.status === 401 && path !== "/api/login") {
    window.location.assign("/entrar");
    return new Promise<T>(() => {});
  }
  const body = await response.json().catch(() => null);
  if (!response.ok)
    throw new ApiError(response.status, body?.error ?? "Algo deu errado");
  return body as T;
}

export function send<T>(path: string, method: string, data?: unknown) {
  const body = data === undefined ? undefined : JSON.stringify(data);
  return request<T>(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body,
    // Deixa o pedido terminar com a aba fechando. O navegador só aceita até 64 KB.
    keepalive:
      document.visibilityState === "hidden" && (body?.length ?? 0) < 30_000,
  });
}

type Filter = {
  from?: string;
  to?: string;
  kind?: "routine" | "tracker" | "habit" | "care";
};

// As leituras pedidas no mesmo instante viram uma chamada só à API.
type Pending = {
  query: Filter & { resource: ResourceName };
  resolve: (rows: never) => void;
  reject: (error: unknown) => void;
};
let pending: Pending[] = [];

function load(query: Pending["query"]) {
  return new Promise<never[]>((resolve, reject) => {
    if (!pending.length)
      setTimeout(() => {
        const batch = pending;
        pending = [];
        const q = encodeURIComponent(JSON.stringify(batch.map((p) => p.query)));
        request<never[]>(`/api/data?q=${q}`).then(
          (results) => batch.forEach((p, i) => p.resolve(results[i])),
          (error) => batch.forEach((p) => p.reject(error)),
        );
      }, 0);
    pending.push({ query, resolve: resolve as Pending["resolve"], reject });
  });
}

export function useRows<K extends ResourceName>(
  resource: K,
  filter: Filter = {},
) {
  return useQuery({
    queryKey: ["data", resource, filter],
    queryFn: () => load({ resource, ...filter }) as Promise<Rows[K][]>,
    // Ao trocar de semana ou mês, mostra o anterior até o novo chegar.
    placeholderData: (previous) => previous,
  });
}

/** Valores que o banco preencheria, para a linha nova aparecer completa na hora. */
export const BLANK: { [K in ResourceName]: Draft<K> } = {
  items: {
    note: null,
    time: null,
    weekdays: [1, 2, 3, 4, 5, 6, 7],
    cue: null,
    swap: null,
    groupId: null,
    productId: null,
    endsOn: null,
    sort: 0,
  },
  checks: {},
  slips: { note: null },
  dayLogs: {
    label: null,
    note: null,
    water: 0,
    mood: null,
    energy: null,
    sleepMinutes: null,
    weightGrams: null,
  },
  tasks: {
    note: null,
    area: "work",
    priority: 0,
    day: null,
    time: null,
    doneOn: null,
    sort: 0,
  },
  events: { note: null, time: null, color: "amber", highlight: false },
  reminders: { day: null, doneOn: null },
  lists: { day: null },
  listItems: { quantity: null, done: false },
  meals: { note: null, eaten: false },
  groups: { color: "rose", sort: 0 },
  products: { note: null, toBuy: false },
  workoutTypes: { color: "moss" },
  workouts: {
    typeId: null,
    title: null,
    time: null,
    minutes: null,
    distanceMeters: null,
    note: null,
    done: false,
  },
  exercises: { sets: null, reps: null, weightGrams: null, sort: 0 },
  notes: { title: "", content: null, excerpt: "", drawing: [] },
  categories: { color: "moss", budgetCents: null, sort: 0 },
  expenses: { description: null, categoryId: null },
  bills: { categoryId: null, endsOn: null },
  billPayments: {},
  incomes: { received: false },
  accounts: { balanceCents: 0, sort: 0 },
  goals: { savedCents: 0, dueOn: null },
  rules: { note: null, sort: 0 },
};

/** Recursos em que gravar de novo atualiza a linha que já existe. */
const NATURAL_KEY: Partial<Record<ResourceName, string[]>> = {
  checks: ["itemId", "day"],
  dayLogs: ["day"],
  billPayments: ["billId", "month"],
};

type Action = {
  change: Change;
  run: () => Promise<unknown>;
  sync?: ResourceName[];
  /** Quem chama cuida de mostrar o erro. */
  silent?: boolean;
};

/**
 * Gravar de novo numa chave natural devolve a linha que já existia, com outro id.
 * Aqui fica o id verdadeiro, para desmarcar logo depois acertar o registro certo.
 */
const realIds = new Map<string, string>();
const realId = (id: string) => realIds.get(id) ?? id;

function learnIds(resource: ResourceName, sent: AnyRow[], stored: AnyRow[]) {
  const key = NATURAL_KEY[resource];
  if (!key) return;
  for (const row of sent) {
    const match = stored.find((other) => sameRow(other, row, key));
    if (match && match.id !== row.id) realIds.set(row.id, match.id);
  }
}

/**
 * Gravação otimista: a tela muda na hora e volta atrás se o servidor recusar.
 * As gravações saem em fila, na ordem dos cliques: quem depende de um registro
 * recém-criado (o gasto de uma categoria nova) sempre chega depois dele.
 */
export function useActions<K extends ResourceName>(resource: K) {
  const client = useQueryClient();
  const key = NATURAL_KEY[resource];
  const { mutateAsync } = useMutation({
    mutationKey: ["write", resource],
    scope: { id: "write" },
    mutationFn: (action: Action) => action.run(),
    onMutate: async ({ change }) => {
      const filter = { queryKey: ["data", resource] };
      await client.cancelQueries(filter);
      const before = client
        .getQueriesData<AnyRow[]>(filter)
        .map(
          ([queryKey, rows]) =>
            [queryKey, touched(rows ?? [], change, key)] as const,
        );
      client.setQueriesData<AnyRow[]>(
        filter,
        (rows) => rows && apply(rows, change, key),
      );
      return before;
    },
    onError: (error, { change, silent }, before) => {
      for (const [queryKey, rows] of before ?? [])
        client.setQueryData<AnyRow[]>(
          queryKey,
          (current) => current && revert(current, change, rows, key),
        );
      if (!silent)
        toast({ title: `Não salvou. ${error.message}`, tone: "error" });
    },
    onSettled: (_data, _error, { sync = [] }) => {
      // Com outra gravação na fila, recarregar agora apagaria a mudança dela da tela.
      if (client.isMutating({ mutationKey: ["write", resource] }) > 1) return;
      for (const name of [resource, ...sync])
        client.invalidateQueries({ queryKey: ["data", name] });
    },
  });

  return useMemo(() => {
    /** Termina com o erro, ou com null quando gravou. */
    const run = (action: Action) =>
      mutateAsync(action).then(
        () => null,
        (error: ApiError) => error,
      );

    const add = (input: Draft<K> | Draft<K>[]) => {
      const rows = (Array.isArray(input) ? input : [input]).map((row) => ({
        id: crypto.randomUUID() as string,
        ...row,
      })) as AnyRow[];
      const saved = run({
        change: { type: "upsert", rows, blank: BLANK[resource] },
        run: async () =>
          learnIds(
            resource,
            rows,
            await send<AnyRow[]>(`/api/data/${resource}`, "POST", rows),
          ),
      });
      return { ids: rows.map((row) => row.id), saved };
    };

    /** `base`: instante da versão editada; se outra já entrou, o servidor recusa. */
    const edit = (
      id: string,
      patch: Draft<K>,
      { base, silent }: { base?: string; silent?: boolean } = {},
    ) =>
      run({
        change: { type: "edit", id, patch },
        silent,
        run: () =>
          send(
            `/api/data/${resource}/${realId(id)}${base ? `?base=${encodeURIComponent(base)}` : ""}`,
            "PATCH",
            patch,
          ),
      });

    /** `sync`: recursos que o banco também muda por causa desta exclusão. */
    const remove = (id: string, sync: ResourceName[] = []) =>
      run({
        change: { type: "remove", id },
        run: () => send(`/api/data/${resource}/${realId(id)}`, "DELETE"),
        sync,
      });

    /** Apaga e oferece desfazer. Só para o que não tem nada pendurado. */
    const removeWithUndo = (row: Rows[K], title = "Apagado") => {
      void remove(row.id);
      toast({
        title,
        action: {
          label: "Desfazer",
          run: () => {
            const copy: Partial<Rows[K]> = { ...row };
            delete copy.createdAt;
            void add(copy as Draft<K>);
          },
        },
      });
    };

    return { add, edit, remove, removeWithUndo };
  }, [mutateAsync, resource]);
}

export type Me = {
  id: string;
  email: string;
  name: string;
  waterGoal: number;
  workoutGoal: number;
};

export const useMe = () =>
  useQuery({
    queryKey: ["me"],
    queryFn: () => request<Me>("/api/me"),
    staleTime: Infinity,
  });
