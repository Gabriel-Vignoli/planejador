import { AREAS, ratio, type AreaKey, type Progress } from "@/lib/domain/day";
import { colorVar } from "@/lib/colors";

// Cada área da vida é uma pedra; o que já foi feito dá cor a ela, de baixo para cima.
// Contornos desenhados à mão numa caixa de 160 de largura, da base para o topo.
const SHAPES: { d: string; top: number; height: number }[] = [
  {
    d: "M8 170c0-15 30-24 70-24s74 8 74 25c0 16-32 23-73 23S8 187 8 170Z",
    top: 146,
    height: 48,
  },
  {
    d: "M20 130c1-15 27-22 62-21 34 1 59 9 58 24-1 14-28 20-61 19-34-1-60-8-59-22Z",
    top: 109,
    height: 43,
  },
  {
    d: "M32 95c0-14 21-20 47-20s50 6 50 20c0 13-22 19-49 19S32 108 32 95Z",
    top: 75,
    height: 39,
  },
  {
    d: "M45 62c1-12 17-18 38-17 20 1 37 7 36 18-1 12-18 17-38 16-20-1-37-6-36-17Z",
    top: 45,
    height: 34,
  },
  {
    d: "M57 33c0-11 11-17 25-17s25 6 25 17c0 10-11 15-25 15s-25-5-25-15Z",
    top: 16,
    height: 32,
  },
  {
    d: "M64 5c0-8 8-13 18-13s18 5 18 13c0 7-8 12-18 12S64 12 64 5Z",
    top: -8,
    height: 25,
  },
];

export function Stones({
  progress,
  className,
}: {
  progress: Record<AreaKey, Progress>;
  className?: string;
}) {
  return (
    <svg viewBox="0 -12 160 216" aria-hidden className={className}>
      <defs>
        <radialGradient id="stone-light" cx="0.38" cy="0.22" r="0.85">
          <stop offset="0" stopColor="#fff" stopOpacity="0.42" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0.06" />
          <stop offset="1" stopColor="#000" stopOpacity="0.2" />
        </radialGradient>
        <radialGradient id="stone-ground">
          <stop offset="0" stopColor="#000" stopOpacity="0.22" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        {SHAPES.map((shape, index) => (
          <clipPath key={index} id={`stone-${index}`}>
            <path d={shape.d} />
          </clipPath>
        ))}
      </defs>
      <ellipse cx="82" cy="193" rx="76" ry="9" fill="url(#stone-ground)" />
      {AREAS.map((area, index) => {
        const shape = SHAPES[index];
        const value = ratio(progress[area.key]);
        return (
          <g key={area.key} clipPath={`url(#stone-${index})`}>
            <rect
              x="0"
              y={shape.top}
              width="160"
              height={shape.height}
              fill="var(--stone)"
            />
            <rect
              x="0"
              y={shape.top}
              width="160"
              height={shape.height}
              fill={colorVar(area.color)}
              className="transition-transform duration-700"
              style={{
                transform: `translateY(${(1 - value) * shape.height}px)`,
              }}
            />
            <path d={shape.d} fill="url(#stone-light)" />
          </g>
        );
      })}
    </svg>
  );
}
