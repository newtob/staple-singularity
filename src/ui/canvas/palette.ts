/** Reads the current stage's colour tokens, so a canvas follows `data-stage` without any stage-specific code. */
export type Palette = {
  readonly primary: string;
  readonly foreground: string;
  readonly muted: string;
  readonly border: string;
  readonly accent: string;
};

function token(style: CSSStyleDeclaration, name: string, fallback: string): string {
  const value = style.getPropertyValue(name).trim();
  return value === "" ? fallback : value;
}

export function readPalette(el: Element): Palette {
  const style = getComputedStyle(el);
  return {
    primary: token(style, "--primary", "#e0120f"),
    foreground: token(style, "--foreground", "#111111"),
    muted: token(style, "--muted-foreground", "#888888"),
    border: token(style, "--border", "#cccccc"),
    accent: token(style, "--chart-2", token(style, "--accent", "#3366cc")),
  };
}

/** Sizes the canvas backing store to its CSS box at the device pixel ratio. Returns the CSS size. */
export function fitCanvas(canvas: HTMLCanvasElement): { readonly w: number; readonly h: number } {
  const ratio = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width));
  const h = Math.max(1, Math.round(rect.height));
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
  }
  const ctx = canvas.getContext("2d");
  ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { w, h };
}
