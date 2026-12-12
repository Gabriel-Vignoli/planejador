"use client";

import clsx from "clsx";
import { Check as CheckIcon } from "lucide-react";

export function Check({
  checked,
  onChange,
  label,
  dashed,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
  dashed?: boolean;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={clsx(
        "relative flex size-6 shrink-0 items-center justify-center rounded-full border-[1.5px] transition-[background-color,border-color,transform] duration-150 after:absolute after:-inset-2.5 active:scale-90",
        checked
          ? "border-done bg-done text-sheet"
          : "border-line-strong hover:border-ink",
        dashed && !checked && "border-dashed",
      )}
    >
      <CheckIcon
        size={14}
        strokeWidth={3}
        aria-hidden
        className={clsx(
          "transition-[opacity,transform] duration-150",
          checked ? "scale-100 opacity-100" : "scale-50 opacity-0",
        )}
      />
    </button>
  );
}

/** Linha de lista com marcação, texto e ações à direita. */
export function CheckRow({
  checked,
  onChange,
  title,
  detail,
  lead,
  children,
  skipped,
}: {
  checked: boolean;
  onChange: () => void;
  title: string;
  detail?: React.ReactNode;
  lead?: React.ReactNode;
  children?: React.ReactNode;
  skipped?: boolean;
}) {
  return (
    <li className="flex items-start gap-3 py-2">
      <span className="mt-px">
        <Check
          checked={checked}
          onChange={onChange}
          label={title}
          dashed={skipped}
        />
      </span>
      {lead}
      <div className="min-w-0 flex-1 pt-0.5">
        <p
          className={clsx(
            "leading-snug break-words transition-colors",
            (checked || skipped) && "text-ink-3",
            checked && "line-through decoration-ink-3/60",
          )}
        >
          {title}
          {skipped && <span className="text-[13px]"> (pulado)</span>}
        </p>
        {detail && (
          <div className="mt-0.5 text-[13px] break-words text-ink-3">
            {detail}
          </div>
        )}
      </div>
      {children}
    </li>
  );
}
