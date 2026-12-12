import { percent } from "@/lib/format";

export function Bar({
  value,
  color,
  label,
}: {
  value: number;
  color: string;
  label: string;
}) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(Math.min(1, value) * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-1.5 overflow-hidden rounded-full"
      style={{ background: `color-mix(in srgb, ${color} 22%, transparent)` }}
    >
      <div
        className="h-full origin-left rounded-full transition-transform duration-500"
        style={{
          background: color,
          transform: `scaleX(${Math.max(0, Math.min(1, value))})`,
        }}
      />
    </div>
  );
}

export function Ring({
  value,
  children,
  size = 36,
}: {
  value: number;
  children: React.ReactNode;
  size?: number;
}) {
  const radius = size / 2 - 2;
  const length = 2 * Math.PI * radius;
  return (
    <span
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg
        aria-hidden
        viewBox={`0 0 ${size} ${size}`}
        className="absolute inset-0 -rotate-90"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.16"
          strokeWidth="2.5"
        />
        {value > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray={length}
            strokeDashoffset={length * (1 - Math.min(1, value))}
            className="transition-[stroke-dashoffset] duration-500"
          />
        )}
      </svg>
      <span className="tabular relative text-[13px] font-semibold">
        {children}
      </span>
    </span>
  );
}

export type Part = {
  key: string;
  label: string;
  value: number;
  color: string;
  display: string;
};

/** Barra única dividida em partes, com a legenda que dá nome e valor a cada cor. */
export function StackedBar({
  parts,
  total,
  label,
}: {
  parts: Part[];
  /** Tamanho da barra inteira, quando é maior que a soma das partes. */
  total?: number;
  label: string;
}) {
  const sum = parts.reduce((acc, part) => acc + part.value, 0);
  const whole = Math.max(total ?? 0, sum);
  const shown = parts.filter((part) => part.value > 0);
  return (
    <figure aria-label={label}>
      <div className="flex h-4 gap-0.5 overflow-hidden rounded-md bg-well">
        {shown.map((part) => (
          <div
            key={part.key}
            title={`${part.label}: ${part.display} (${percent(part.value / whole)})`}
            className="min-w-1 rounded-[3px]"
            style={{
              width: `${(part.value / whole) * 100}%`,
              background: part.color,
            }}
          />
        ))}
      </div>
      <figcaption className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ink-2">
        {shown.map((part) => (
          <span key={part.key} className="inline-flex items-center gap-1.5">
            <span
              aria-hidden
              className="size-2 rounded-full"
              style={{ background: part.color }}
            />
            {part.label}
            <span className="tabular font-medium text-ink">{part.display}</span>
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
