"use client";

import clsx from "clsx";

export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
  stretch,
}: {
  value: T | null;
  options: { value: T; label: string; hint?: string }[];
  onChange: (value: T) => void;
  label: string;
  stretch?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={clsx(
        "rounded-full bg-sheet p-1",
        stretch ? "flex bg-well" : "inline-flex",
      )}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          title={option.hint}
          onClick={() => onChange(option.value)}
          className={clsx(
            "h-10 rounded-full text-[13px] sm:h-8 font-medium whitespace-nowrap transition-colors duration-150",
            stretch ? "min-w-0 flex-1 px-1" : "px-3.5",
            value === option.value
              ? "bg-ink text-on-ink"
              : "text-ink-2 hover:text-ink",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
