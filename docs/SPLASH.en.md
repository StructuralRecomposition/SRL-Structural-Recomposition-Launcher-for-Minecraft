# Desktop splash

The start-up animation runs in a **real transparent window**, not a full-screen
video or a fake wallpaper page. The user's desktop wallpaper stays visible the
whole time: the page paints no opaque backdrop, the window is transparent per
pixel, and the native layer reveals the main window only at the hand-off.

**English** · [简体中文](SPLASH.md)

## Layout

| File | Purpose |
| --- | --- |
| `splash.html` | Transparent splash entry point (separate from `index.html`) |
| `src/splash/main.ts` | Canvas choreography: haze → glass → fragments → logo → scan → shell |
| `src/splash/timeline.ts` | Pure timeline maths (unit tested) |
| `src/splash/palette.ts` | Dark and light materials plus theme resolution (unit tested) |
| `src-tauri/src/splash.rs` | Creates the transparent window, reads the theme, timeout fallback, hand-off |
| `scripts/splash-preview.html` | Browser preview with a stand-in desktop; never shipped |

## Timeline (5.25 s)

1. **0 – 1.15 s · Desktop Awakening** — the desktop is untouched; only a
   low-opacity cool haze and interference rings suggest a slight refraction over
   the window area.
2. **1.0 – 2.9 s · Structural Formation** — the glass panel rises from an 18 px
   inset and expands; edge highlights, a two-layer diagonal sheen, and geometric
   fragments fly in from the window edge and settle on the frame.
3. **2.45 – 4.2 s · Recomposition** — the logo assembles from shards in the
   centre, then a blue-white scan line sweeps down and reveals
   `STRUCTURAL RECOMPOSITION / LAUNCHER` line by line.
4. **4.0 – 5.25 s · System Online** — the panel settles from translucent glass
   into the app background; sidebar, top bar and content cards fade in; the logo
   shrinks to the sidebar brand slot (30, 30). The native layer then shows the
   main window and closes the splash.

With `prefers-reduced-motion`, the sequence collapses to a 1.4 s fade.

## Light and dark themes

The splash and the main window read the same `settings.theme`
(`dark` / `light` / `system`):

- before the animation starts, `main.ts` calls `splash_theme` for the persisted
  setting; `system` is resolved with `prefers-color-scheme`, matching the main
  window's `resolveTheme`;
- dark keeps the original cool glass and blue-white scan;
- light uses translucent white glass, teal edges and deep-teal type; the shell
  skeleton uses a light sidebar and white cards;
- both variants settle into the same `--bg` as the shell (`#161618` dark,
  `#f4f4f5` light), so the native window swap does not flash;
- the logo uses the original asset in both themes and is never recoloured; light
  mode relies only on the existing soft glow behind it.

Theme resolution and palettes live in `src/splash/palette.ts`; the module has no
DOM dependency and is covered for explicit themes, `system` and missing values.

## Preview

The dev server can freeze any frame in either appearance (debug-only query
parameters; the real splash window never carries them):

```text
http://localhost:1420/splash.html?theme=light&t=3.4
http://localhost:1420/splash.html?theme=dark&t=4.6
```

## Native window constraints

- `transparent(true)` + `decorations(false)` + `shadow(false)`, transparent per pixel;
- exactly the same size and position as the main window (`inner_size` /
  `inner_position`, converted for DPI), so the hand-off never moves or resizes;
- `always_on_top` + `skip_taskbar`, no taskbar entry and no desktop changes;
- the main window is `visible: false` in `tauri.conf.json` and is revealed by the
  `splash_finish` command;
- a 9 s safety timeout shows the main window even if the page crashes or
  `requestAnimationFrame` is throttled;
- `SRL_SKIP_SPLASH=1` skips the animation (CI, screenshots, debugging).

## Performance and edge handling

- The large opening haze no longer uses Canvas `lighter` compositing (about two
  million pixels per frame, and the only part that dropped frames). It is now a
  CSS radial gradient behind the canvas, with opacity animated by the compositor;
  measured at DPR 1.5 this moved from about 41 fps to a stable 60 fps.
- Cache layers now allocate their backing store at the device pixel ratio. They
  previously used only CSS dimensions while applying a DPR transform, which
  clipped the right and bottom edges on Retina screens and produced a hard seam;
  the main canvas DPR cap is now 1.25.
- The refraction band gets a vertical fade and is clipped to the rounded panel,
  removing the visible rectangle edge as it swept across. The outer bloom is
  thinner (9 px → 6 px) and less opaque, so it no longer reads as a thick border.
- Title text is pre-rendered into a small shadowed sprite; each frame does one
  `drawImage` instead of per-frame `fillText + shadowBlur`.

## Why not DWM Acrylic/Mica

Acrylic/Mica affects the **whole rectangular HWND**, painting a blurred rectangle
outside the rounded corners and giving the transparency away. CSS
`backdrop-filter` can only blur webview content, not sample the desktop. This
implementation uses per-pixel transparency plus translucent glass materials
(cool gradient, two-layer highlight, edge glow, scan light) so the wallpaper is
genuinely visible — transparent background is not a solid fill. True desktop
blur would require platform-level rounded-region clipping (for example
`DwmSetWindowAttribute` plus a window region on Windows), which is intentionally
out of scope for now.

## Verification

```bash
npx vitest run src/test/splash-timeline.test.ts src/test/splash-palette.test.ts
npm run build
cargo clippy -p sr-launcher --all-targets -- -D warnings
npm run dev:desktop        # observe on the desktop; SRL_SKIP_SPLASH=1 skips it
```
