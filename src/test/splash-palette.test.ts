import { describe, expect, it } from "vitest";
import { resolveSplashTheme, splashPalette } from "../splash/palette";

describe("splash palette", () => {
  it("honours an explicit preference", () => {
    expect(resolveSplashTheme("dark", true)).toBe("dark");
    expect(resolveSplashTheme("light", false)).toBe("light");
  });

  it("follows the system appearance for `system` and missing values", () => {
    expect(resolveSplashTheme("system", true)).toBe("light");
    expect(resolveSplashTheme("system", false)).toBe("dark");
    expect(resolveSplashTheme(undefined, true)).toBe("light");
    expect(resolveSplashTheme(undefined, false)).toBe("dark");
    expect(resolveSplashTheme("unexpected", false)).toBe("dark");
  });

  it("keeps both palettes visually distinct and complete", () => {
    const dark = splashPalette("dark");
    const light = splashPalette("light");
    expect(dark.theme).toBe("dark");
    expect(light.theme).toBe("light");
    expect(dark.additive).toBe(true);
    expect(light.additive).toBe(false);
    expect(dark.settle).not.toBe(light.settle);
    expect(dark.sidebarFill).not.toBe(light.sidebarFill);
    expect(dark.heroFill).not.toBe(light.heroFill);
    expect(light.logoFallback.startsWith("#")).toBe(true);
  });

  it("matches the launcher shell backgrounds for a seamless hand-off", () => {
    expect(splashPalette("dark").settle.toLowerCase()).toBe("#161618");
    expect(splashPalette("light").settle.toLowerCase()).toBe("#f4f4f5");
  });
});
