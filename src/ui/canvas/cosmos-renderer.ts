import type { CosmosView } from "../engine-adapter";
import type { Palette } from "./palette";

const MARGIN = 14;
const NODE = 5;

function px(value: number, size: number): number {
  return MARGIN + value * (size - 2 * MARGIN);
}

/** Draws the region graph: bound regions filled, bindable ones ringed, bound edges drawn solid. */
export function drawCosmos(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  view: CosmosView,
  colors: Palette,
): void {
  ctx.clearRect(0, 0, w, h);
  const byId = new Map(view.regions.map((r) => [r.id, r]));

  ctx.lineWidth = 1;
  for (const edge of view.edges) {
    const a = byId.get(edge.a);
    const b = byId.get(edge.b);
    if (a === undefined || b === undefined) {
      continue;
    }
    ctx.beginPath();
    ctx.moveTo(px(a.x, w), px(a.y, h));
    ctx.lineTo(px(b.x, w), px(b.y, h));
    ctx.strokeStyle = edge.isBound ? colors.primary : colors.border;
    ctx.lineWidth = edge.isBound ? 2 : 1;
    ctx.stroke();
  }

  for (const region of view.regions) {
    const x = px(region.x, w);
    const y = px(region.y, h);
    ctx.beginPath();
    ctx.arc(x, y, region.isBound ? NODE + 1 : NODE, 0, Math.PI * 2);
    if (region.isBound) {
      ctx.fillStyle = colors.primary;
      ctx.fill();
    } else {
      ctx.fillStyle = colors.border;
      ctx.fill();
    }
    if (region.isBindable) {
      ctx.beginPath();
      ctx.arc(x, y, NODE + 5, 0, Math.PI * 2);
      ctx.strokeStyle = colors.foreground;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
}

/** The region nearest a point within tap reach, or undefined. Coordinates are CSS pixels relative to the canvas. */
export function hitRegion(view: CosmosView, w: number, h: number, x: number, y: number): number | undefined {
  let best: number | undefined;
  let bestDist = 14;
  for (const region of view.regions) {
    const d = Math.hypot(px(region.x, w) - x, px(region.y, h) - y);
    if (d < bestDist) {
      bestDist = d;
      best = region.id;
    }
  }
  return best;
}
