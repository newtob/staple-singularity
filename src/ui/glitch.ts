/**
 * Discovery One periodic glitch engine, ported from design/glitch.js.
 *
 * Cadence by stage: 1 none, 2 every 5 min, 3 every 1 min, 4 every 15 s (heading ripple).
 * The clock counts play time only: it pauses while the tab is hidden, while paused and while `isActive()` is false.
 * Never runs under reduced motion (OS preference or `<html data-motion="off">`).
 * CSP: only inline `style` attributes are written, never `<style>` elements.
 */
import type { Attachment } from "svelte/attachments";

export type Stage = 1 | 2 | 3 | 4;

export const CADENCE: Readonly<Record<Stage, number>> = { 1: 0, 2: 300000, 3: 60000, 4: 15000 };

const GLYPHS = "█▓▒░0123456789<>/";
const SCREEN_MS = 560;
const POLL_MS = 250;
const MAX_STALL_MS = 1000;

export type GlitchOptions = {
  readonly headings?: string;
  readonly origin?: string;
  readonly scale?: number;
  readonly cadence?: Partial<Record<Stage, number>>;
  readonly onGlitch?: (stage: Stage) => void;
  readonly isActive?: () => boolean;
};

export type GlitchController = {
  readonly restart: () => void;
  readonly stop: () => void;
  readonly pause: () => void;
  readonly resume: () => void;
  readonly fire: (stage?: Stage, opts?: { readonly force?: boolean }) => boolean;
  readonly getElapsed: () => number;
  readonly setElapsed: (ms: number) => void;
  readonly nextIn: () => number | undefined;
};

function rnd(a: number, b: number): number {
  return a + Math.random() * (b - a);
}

function sign(): number {
  return Math.random() < 0.5 ? -1 : 1;
}

export function isReducedMotion(): boolean {
  return (
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.dataset["motion"] === "off"
  );
}

function center(el: Element): { readonly x: number; readonly y: number } {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

function textNodesOf(el: Element): Text[] {
  const nodes: Text[] = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n !== null; n = walker.nextNode()) {
    if (n instanceof Text) {
      nodes.push(n);
    }
  }
  return nodes;
}

