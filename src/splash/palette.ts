/**
 * Splash palettes. The launcher has a dark and a light appearance, so the
 * start-up choreography has to hand over to the matching shell. Everything the
 * renderer paints is described here; `main.ts` owns no literal colours.
 *
 * The palette is intentionally dependency-free (no DOM) so the theme
 * resolution can be unit tested.
 */

export type SplashTheme = "dark" | "light";

/** Resolve the persisted setting ("dark" | "light" | "system") to a theme. */
export function resolveSplashTheme(
  preference: string | null | undefined,
  systemPrefersLight: boolean,
): SplashTheme {
  if (preference === "light") return "light";
  if (preference === "dark") return "dark";
  return systemPrefersLight ? "light" : "dark";
}

export type SplashPalette = {
  theme: SplashTheme;
  /** Additive glows read correctly on dark glass, normal paint on light glass. */
  additive: boolean;
  /** Accent strokes need a little more opacity over a bright surface. */
  alphaBoost: number;
  /** `"r, g, b"` triplets used with computed alphas. */
  ice: string;
  cyan: string;
  blue: string;
  glass: readonly [string, string, string];
  glassFilm: string;
  glassEdge: readonly [string, string, string];
  sheen: readonly [string, string, string, string, string];
  glow: readonly [string, string];
  scanLine: readonly [string, string, string, string, string];
  scanGlow: readonly [string, string, string];
  logoGlow: readonly [string, string];
  logoFallback: string;
  sidebarFill: string;
  sidebarBorder: string;
  sidebarLabelStrong: string;
  sidebarLabelSoft: string;
  navActiveFill: string;
  navActiveBar: string;
  navTextActive: string;
  navText: string;
  heroFill: string;
  cardFill: string;
  cardBorder: string;
  heroPlaceholderStrong: string;
  heroPlaceholderSoft: string;
  cardPlaceholderStrong: string;
  cardPlaceholderSoft: string;
  topbarBorder: string;
  titleMain: string;
  titleSub: string;
  titleShadow: string;
  settle: string;
};

const DARK: SplashPalette = {
  theme: "dark",
  additive: true,
  alphaBoost: 1,
  ice: "158, 232, 255",
  cyan: "86, 205, 240",
  blue: "96, 148, 255",
  glass: ["rgba(14, 24, 42, 0.9)", "rgba(10, 18, 32, 0.92)", "rgba(8, 14, 26, 0.94)"],
  glassFilm: "rgba(158, 232, 255, 0.085)",
  glassEdge: ["rgba(158, 232, 255, 0.55)", "rgba(86, 205, 240, 0.3)", "rgba(96, 148, 255, 0.22)"],
  sheen: [
    "rgba(0, 0, 0, 0)",
    "rgba(158, 232, 255, 0.09)",
    "rgba(255, 255, 255, 0.14)",
    "rgba(86, 205, 240, 0.08)",
    "rgba(0, 0, 0, 0)",
  ],
  glow: ["rgba(158, 232, 255, 0.5)", "rgba(86, 205, 240, 0.2)"],
  scanLine: [
    "rgba(0, 0, 0, 0)",
    "rgba(86, 205, 240, 0.4)",
    "rgba(226, 250, 255, 0.95)",
    "rgba(86, 205, 240, 0.4)",
    "rgba(0, 0, 0, 0)",
  ],
  scanGlow: ["rgba(0, 0, 0, 0)", "rgba(96, 148, 255, 0.16)", "rgba(0, 0, 0, 0)"],
  logoGlow: ["rgba(86, 205, 240, 0.5)", "rgba(86, 205, 240, 0.16)"],
  logoFallback: "#e8fbff",
  sidebarFill: "rgba(24, 24, 27, 0.94)",
  sidebarBorder: "rgba(255, 255, 255, 0.06)",
  sidebarLabelStrong: "rgba(255, 255, 255, 0.16)",
  sidebarLabelSoft: "rgba(255, 255, 255, 0.07)",
  navActiveFill: "rgba(67, 201, 183, 0.1)",
  navActiveBar: "rgba(67, 201, 183, 0.55)",
  navTextActive: "rgba(255, 255, 255, 0.34)",
  navText: "rgba(255, 255, 255, 0.16)",
  heroFill: "rgba(31, 31, 35, 0.9)",
  cardFill: "rgba(28, 28, 32, 0.92)",
  cardBorder: "rgba(255, 255, 255, 0.05)",
  heroPlaceholderStrong: "rgba(255, 255, 255, 0.14)",
  heroPlaceholderSoft: "rgba(255, 255, 255, 0.06)",
  cardPlaceholderStrong: "rgba(255, 255, 255, 0.1)",
  cardPlaceholderSoft: "rgba(255, 255, 255, 0.05)",
  topbarBorder: "rgba(255, 255, 255, 0.055)",
  titleMain: "#e6f9ff",
  titleSub: "rgba(158, 232, 255, 1)",
  titleShadow: "rgba(158, 232, 255, 0.45)",
  settle: "#161618",
};

