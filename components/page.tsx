"use client";

import clsx from "clsx";
import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/card";
import { LoadError } from "@/components/ui/load-error";
import { useSelectedDay } from "@/lib/client/today";

type DayProps = ReturnType<typeof useSelectedDay>;

/** Espera o dia do aparelho existir antes de montar a tela que depende dele. */
export function WithDay({
  children,
}: {
  children: (props: DayProps) => ReactNode;
}) {
  const props = useSelectedDay();
  return props.day ? children(props) : <PageSkeleton />;
}

export function PageSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy>
      <Skeleton className="h-10 w-56" />
      <Skeleton className="h-40" />
      <Skeleton className="h-80" />
    </div>
  );
}

type QueryState = {
  data: unknown;
  error: Error | null;
  isPlaceholderData?: boolean;
};

/** Um único lugar decide entre carregando, erro e a tela pronta. */
export function Loaded({
  queries,
  children,
}: {
  queries: QueryState[];
  children: () => ReactNode;
}) {
  // Com dado na tela, uma falha ao atualizar não derruba o que já se vê.
  const missing = queries.filter((query) => query.data === undefined);
  const error = missing.find((query) => query.error)?.error;
  if (error) return <LoadError error={error} />;
  if (missing.length) return <PageSkeleton />;
  return (
    <Stale when={queries.some((query) => query.isPlaceholderData)}>
      {children()}
    </Stale>
  );
}

/** Enquanto o período novo não chega, o anterior aparece apagado e não aceita toque. */
export function Stale({
  when,
  children,
}: {
  when: boolean;
  children: ReactNode;
}) {
  return (
    <div
      inert={when}
      aria-busy={when}
      className={clsx(
        "flex flex-col gap-4 transition-opacity duration-150",
        when && "opacity-45 delay-150",
      )}
    >
      {children}
    </div>
  );
}

export function PageTitle({
  children,
  action,
}: {
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex min-h-10 flex-wrap items-center justify-between gap-3">
      <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.01em]">
        {children}
      </h1>
      {action}
    </div>
  );
}
