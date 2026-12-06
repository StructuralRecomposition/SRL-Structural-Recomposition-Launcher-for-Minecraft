import { describe, expect, it } from "vitest";
import {
  SPLASH,
  clamp01,
  isFinished,
  lerp,
  mulberry32,
  progress,
  smoothstep,
} from "../splash/timeline";

describe("splash timeline", () => {
  it("clamps progress into the 0..1 range", () => {
    expect(clamp01(-3)).toBe(0);
    expect(clamp01(0.42)).toBe(0.42);
    expect(clamp01(9)).toBe(1);
  });

  it("interpolates between edges", () => {
    expect(lerp(10, 20, 0)).toBe(10);
    expect(lerp(10, 20, 0.5)).toBe(15);
    expect(lerp(10, 20, 1)).toBe(20);
  });

  it("smoothstep is monotonic and bounded", () => {
    expect(smoothstep(0, 1, -1)).toBe(0);
    expect(smoothstep(0, 1, 0)).toBe(0);
    expect(smoothstep(0, 1, 1)).toBe(1);
    let previous = -1;
    for (let i = 0; i <= 10; i += 1) {
      const value = smoothstep(0, 1, i / 10);
      expect(value).toBeGreaterThanOrEqual(previous);
      previous = value;
    }
  });

  it("computes per-phase progress", () => {
    expect(progress(0.5, [0, 1])).toBeCloseTo(0.5);
    expect(progress(0, [1, 2])).toBe(0);
    expect(progress(3, [1, 2])).toBe(1);
    expect(progress(1, [1, 1])).toBe(1);
  });

  it("keeps the whole sequence inside the 4-6s brief", () => {
    expect(SPLASH.total).toBeGreaterThanOrEqual(4);
    expect(SPLASH.total).toBeLessThanOrEqual(6);
    expect(SPLASH.finishAt).toBeLessThan(SPLASH.total);
  });

  it("only finishes after the handoff point", () => {
    expect(isFinished(SPLASH.finishAt - 0.01, false)).toBe(false);
    expect(isFinished(SPLASH.finishAt, false)).toBe(true);
    expect(isFinished(SPLASH.reducedTotal - 0.01, true)).toBe(false);
    expect(isFinished(SPLASH.reducedTotal, true)).toBe(true);
  });

  it("uses a deterministic PRNG so the choreography is stable", () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    for (let i = 0; i < 5; i += 1) {
      expect(a()).toBe(b());
    }
  });
});
