import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export type StageTokens = Readonly<Record<string, string>>;

/** Reads `design/tokens.css` and returns each stage's custom properties, keyed by stage number. */
export function readStageTokens(): ReadonlyMap<number, StageTokens> {
  const css = readFileSync(fileURLToPath(new URL("../../design/tokens.css", import.meta.url)), "utf8");
  const stages = new Map<number, StageTokens>();
  for (const block of css.matchAll(/\[data-stage="(\d)"\]\s*\{([^}]*)\}/g)) {
    const [, stage, body] = block;
    if (stage === undefined || body === undefined) {
      continue;
    }
    const tokens: Record<string, string> = {};
    for (const declaration of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
      const [, name, value] = declaration;
      if (name !== undefined && value !== undefined) {
        tokens[name] = value.trim().toLowerCase();
      }
    }
    stages.set(Number(stage), tokens);
  }
  return stages;
}

/** `#rgb` or `#rrggbb` as the `rgb(r, g, b)` string a browser reports for a computed colour. */
export function hexToRgb(hex: string): string {
  const digits = hex.replace("#", "");
  const full = digits.length === 3 ? [...digits].map((d) => d + d).join("") : digits;
  const n = Number.parseInt(full, 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
}
