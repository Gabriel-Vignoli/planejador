"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useSyncExternalStore } from "react";
import { isDay, localDay } from "@/lib/dates";

function subscribe(notify: () => void) {
  // Confere a virada do dia de tempos em tempos e quando a pessoa volta para a aba.
  const timer = setInterval(notify, 30_000);
  document.addEventListener("visibilitychange", notify);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", notify);
  };
}

/** Dia de hoje no fuso do aparelho. Vazio enquanto a página vem do servidor. */
export const useToday = () =>
  useSyncExternalStore(
    subscribe,
    () => localDay(),
    () => "",
  );

/** Dia aberto na tela. Fica no endereço, para voltar e recarregar no mesmo lugar. */
export function useSelectedDay() {
  const today = useToday();
  const router = useRouter();
  const pathname = usePathname();
  const param = useSearchParams().get("dia");
  const day = isDay(param) ? param : today;
  const setDay = useCallback(
    (next: string) =>
      router.replace(next === today ? pathname : `${pathname}?dia=${next}`, {
        scroll: false,
      }),
    [router, pathname, today],
  );
  return { today, day, setDay };
}