const LIGHT: SplashPalette = {
  theme: "light",
  additive: false,
  alphaBoost: 1.25,
  ice: "17, 106, 94",
  cyan: "23, 127, 113",
  blue: "47, 98, 181",
  glass: ["rgba(255, 255, 255, 0.86)", "rgba(252, 252, 253, 0.9)", "rgba(244, 244, 245, 0.93)"],
  glassFilm: "rgba(23, 127, 113, 0.05)",
  glassEdge: ["rgba(23, 127, 113, 0.42)", "rgba(23, 127, 113, 0.26)", "rgba(47, 98, 181, 0.18)"],
  sheen: [
    "rgba(0, 0, 0, 0)",
    "rgba(23, 127, 113, 0.05)",
    "rgba(255, 255, 255, 0.55)",
    "rgba(23, 127, 113, 0.05)",
    "rgba(0, 0, 0, 0)",
  ],
  glow: ["rgba(23, 127, 113, 0.28)", "rgba(47, 98, 181, 0.1)"],
  scanLine: [
    "rgba(0, 0, 0, 0)",
    "rgba(23, 127, 113, 0.3)",
    "rgba(17, 106, 94, 0.9)",
    "rgba(23, 127, 113, 0.3)",
    "rgba(0, 0, 0, 0)",
  ],
  scanGlow: ["rgba(0, 0, 0, 0)", "rgba(47, 98, 181, 0.1)", "rgba(0, 0, 0, 0)"],
  logoGlow: ["rgba(23, 127, 113, 0.3)", "rgba(23, 127, 113, 0.1)"],
  logoFallback: "#123f3a",
  sidebarFill: "rgba(236, 236, 238, 0.96)",
  sidebarBorder: "rgba(27, 27, 31, 0.08)",
  sidebarLabelStrong: "rgba(27, 27, 31, 0.16)",
  sidebarLabelSoft: "rgba(27, 27, 31, 0.07)",
  navActiveFill: "rgba(23, 127, 113, 0.1)",
  navActiveBar: "rgba(23, 127, 113, 0.6)",
  navTextActive: "rgba(27, 27, 31, 0.4)",
  navText: "rgba(27, 27, 31, 0.2)",
  heroFill: "rgba(255, 255, 255, 0.94)",
  cardFill: "rgba(255, 255, 255, 0.96)",
  cardBorder: "rgba(27, 27, 31, 0.07)",
  heroPlaceholderStrong: "rgba(27, 27, 31, 0.16)",
  heroPlaceholderSoft: "rgba(27, 27, 31, 0.07)",
  cardPlaceholderStrong: "rgba(27, 27, 31, 0.12)",
  cardPlaceholderSoft: "rgba(27, 27, 31, 0.06)",
  topbarBorder: "rgba(27, 27, 31, 0.08)",
  titleMain: "#102c29",
  titleSub: "rgba(17, 106, 94, 1)",
  titleShadow: "rgba(23, 127, 113, 0.25)",
  settle: "#f4f4f5",
};

export function splashPalette(theme: SplashTheme): SplashPalette {
  return theme === "light" ? LIGHT : DARK;
}
