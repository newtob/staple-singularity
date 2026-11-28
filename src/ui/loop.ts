/** Fixed-step rAF driver and offline catch-up (specs/03-architecture.md §4). */
import { TICK } from "./engine-adapter";

export const MAX_STEPS_PER_FRAME = 50;
export const MAX_OFFLINE_SECONDS = 8 * 60 * 60;
const YIELD_EVERY_MS = 50;
const TICKS_PER_COARSE_STEP = 10;

export type Loop = {
  readonly start: () => void;
  readonly stop: () => void;
};

export type LoopOptions = {
  /** Advances the engine by exactly one TICK. */
  readonly onStep: (dt: number) => void;
  /** Called once per animation frame after the steps ran (the store throttles its view model here). */
  readonly onFrame?: (now: number) => void;
  /** When false the accumulator is cleared and no steps run (paused, catching up). */
  readonly isRunning: () => boolean;
};

export function createLoop(options: LoopOptions): Loop {
  let raf: number | undefined;
  let previous: number | undefined;
  let acc = 0;

  const frame = (now: number): void => {
    raf = window.requestAnimationFrame(frame);
    const wallDelta = previous === undefined ? 0 : (now - previous) / 1000;
    previous = now;
    if (!options.isRunning() || document.hidden) {
      acc = 0;
      return;
    }
    acc += wallDelta;
    let steps = 0;
    while (acc >= TICK && steps < MAX_STEPS_PER_FRAME) {
      options.onStep(TICK);
      acc -= TICK;
      steps++;
    }
    if (steps === MAX_STEPS_PER_FRAME) {
      acc = 0; // drop the backlog: offline catch-up handles long gaps
    }
    options.onFrame?.(now);
  };

  return {
    start: () => {
      if (raf === undefined) {
        previous = undefined;
        acc = 0;
        raf = window.requestAnimationFrame(frame);
      }
    },
    stop: () => {
      if (raf !== undefined) {
        window.cancelAnimationFrame(raf);
        raf = undefined;
      }
    },
  };
}

function yieldToBrowser(): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, 0);
  });
}

/**
 * Simulates `elapsedSeconds` of away time (capped at 8 h) in 1 s coarse steps, yielding to the browser every 50 ms.
 * Returns the number of game seconds simulated.
 */
export async function catchUp(
  elapsedSeconds: number,
  step: (dt: number) => void,
  onProgress?: (done: number, total: number) => void,
): Promise<number> {
  const total = Math.min(Math.max(0, Math.floor(elapsedSeconds)), MAX_OFFLINE_SECONDS);
  let sliceStart = performance.now();
  for (let s = 0; s < total; s++) {
    for (let i = 0; i < TICKS_PER_COARSE_STEP; i++) {
      step(TICK);
    }
    if (performance.now() - sliceStart >= YIELD_EVERY_MS) {
      onProgress?.(s + 1, total);
      await yieldToBrowser();
      sliceStart = performance.now();
    }
  }
  onProgress?.(total, total);
  return total;
}
