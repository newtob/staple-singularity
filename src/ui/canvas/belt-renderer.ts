import type { BeltView } from "../engine-adapter";
import type { Palette } from "./palette";

/** Draws the 24-sector ring. Surveyed sectors are lit by remaining reserve (log scale); hidden ones are outlines. */
export function drawBelt(ctx: CanvasRenderingContext2D, w: number, h: number, view: BeltView, colors: Palette): void {
  ctx.clearRect(0, 0, w, h);
  const cx = w / 2;
  const cy = h / 2;
  const outer = Math.min(w, h) / 2 - 6;
  const inner = outer * 0.62;
  const count = view.sectors.length;
  const gap = 0.025;
  const reserves = view.sectors.flatMap((s) => (s.oreReserve === undefined ? [] : [s.oreReserve]));
  const maxReserve = Math.max(1, ...reserves);

  ctx.lineWidth = 1;
  for (const sector of view.sectors) {
    const start = sector.angle - Math.PI / 2 + gap;
    const end = sector.angle + (2 * Math.PI) / count - Math.PI / 2 - gap;
    ctx.beginPath();
    ctx.arc(cx, cy, outer, start, end);
    ctx.arc(cx, cy, inner, end, start, true);
    ctx.closePath();
    if (sector.oreReserve === undefined) {
      ctx.strokeStyle = colors.border;
      ctx.setLineDash([3, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      const fraction =
        sector.oreReserve <= 0 ? 0 : Math.max(0.15, Math.log10(sector.oreReserve + 1) / Math.log10(maxReserve + 1));
      ctx.globalAlpha = 0.25 + 0.75 * fraction;
      ctx.fillStyle = colors.primary;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = colors.foreground;
      ctx.stroke();
    }
  }

  ctx.fillStyle = colors.foreground;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `500 ${Math.max(11, Math.round(outer * 0.12))}px sans-serif`;
  ctx.fillText(`${view.surveyedCount} / ${count}`, cx, cy - 7);
  ctx.fillStyle = colors.muted;
  ctx.font = `400 ${Math.max(10, Math.round(outer * 0.085))}px sans-serif`;
  ctx.fillText("surveyed", cx, cy + 9);
}
