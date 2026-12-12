"use client";

import { useState } from "react";
import { dayMonthShort, daysBetween } from "@/lib/dates";

type Point = { day: string; value: number };

const WIDTH = 320;
const HEIGHT = 112;
const PAD = { top: 10, bottom: 10, x: 8 };

/** Uma linha só, com o valor do dia ao passar o mouse, o dedo ou as setas. */
export function LineChart({
  points,
  format,
  label,
  color,
}: {
  points: Point[];
  format: (value: number) => string;
  label: string;
  color: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  if (points.length < 2) return null;
  const first = points[0];
  const last = points[points.length - 1];
  const values = points.map((point) => point.value);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const span = daysBetween(first.day, last.day);
  const x = (day: string) =>
    PAD.x + (daysBetween(first.day, day) / span) * (WIDTH - PAD.x * 2);
  const y = (value: number) =>
    high === low
      ? HEIGHT / 2
      : PAD.top +
        ((high - value) / (high - low)) * (HEIGHT - PAD.top - PAD.bottom);
  const shown = points[active ?? points.length - 1];

  function pick(event: React.PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const at = ((event.clientX - box.left) / box.width) * WIDTH;
    let nearest = 0;
    points.forEach((point, index) => {
      if (Math.abs(x(point.day) - at) < Math.abs(x(points[nearest].day) - at))
        nearest = index;
    });
    setActive(nearest);
  }

  return (
    <figure>
      <figcaption className="mb-1 flex items-baseline justify-between text-[13px] text-ink-3">
        <span>{dayMonthShort(shown.day)}</span>
        <span className="tabular font-medium text-ink">
          {format(shown.value)}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={points.length - 1}
        aria-valuenow={active ?? points.length - 1}
        aria-valuetext={`${dayMonthShort(shown.day)}: ${format(shown.value)}`}
        className="w-full touch-pan-y"
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={() => setActive(null)}
        onKeyDown={(event) => {
          const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
          if (!step) return;
          event.preventDefault();
          const from = active ?? points.length - 1;
          setActive(Math.max(0, Math.min(points.length - 1, from + step)));
        }}
      >
        <line
          x1={PAD.x}
          x2={WIDTH - PAD.x}
          y1={HEIGHT - 1}
          y2={HEIGHT - 1}
          stroke="var(--line)"
        />
        <polyline
          points={points
            .map((point) => `${x(point.day)},${y(point.value)}`)
            .join(" ")}
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <line
          x1={x(shown.day)}
          x2={x(shown.day)}
          y1={PAD.top}
          y2={HEIGHT - 1}
          stroke="var(--line-strong)"
          opacity={active === null ? 0 : 1}
        />
        <circle
          cx={x(shown.day)}
          cy={y(shown.value)}
          r="4.5"
          fill={color}
          stroke="var(--sheet)"
          strokeWidth="2"
        />
      </svg>
      <div className="tabular flex justify-between text-xs text-ink-3">
        <span>{dayMonthShort(first.day)}</span>
        <span>
          de {format(low)} a {format(high)}
        </span>
        <span>{dayMonthShort(last.day)}</span>
      </div>
    </figure>
  );
}
