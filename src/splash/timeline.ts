/**
 * Timeline maths for the desktop splash. Kept dependency-free so it can be
 * unit tested without a DOM and reused by the renderer.
 *
 * The whole sequence is intentionally short (5.25s): the splash lives on top
 * of the user's real desktop, so it must never feel like a second app launch.
 */

export type Phase = readonly [start: number, end: number];

export const SPLASH = {
  /** Optical haze on the untouched desktop. */
  awaken: [0, 1.15] as Phase,
  /** Glass panel, frame and fragments assemble. */
  formation: [1.0, 2.9] as Phase,
  /** Logo built from fragments, title scan. */
  recomposition: [2.45, 4.2] as Phase,
  /** Panel settles into the real app shell. */
  online: [4.0, 5.1] as Phase,
  /** Total animation length in seconds. */
  total: 5.25,
  /** When the webview asks the native side to reveal the main window. */
  finishAt: 5.05,
  /** Reduced-motion fallback length. */
  reducedTotal: 1.4,
} as const;

export function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

export function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

/** Smooth 0→1 ramp between two edges. */
export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 === edge0) return x < edge0 ? 0 : 1;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutExpo(t: number): number {
  const x = clamp01(t);
  return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

/** 0→1 progress of `phase` at absolute time `seconds`. */
export function progress(seconds: number, phase: Phase): number {
  const [start, end] = phase;
  if (end <= start) return seconds >= end ? 1 : 0;
  return clamp01((seconds - start) / (end - start));
}

/** True once the splash should hand control to the main window. */
export function isFinished(seconds: number, reduced: boolean): boolean {
  return seconds >= (reduced ? SPLASH.reducedTotal : SPLASH.finishAt);
}

/** Deterministic PRNG so every launch produces the same choreography. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
