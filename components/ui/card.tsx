import clsx from "clsx";
import type { ReactNode } from "react";

export function Card({
  children,
  className,
  label,
}: {
  children: ReactNode;
  className?: string;
  label?: string;
}) {
  return (
    <section
      aria-label={label}
      className={clsx("min-w-0 rounded-[20px] bg-sheet p-5", className)}
    >
      {children}
    </section>
  );
}

export function CardHeader({
  title,
  meta,
  children,
}: {
  title: ReactNode;
  meta?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="mb-3 flex min-h-8 items-center gap-3">
      <h2 className="min-w-0 flex-1 text-[17px] font-semibold">{title}</h2>
      {meta != null && (
        <span className="tabular shrink-0 text-[13px] text-ink-3">{meta}</span>
      )}
      {children}
    </header>
  );
}

/** Vazio que diz o que fazer, com sugestões de um toque quando existirem. */
export function Empty({
  children,
  action,
}: {
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-3 py-1 text-sm text-pretty text-ink-3">
      <p>{children}</p>
      {action}
    </div>
  );
}

const ENOUGH = 3;

/** Ideias de um toque. Continuam à mão até a lista ter o bastante para começar. */
export function Suggestions({
  options,
  onPick,
  used = [],
}: {
  options: string[];
  onPick: (option: string) => void;
  /** O que a pessoa já tem. */
  used?: { title: string }[];
}) {
  const left = options.filter(
    (option) => !used.some((row) => row.title === option),
  );
  if (!left.length || used.length >= ENOUGH) return null;
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Sugestões">
      {left.map((option) => (
        <li key={option}>
          <button
            type="button"
            onClick={() => onPick(option)}
            className="min-h-9 rounded-full border border-dashed border-line-strong px-3 py-1 text-left text-[13px] text-ink-2 transition-colors hover:border-ink hover:text-ink"
          >
            <span aria-hidden>+ </span>
            {option}
          </button>
        </li>
      ))}
    </ul>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={clsx("rounded-[20px] bg-sheet/60", className)}
    />
  );
}

export function Dot({ color }: { color: string }) {
  return (
    <span
      aria-hidden
      className="inline-block size-2 shrink-0 rounded-full"
      style={{ background: color }}
    />
  );
}
