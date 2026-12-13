"use client";

import { useIsMutating, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import {
  Repeat,
  BookOpen,
  CalendarDays,
  Droplets,
  Dumbbell,
  Ellipsis,
  ListTodo,
  Moon,
  Scale,
  Settings,
  Sun,
  Sunrise,
  Utensils,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Logo } from "@/components/logo";
import { IconButton } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { flushNotes, hasUnsavedNotes } from "@/lib/client/note-saver";
import { setTheme, useTheme } from "@/lib/client/theme";

type Tab = { href: string; label: string; icon: LucideIcon };

const TABS: Tab[] = [
  { href: "/", label: "Hoje", icon: Sunrise },
  { href: "/habitos", label: "Hábitos", icon: Repeat },
  { href: "/tarefas", label: "Tarefas", icon: ListTodo },
  { href: "/calendario", label: "Calendário", icon: CalendarDays },
  { href: "/comida", label: "Comida", icon: Utensils },
  { href: "/cuidados", label: "Cuidados", icon: Droplets },
  { href: "/treino", label: "Treino", icon: Dumbbell },
  { href: "/dinheiro", label: "Dinheiro", icon: Wallet },
  { href: "/caderno", label: "Caderno", icon: BookOpen },
  { href: "/regras", label: "Regras", icon: Scale },
];
const ON_PHONE = ["/", "/habitos", "/tarefas", "/dinheiro"];
const SETTINGS: Tab = { href: "/ajustes", label: "Ajustes", icon: Settings };

const isCurrent = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname.startsWith(href);

export function Shell({ children }: { children: ReactNode }) {
  useFreshOnRestore();
  return (
    <>
      <a
        href="#conteudo"
        className="fixed top-2 left-2 z-70 -translate-y-20 rounded-full bg-ink px-4 py-2 text-on-ink focus:translate-y-0"
      >
        Pular para o conteúdo
      </a>
      <TopNav />
      <PhoneBrand />
      <main
        id="conteudo"
        className="mx-auto max-w-[1240px] px-4 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:px-6 lg:pt-2 lg:pb-16"
      >
        {children}
      </main>
      <OfflineNotice />
      <BottomNav />
    </>
  );
}

/** Voltar no navegador pode reviver a página inteira, com os dados de quem já saiu. */
function useFreshOnRestore() {
  useEffect(() => {
    const reload = (event: PageTransitionEvent) =>
      event.persisted && window.location.reload();
    window.addEventListener("pageshow", reload);
    return () => window.removeEventListener("pageshow", reload);
  }, []);
}

/** No celular não há barra no topo: a marca aparece só na tela Hoje. */
function PhoneBrand() {
  if (usePathname() !== "/") return null;
  return (
    <div className="flex items-center gap-2.5 px-5 pt-[max(1rem,env(safe-area-inset-top))] sm:px-7 lg:hidden">
      <Logo className="size-7" />
      <span className="text-xl leading-none font-semibold tracking-[-0.03em]">
        pedradia
      </span>
    </div>
  );
}

function TopNav() {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-20 hidden bg-bench/90 backdrop-blur-sm lg:block">
      <div className="mx-auto flex max-w-[1240px] items-center gap-3 px-6 py-4">
        <Link
          href="/"
          aria-label="Pedradia"
          className="flex h-11 shrink-0 items-center gap-2.5 rounded-xl pr-2"
        >
          <Logo className="size-8" />
          <span className="text-[22px] leading-none font-semibold tracking-[-0.03em] max-xl:hidden">
            pedradia
          </span>
        </Link>
        <nav
          aria-label="Principal"
          className="min-w-0 overflow-x-auto rounded-full bg-sheet p-1 [scrollbar-width:none]"
        >
          <ul className="flex">
            {TABS.map((tab) => (
              <li key={tab.href}>
                <Link
                  href={tab.href}
                  aria-current={
                    isCurrent(pathname, tab.href) ? "page" : undefined
                  }
                  className={clsx(
                    "flex h-9 items-center rounded-full px-3.5 text-sm font-medium transition-colors duration-150",
                    isCurrent(pathname, tab.href)
                      ? "bg-ink text-on-ink"
                      : "text-ink-2 hover:text-ink",
                  )}
                >
                  {tab.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <SyncStatus />
          <ThemeToggle />
          <Link
            href={SETTINGS.href}
            aria-label={SETTINGS.label}
            title={SETTINGS.label}
            aria-current={pathname === SETTINGS.href ? "page" : undefined}
            className="inline-flex size-10 items-center justify-center rounded-full text-ink-2 transition-colors hover:bg-ink/6 hover:text-ink aria-[current]:bg-ink aria-[current]:text-on-ink"
          >
            <Settings size={18} strokeWidth={1.75} aria-hidden />
          </Link>
        </div>
      </div>
    </header>
  );
}

function ThemeToggle() {
  const theme = useTheme();
  function toggle() {
    const dark =
      theme === "dark" ||
      (theme === "system" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    setTheme(dark ? "light" : "dark");
  }
  return (
    <IconButton
      label="Trocar entre claro e escuro"
      icon={theme === "dark" ? Moon : Sun}
      variant="quiet"
      onClick={toggle}
    />
  );
}

function subscribeOnline(notify: () => void) {
  window.addEventListener("online", notify);
  window.addEventListener("offline", notify);
  return () => {
    window.removeEventListener("online", notify);
    window.removeEventListener("offline", notify);
  };
}
const useOnline = () =>
  useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );

/** No celular não há barra no topo: o aviso flutua sobre a de baixo. */
function OfflineNotice() {
  if (useOnline()) return null;
  return (
    <p
      role="status"
      className="fixed inset-x-4 top-[max(0.5rem,env(safe-area-inset-top))] z-30 mx-auto w-fit rounded-full bg-ink px-4 py-2 text-center text-[13px] text-on-ink shadow-float lg:hidden"
    >
      Sem internet. Salva quando voltar, não feche o app
    </p>
  );
}

/** Só aparece quando há algo a dizer: gravando, ou sem internet. */
function SyncStatus() {
  const writing = useIsMutating({ mutationKey: ["write"] }) > 0;
  const client = useQueryClient();
  const online = useOnline();

  // Fechar a aba com gravação na fila perderia o que foi digitado.
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      const unsaved = hasUnsavedNotes();
      flushNotes();
      if (unsaved || client.isMutating({ mutationKey: ["write"] }))
        event.preventDefault();
    };
    // No celular a aba some sem avisar: grava assim que sai da frente.
    const hide = () => document.visibilityState === "hidden" && flushNotes();
    window.addEventListener("beforeunload", warn);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [client]);

  return (
    <span role="status" className="px-2 text-[13px] text-ink-3">
      {!online ? "Sem internet" : writing ? "Salvando" : ""}
    </span>
  );
}

function BottomNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const main = TABS.filter((tab) => ON_PHONE.includes(tab.href));
  const rest = [
    ...TABS.filter((tab) => !ON_PHONE.includes(tab.href)),
    SETTINGS,
  ];
  const inRest = rest.some((tab) => isCurrent(pathname, tab.href));
  const itemClass =
    "flex h-14 flex-1 flex-col items-center justify-center gap-1 rounded-2xl text-[11px] font-medium transition-colors";

  return (
    <>
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-20 flex gap-1 bg-sheet px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] shadow-float lg:hidden"
      >
        {main.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={isCurrent(pathname, tab.href) ? "page" : undefined}
            className={clsx(
              itemClass,
              isCurrent(pathname, tab.href)
                ? "bg-ink text-on-ink"
                : "text-ink-2",
            )}
          >
            <tab.icon size={20} strokeWidth={1.75} aria-hidden />
            {tab.label}
          </Link>
        ))}
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={clsx(
            itemClass,
            inRest ? "bg-ink text-on-ink" : "text-ink-2",
          )}
        >
          <Ellipsis size={20} strokeWidth={1.75} aria-hidden />
          Mais
        </button>
      </nav>
      <Dialog open={open} onClose={() => setOpen(false)} title="Mais">
        <ul className="grid grid-cols-3 gap-2">
          {rest.map((tab) => (
            <li key={tab.href}>
              <Link
                href={tab.href}
                onClick={() => setOpen(false)}
                aria-current={
                  isCurrent(pathname, tab.href) ? "page" : undefined
                }
                className="flex h-20 flex-col items-center justify-center gap-2 rounded-2xl bg-paper text-[13px] font-medium shadow-lift aria-[current]:bg-ink aria-[current]:text-on-ink"
              >
                <tab.icon size={20} strokeWidth={1.75} aria-hidden />
                {tab.label}
              </Link>
            </li>
          ))}
        </ul>
      </Dialog>
    </>
  );
}