export function createGlitch(root: HTMLElement, getStage: () => Stage, options: GlitchOptions = {}): GlitchController {
  const headings = options.headings ?? ".card-t,.brand .bn";
  const origin = options.origin ?? ".hal";
  const scale = options.scale ?? 1;
  const cadence: Record<Stage, number> = { ...CADENCE, ...options.cadence };
  const isActive = options.isActive ?? (() => true);

  let ticker: number | undefined;
  let last = 0;
  let elapsed = 0;
  let paused = false;
  const timeouts = new Set<number>();
  const intervals = new Set<number>();

  function later(fn: () => void, ms: number): void {
    const id = window.setTimeout(() => {
      timeouts.delete(id);
      fn();
    }, ms);
    timeouts.add(id);
  }

  function screen(): void {
    const gc = root.querySelector(".gc");
    if (!(gc instanceof HTMLElement)) {
      return;
    }
    const layer = document.createElement("div");
    layer.className = "glitch-layer";
    layer.setAttribute("aria-hidden", "true");
    layer.style.setProperty("--gd", `${SCREEN_MS}ms`);
    const cuts = [0];
    for (let i = 0; i < 5; i++) {
      cuts.push(rnd(8, 92));
    }
    cuts.sort((a, b) => a - b);
    cuts.push(100);
    for (let j = 0; j < cuts.length - 1; j += 2) {
      const top = cuts[j] ?? 0;
      const bottom = 100 - (cuts[j + 1] ?? 100);
      if (100 - top - bottom < 2) {
        continue;
      }
      const clone = gc.cloneNode(true);
      if (!(clone instanceof HTMLElement)) {
        continue;
      }
      for (const n of clone.querySelectorAll("[id],[data-testid]")) {
        n.removeAttribute("id");
        n.removeAttribute("data-testid");
      }
      clone.setAttribute("inert", "");
      clone.classList.add("glitch-slice");
      clone.style.setProperty("--dx1", `${(rnd(8, 36) * sign()).toFixed(0)}px`);
      clone.style.setProperty("--dx2", `${(rnd(4, 24) * sign()).toFixed(0)}px`);
      clone.style.setProperty("--dx3", `${(rnd(4, 18) * sign()).toFixed(0)}px`);
      clone.style.clipPath = `inset(${top.toFixed(1)}% 0 ${bottom.toFixed(1)}% 0)`;
      layer.appendChild(clone);
    }
    const tear = document.createElement("div");
    tear.className = "glitch-tear";
    tear.style.setProperty("--ty0", `${rnd(5, 40).toFixed(0)}%`);
    tear.style.setProperty("--ty1", `${rnd(55, 95).toFixed(0)}%`);
    layer.appendChild(tear);
    root.classList.add("glitching");
    root.appendChild(layer);
    const main = gc.querySelector(".gmain");
    if (main instanceof HTMLElement) {
      for (const cm of layer.querySelectorAll(".gmain")) {
        cm.scrollTop = main.scrollTop;
      }
    }
    later(() => {
      layer.remove();
      root.classList.remove("glitching");
    }, SCREEN_MS + 40);
  }

  /** Scrambles the heading's existing text nodes in place, so Svelte's references to them stay valid. */
  function heading(h: Element): void {
    if (!h.isConnected || h.classList.contains("hg")) {
      return;
    }
    const nodes = textNodesOf(h);
    const originals = nodes.map((n) => n.data);
    const frames = 7;
    let f = 0;
    h.classList.add("hg");
    const restore = (): void => {
      nodes.forEach((n, i) => {
        n.data = originals[i] ?? n.data;
      });
      h.classList.remove("hg");
    };
    const id = window.setInterval(() => {
      if (!h.isConnected) {
        window.clearInterval(id);
        intervals.delete(id);
        return;
      }
      f++;
      if (f >= frames) {
        window.clearInterval(id);
        intervals.delete(id);
        restore();
        return;
      }
      const keep = (f / frames) * 0.6;
      nodes.forEach((n, i) => {
        n.data = Array.from(originals[i] ?? "", (ch) =>
          ch === " " || Math.random() < keep ? ch : GLYPHS.charAt(Math.floor(Math.random() * GLYPHS.length)),
        ).join("");
      });
    }, 60);
    intervals.add(id);
  }

  function ripple(): void {
    const visible = Array.from(root.querySelectorAll(headings)).filter(
      (h) => h instanceof HTMLElement && h.offsetParent !== null,
    );
    const oc = center(root.querySelector(origin) ?? root);
    visible
      .map((h) => {
        const c = center(h);
        return { h, d: Math.hypot(c.x - oc.x, c.y - oc.y) };
      })
      .sort((a, b) => a.d - b.d)
      .forEach((x, i) => {
        later(() => heading(x.h), i * 80 + rnd(0, 50));
      });
    root.classList.add("glitching", "glitching-soft");
    later(() => root.classList.remove("glitching", "glitching-soft"), 700);
  }

  function fire(stage: Stage = getStage(), opts?: { readonly force?: boolean }): boolean {
    const force = opts?.force === true;
    if (stage < 2 || isReducedMotion() || (!force && document.hidden)) {
      return false;
    }
    if (stage >= 4) {
      ripple();
    } else {
      screen();
    }
    options.onGlitch?.(stage);
    return true;
  }

  function poll(): void {
    const now = Date.now();
    const dt = now - last;
    last = now;
    const ms = cadence[getStage()];
    if (ms <= 0 || !Number.isFinite(scale) || scale <= 0) {
      return;
    }
    if (paused || document.hidden || !isActive()) {
      return;
    }
    elapsed += Math.min(dt, MAX_STALL_MS) * scale;
    if (elapsed >= ms) {
      elapsed = 0;
      fire();
    }
  }

  function start(): void {
    last = Date.now();
    if (ticker === undefined) {
      ticker = window.setInterval(poll, POLL_MS);
    }
  }

  return {
    // Keeps the elapsed count: stage changes reset it explicitly via setElapsed(0).
    restart: start,
    stop: () => {
      if (ticker !== undefined) {
        window.clearInterval(ticker);
        ticker = undefined;
      }
      for (const id of timeouts) {
        window.clearTimeout(id);
      }
      for (const id of intervals) {
        window.clearInterval(id);
      }
      timeouts.clear();
      intervals.clear();
      root.classList.remove("glitching", "glitching-soft");
      for (const layer of root.querySelectorAll(".glitch-layer")) {
        layer.remove();
      }
    },
    pause: () => {
      paused = true;
    },
    resume: () => {
      paused = false;
      last = Date.now();
    },
    fire,
    getElapsed: () => elapsed,
    setElapsed: (ms) => {
      elapsed = Math.max(0, Number.isFinite(ms) ? ms : 0);
    },
    nextIn: () => {
      const ms = cadence[getStage()];
      return ms > 0 && Number.isFinite(scale) && scale > 0 ? Math.max(0, (ms - elapsed) / scale) : undefined;
    },
  };
}

/* ---------------------------------------------------------------- Svelte binding */

let current: GlitchController | undefined;
let pendingElapsed = 0;
let lastStage: Stage | undefined;

/**
 * Svelte attachment for the app root: `<div {@attach glitch(() => stage, { onGlitch })}>`.
 * The controller is module-scoped so Settings (preview) and the store (persistence) can reach it.
 */
export function glitch(getStage: () => Stage, options: GlitchOptions = {}): Attachment<HTMLElement> {
  return (root) => {
    const controller = createGlitch(root, getStage, options);
    controller.setElapsed(pendingElapsed);
    controller.restart();
    current = controller;
    return () => {
      controller.stop();
      if (current === controller) {
        current = undefined;
      }
    };
  };
}

/** Call from an `$effect` that depends on the stage. The first call keeps the restored elapsed time. */
export function glitchStageChanged(stage: Stage): void {
  if (lastStage !== undefined && lastStage !== stage) {
    pendingElapsed = 0;
    current?.setElapsed(0);
  }
  lastStage = stage;
}

export function getGlitchElapsed(): number {
  return current?.getElapsed() ?? pendingElapsed;
}

export function setGlitchElapsed(ms: number): void {
  pendingElapsed = Math.max(0, Number.isFinite(ms) ? ms : 0);
  current?.setElapsed(pendingElapsed);
}

export function setGlitchPaused(isPaused: boolean): void {
  if (isPaused) {
    current?.pause();
  } else {
    current?.resume();
  }
}

/** Fires one glitch for the current stage. Returns false when reduced motion (or stage 1) suppresses it. */
export function previewGlitch(): boolean {
  return current?.fire(undefined, { force: true }) ?? false;
}
