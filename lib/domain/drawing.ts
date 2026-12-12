import { getStroke } from "perfect-freehand";
import type { Stroke } from "@/lib/db/schema";

/** O papel tem sempre 1000 de largura; a altura acompanha a tela. */
export const PAPER_WIDTH = 1000;
/** Teto de traços por página, conferido aqui e na API. */
export const MAX_STROKES = 3000;

const round = (value: number) => Math.round(value * 10) / 10;

export function strokePath(stroke: Stroke) {
  const outline = getStroke(stroke.points, {
    size: stroke.size,
    thinning: stroke.tool === "pencil" ? 0.5 : 0,
    smoothing: 0.6,
    streamline: 0.4,
  });
  if (!outline.length) return "";
  const parts = outline.map(([x, y], index) => {
    const [nextX, nextY] = outline[(index + 1) % outline.length];
    return `${round(x)} ${round(y)} ${round((x + nextX) / 2)} ${round((y + nextY) / 2)}`;
  });
  return `M${round(outline[0][0])} ${round(outline[0][1])} Q${parts.join(" ")} Z`;
}

/** A borracha apaga o traço inteiro em que encosta. */
export function eraseAt(
  strokes: Stroke[],
  x: number,
  y: number,
  radius: number,
) {
  const touches = (stroke: Stroke) => {
    const reach = radius + stroke.size / 2;
    return stroke.points.some(([px, py], index) => {
      const [qx, qy] = stroke.points[index + 1] ?? [px, py];
      const length = (qx - px) ** 2 + (qy - py) ** 2;
      const along = length
        ? Math.max(
            0,
            Math.min(1, ((x - px) * (qx - px) + (y - py) * (qy - py)) / length),
          )
        : 0;
      return (
        Math.hypot(px + along * (qx - px) - x, py + along * (qy - py) - y) <=
        reach
      );
    });
  };
  const kept = strokes.filter((stroke) => !touches(stroke));
  return kept.length === strokes.length ? strokes : kept;
}
