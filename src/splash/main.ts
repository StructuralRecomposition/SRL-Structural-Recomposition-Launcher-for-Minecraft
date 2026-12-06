/**
 * SRL desktop splash.
 *
 * Runs in a per-pixel transparent, undecorated window that exactly covers the
 * region where the real launcher appears. The desktop stays visible through it.
 *
 * Performance notes: this surface is composited by the OS at Retina scale, so
 * everything expensive is pre-rendered once per resize (glass panel, sheens,
 * shell skeleton, glow sprites) and then drawn as images. No per-frame
 * `shadowBlur`, no full-screen gradient allocation, and the backing store is
 * capped at 1.5x DPR — the animation must stay smooth on integrated GPUs.
 */

import { invoke } from "@tauri-apps/api/core";
import logoUrl from "../assets/logo.png";
import { resolveSplashTheme, splashPalette, type SplashPalette, type SplashTheme } from "./palette";
import {
  SPLASH,
  clamp01,
  easeInOutCubic,
  easeOutCubic,
  easeOutExpo,
  isFinished,
  lerp,
  mulberry32,
  progress,
  smoothstep,
} from "./timeline";

const canvas = document.getElementById("scene") as HTMLCanvasElement;
const haze = document.getElementById("haze") as HTMLDivElement | null;
const ctx = canvas.getContext("2d", { alpha: true }) as CanvasRenderingContext2D | null;
if (!ctx) throw new Error("2d canvas unavailable");
const scene: CanvasRenderingContext2D = ctx;

const FONT_STACK =
  '"Segoe UI Variable Display", "Segoe UI", -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';

// Replaced during boot once the persisted theme is known. The animation never
// starts before that, so the first painted frame is already correct.
let palette: SplashPalette = splashPalette("dark");

const PANEL_INSET = 12;
const PANEL_RADIUS = 14;
const MAX_DPR = 1.25;

const reduced =
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let width = 1;
let height = 1;
let dpr = 1;

type Fragment = {
  side: 0 | 1 | 2 | 3;
  along: number;
  depth: number;
  size: number;
  delay: number;
  spin: number;
  skew: number;
  alpha: number;
};

type LogoShard = {
  angle: number;
  radius: number;
  targetX: number;
  targetY: number;
  size: number;
  delay: number;
  spin: number;
  alpha: number;
};

const rng = mulberry32(0x5a17c0de);
let fragments: Fragment[] = [];
let logoShards: LogoShard[] = [];

// ------------------------------------------------------------------ caches

function layer(w: number, h: number): { el: HTMLCanvasElement; g: CanvasRenderingContext2D } {
  const el = document.createElement("canvas");
  // Cache at the same device scale as the visible canvas. Allocating only the
  // CSS size here used to clip the right/bottom of the glass and shell layers
  // on Retina screens, which showed up as a hard seam mid-animation.
  el.width = Math.max(1, Math.round(w * dpr));
  el.height = Math.max(1, Math.round(h * dpr));
  const g = el.getContext("2d") as CanvasRenderingContext2D;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { el, g };
}

let glassLayer: HTMLCanvasElement | null = null;
let shellSidebar: HTMLCanvasElement | null = null;
let shellContent: HTMLCanvasElement | null = null;
let sheenSprite: HTMLCanvasElement | null = null;
let scanLineSprite: HTMLCanvasElement | null = null;
let scanGlowSprite: HTMLCanvasElement | null = null;
let logoGlowSprite: HTMLCanvasElement | null = null;
let titleSprite: HTMLCanvasElement | null = null;
let titleSpriteW = 0;
const TITLE_SPRITE_H = 100;

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.max(0, Math.min(r, Math.min(w, h) / 2));
  g.beginPath();
  g.moveTo(x + radius, y);
  g.lineTo(x + w - radius, y);
  g.arcTo(x + w, y, x + w, y + radius, radius);
  g.lineTo(x + w, y + h - radius);
  g.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  g.lineTo(x + radius, y + h);
  g.arcTo(x, y + h, x, y + h - radius, radius);
  g.lineTo(x, y + radius);
  g.arcTo(x, y, x + radius, y, radius);
  g.closePath();
}

function buildGlassLayer(): void {
  const { el, g } = layer(width, height);
  const x = PANEL_INSET;
  const y = PANEL_INSET;
  const w = width - PANEL_INSET * 2;
  const h = height - PANEL_INSET * 2;

  roundRect(g, x, y, w, h, PANEL_RADIUS);
  const glass = g.createLinearGradient(x, y, x + w * 0.7, y + h);
  glass.addColorStop(0, palette.glass[0]);
  glass.addColorStop(0.55, palette.glass[1]);
  glass.addColorStop(1, palette.glass[2]);
  g.fillStyle = glass;
  g.fill();

  const film = g.createLinearGradient(x, y, x, y + h * 0.55);
  film.addColorStop(0, palette.glassFilm);
  film.addColorStop(1, "rgba(0, 0, 0, 0)");
  g.fillStyle = film;
  g.fill();

  const edge = g.createLinearGradient(x, y, x + w, y + h);
  edge.addColorStop(0, palette.glassEdge[0]);
  edge.addColorStop(0.45, palette.glassEdge[1]);
  edge.addColorStop(1, palette.glassEdge[2]);
  g.strokeStyle = edge;
  g.lineWidth = 1;
  roundRect(g, x + 0.5, y + 0.5, w - 1, h - 1, PANEL_RADIUS);
  g.stroke();

  glassLayer = el;
}

function buildSheenSprite(): void {
  const sw = Math.max(48, width * 0.5);
  const { el, g } = layer(sw, height);
  const grad = g.createLinearGradient(0, 0, sw, 0);
  palette.sheen.forEach((color, index) => {
    grad.addColorStop([0, 0.45, 0.5, 0.55, 1][index], color);
  });
  g.fillStyle = grad;
  g.fillRect(0, 0, sw, height);

  // Fade the reflected band out before the panel's top/bottom edges. Without
  // this mask the diagonal gradient retained alpha at the sprite border and
  // left a visible rectangular seam as it swept across the glass.
  const vertical = g.createLinearGradient(0, 0, 0, height);
  vertical.addColorStop(0, "rgba(0, 0, 0, 0)");
  vertical.addColorStop(0.16, "rgba(0, 0, 0, 0.92)");
  vertical.addColorStop(0.84, "rgba(0, 0, 0, 0.92)");
  vertical.addColorStop(1, "rgba(0, 0, 0, 0)");
  g.globalCompositeOperation = "destination-in";
  g.fillStyle = vertical;
  g.fillRect(0, 0, sw, height);
  sheenSprite = el;
}


function buildScanSprites(): void {
  const line = layer(width, 4);
  const lg = line.g.createLinearGradient(0, 0, width, 0);
  palette.scanLine.forEach((color, index) => {
    lg.addColorStop([0, 0.18, 0.5, 0.82, 1][index], color);
  });
  line.g.fillStyle = lg;
  line.g.fillRect(0, 0, width, 4);
  scanLineSprite = line.el;

  const glow = layer(width, 64);
  const gg = glow.g.createLinearGradient(0, 0, 0, 64);
  palette.scanGlow.forEach((color, index) => {
    gg.addColorStop([0, 0.5, 1][index], color);
  });
  glow.g.fillStyle = gg;
  glow.g.fillRect(0, 0, width, 64);
  scanGlowSprite = glow.el;
}

function buildLogoGlow(): void {
  const size = 256;
  const { el, g } = layer(size, size);
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, palette.logoGlow[0]);
  grad.addColorStop(0.45, palette.logoGlow[1]);
  grad.addColorStop(1, "rgba(0, 0, 0, 0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  logoGlowSprite = el;
}

function buildShellCaches(): void {
  // Sidebar plane + brand/nav placeholders, drawn at full alpha once.
  const sidebarW = Math.min(226, width * 0.24);
  {
    const { el, g } = layer(sidebarW, height);
    g.fillStyle = palette.sidebarFill;
    g.fillRect(0, 0, sidebarW, height);
    g.strokeStyle = palette.sidebarBorder;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(sidebarW - 0.5, 0);
    g.lineTo(sidebarW - 0.5, height);
    g.stroke();

    g.fillStyle = palette.sidebarLabelStrong;
    roundRect(g, sidebarW - 92, 19, 54, 6, 3);
    g.fill();
    g.fillStyle = palette.sidebarLabelSoft;
    roundRect(g, sidebarW - 92, 31, 72, 4, 2);
    g.fill();

    const navStart = 62;
    for (let i = 0; i < 9; i += 1) {
      const rowY = navStart + i * 30;
      const active = i === 0;
      if (active) {
        g.fillStyle = palette.navActiveFill;
        roundRect(g, 8, rowY - 8, sidebarW - 16, 26, 6);
        g.fill();
        g.fillStyle = palette.navActiveBar;
        roundRect(g, 14, rowY - 2, 3, 12, 1.5);
        g.fill();
      }
      g.fillStyle = active ? palette.navTextActive : palette.navText;
      roundRect(g, 24, rowY - 2, 54 + ((i * 37) % 46), 5, 2.5);
      g.fill();
    }
    shellSidebar = el;
  }

  // Content area: hero card + three cards.
  {
    const contentX = sidebarW + 22;
    const contentW = width - contentX - 22;
    const { el, g } = layer(contentW, height);
    const topbarH = 44;
    const heroY = topbarH + 26;
    const heroH = Math.max(96, height * 0.22);
    g.fillStyle = palette.heroFill;
    roundRect(g, 0, heroY, contentW, heroH, 10);
    g.fill();
    g.strokeStyle = palette.cardBorder;
    g.lineWidth = 1;
    g.stroke();

    g.fillStyle = palette.heroPlaceholderStrong;
    roundRect(g, 18, heroY + 18, Math.min(220, contentW * 0.3), 7, 3.5);
    g.fill();
    g.fillStyle = palette.heroPlaceholderSoft;
    roundRect(g, 18, heroY + 33, Math.min(320, contentW * 0.45), 5, 2.5);
    g.fill();

    const gap = 12;
    const cols = 3;
    const cardW = (contentW - gap * (cols - 1)) / cols;
    const rowY = heroY + heroH + gap;
    const rowH = Math.max(70, height - rowY - 24);
    if (rowH > 40) {
      for (let i = 0; i < cols; i += 1) {
        const x = i * (cardW + gap);
        g.fillStyle = palette.cardFill;
        roundRect(g, x, rowY, cardW, rowH, 9);
        g.fill();
        g.strokeStyle = palette.cardBorder;
        g.stroke();
        g.fillStyle = palette.cardPlaceholderStrong;
        roundRect(g, x + 14, rowY + 14, Math.min(70, cardW * 0.5), 5, 2.5);
        g.fill();
        g.fillStyle = palette.cardPlaceholderSoft;
        roundRect(g, x + 14, rowY + 26, Math.min(110, cardW * 0.7), 4, 2);
        g.fill();
      }
    }
    shellContent = el;
  }
}

function buildTitleSprite(): void {
  const tw = Math.min(width - 48, 620);
  const { el, g } = layer(tw, TITLE_SPRITE_H);
  g.shadowColor = palette.titleShadow;
  g.shadowBlur = 12;
  trackingOn(
    g,
    "STRUCTURAL RECOMPOSITION",
    tw / 2,
    24,
    `500 15px ${FONT_STACK}`,
    4.4,
    0.92,
    palette.titleMain,
  );
  trackingOn(
    g,
    "LAUNCHER",
    tw / 2,
    48,
    `500 10px ${FONT_STACK}`,
    7.2,
    0.55,
    palette.titleSub,
  );
  titleSprite = el;
  titleSpriteW = tw;
}

function buildScene(): void {
  fragments = [];
  for (let i = 0; i < 20; i += 1) {
    fragments.push({
      side: Math.floor(rng() * 4) as Fragment["side"],
      along: 0.06 + rng() * 0.88,
      depth: 70 + rng() * 150,
      size: 7 + rng() * 15,
      delay: rng() * 0.55,
      spin: (rng() - 0.5) * 2.4,
      skew: rng() * Math.PI,
      alpha: 0.35 + rng() * 0.5,
    });
  }

  logoShards = [];
  for (let i = 0; i < 16; i += 1) {
    logoShards.push({
      angle: rng() * Math.PI * 2,
      radius: 130 + rng() * 190,
      targetX: (rng() - 0.5) * 120,
      targetY: (rng() - 0.5) * 120,
      size: 6 + rng() * 14,
      delay: rng() * 0.35,
      spin: (rng() - 0.5) * 3.2,
      alpha: 0.25 + rng() * 0.45,
    });
  }
}

function resize(): void {
  dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  scene.setTransform(dpr, 0, 0, dpr, 0, 0);
  buildScene();
  buildGlassLayer();
  buildSheenSprite();
  buildScanSprites();
  buildLogoGlow();
  buildShellCaches();
  buildTitleSprite();
}

const logo = new Image();
logo.decoding = "async";
logo.src = logoUrl;

let finished = false;

async function finish(): Promise<void> {
  if (finished) return;
  finished = true;
  try {
    if ("__TAURI_INTERNALS__" in window) {
      await invoke("splash_finish");
    } else {
      document.documentElement.style.transition = "opacity 220ms ease-out";
      document.documentElement.style.opacity = "0";
    }
  } catch (error) {
    console.warn("splash handoff failed", error);
  }
}

function edgePoint(
  side: number,
  along: number,
  inset: number,
): { x: number; y: number; nx: number; ny: number } {
  const left = inset;
  const top = inset;
  const right = width - inset;
  const bottom = height - inset;
  switch (side) {
    case 0:
      return { x: lerp(left, right, along), y: top, nx: 0, ny: -1 };
    case 1:
      return { x: right, y: lerp(top, bottom, along), nx: 1, ny: 0 };
    case 2:
      return { x: lerp(right, left, along), y: bottom, nx: 0, ny: 1 };
    default:
      return { x: left, y: lerp(bottom, top, along), nx: -1, ny: 0 };
  }
}

const measureCache = new Map<string, { widths: number[]; total: number }>();

function trackingOn(
  g: CanvasRenderingContext2D,
  text: string,
  cx: number,
  y: number,
  font: string,
  spacing: number,
  alpha: number,
  color: string,
): void {
  if (alpha <= 0.001) return;
  g.save();
  g.font = font;
  g.globalAlpha = alpha;
  g.fillStyle = color;
  g.textBaseline = "middle";
  const key = `${font}|${spacing}|${text}`;
  let metrics = measureCache.get(key);
  if (!metrics) {
    const chars = Array.from(text);
    const widths = chars.map((char) => g.measureText(char).width);
    const total = widths.reduce((sum, value) => sum + value, 0) + spacing * (chars.length - 1);
    metrics = { widths, total };
    measureCache.set(key, metrics);
  }
  const chars = Array.from(text);
  let x = cx - metrics.total / 2;
  chars.forEach((char, index) => {
    g.fillText(char, x, y);
    x += metrics.widths[index] + spacing;
  });
  g.restore();
}

function tracking(
  text: string,
  cx: number,
  y: number,
  font: string,
  spacing: number,
  alpha: number,
  color: string,
): void {
  trackingOn(scene, text, cx, y, font, spacing, alpha, color);
}

function drawAwakening(p: number): void {
  if (p > 0.46) {
    if (haze) haze.style.opacity = "0";
    return;
  }

  const rise = smoothstep(0.02, 0.3, p);
  const fall = 1 - smoothstep(0.3, 0.46, p);
  const intensity = rise * fall;

  // The large additive haze is a CSS radial gradient behind the canvas. Doing
  // it in canvas meant a ~2M-pixel "lighter" composite every frame, which was
  // the only part of the timeline that dropped frames on Intel GPUs.
  if (haze) {
    haze.style.opacity = String(intensity * (palette.additive ? 0.55 : 0.4));
  }

  const cx = width / 2;
  const cy = height / 2;
  for (let i = 0; i < 3; i += 1) {
    const phase = p * Math.PI * 2 + i * 1.7;
    const radius = Math.min(width, height) * (0.12 + i * 0.1) + Math.sin(phase) * 16;
    scene.beginPath();
    scene.ellipse(cx, cy, radius * 1.45, radius * 0.82, Math.sin(phase) * 0.06, 0, Math.PI * 2);
    scene.strokeStyle = `rgba(${palette.ice}, ${0.1 * intensity * (1 - i * 0.22) * palette.alphaBoost})`;
    scene.lineWidth = 1;
    scene.stroke();
  }
}

function drawGlass(p: number): { appear: number } {
  const appear = smoothstep(0.15, 0.4, p);
  const solidify = smoothstep(0.82, 0.995, p);
  if (glassLayer && appear > 0.001) {
    const fillAlpha = lerp(0.52, 1, solidify) * appear;
    scene.save();
    scene.globalAlpha = fillAlpha;
    scene.drawImage(glassLayer, 0, 0, width, height);
    scene.restore();

    const bloom = (1 - smoothstep(0.45, 0.85, p)) * appear;
    if (bloom > 0.01) {
      scene.save();
      scene.globalCompositeOperation = palette.additive ? "lighter" : "source-over";
      scene.strokeStyle = `rgba(${palette.cyan}, ${0.06 * bloom * palette.alphaBoost})`;
      scene.lineWidth = 6;
      roundRect(scene, PANEL_INSET, PANEL_INSET, width - PANEL_INSET * 2, height - PANEL_INSET * 2, PANEL_RADIUS);
      scene.stroke();
      scene.restore();
    }
  }
  return { appear };
}

function drawRefraction(p: number, appear: number): void {
  if (!sheenSprite || appear <= 0.001) return;
  const strength = appear * (1 - smoothstep(0.78, 0.95, p));
  if (strength <= 0.004) return;

  const travel = (p * 1.9) % 1;
  const bandX = lerp(-width * 0.5, width, travel);
  const spriteW = width * 0.5;

  scene.save();
  // Keep the refraction inside the rounded glass. The sheen used to paint
  // over the transparent margin and its own rectangle, which read as sharp
  // edges travelling across the window.
  roundRect(
    scene,
    PANEL_INSET,
    PANEL_INSET,
    width - PANEL_INSET * 2,
    height - PANEL_INSET * 2,
    PANEL_RADIUS,
  );
  scene.clip();
  scene.globalAlpha = strength;
  scene.drawImage(sheenSprite, bandX, 0, spriteW, height);

  const travel2 = (p * 0.9 + 0.35) % 1;
  const bandX2 = lerp(width, -spriteW, travel2);
  scene.globalAlpha = strength * 0.6;
  scene.drawImage(sheenSprite, bandX2, 0, spriteW, height);
  scene.restore();
}

function drawFragments(t: number): void {
  const local = progress(t, SPLASH.formation);
  if (local <= 0 || local >= 1) return;
  const fade = 1 - smoothstep(0.82, 1, local);

  for (const fragment of fragments) {
    const localT = clamp01((local - fragment.delay) / (1 - fragment.delay));
    if (localT <= 0 || localT >= 1) continue;
    const eased = easeOutCubic(localT);
    const target = edgePoint(fragment.side, fragment.along, PANEL_INSET);
    const depth = lerp(fragment.depth + 40, -3, eased);
    const x = target.x + target.nx * depth;
    const y = target.y + target.ny * depth;
    const alpha =
      fragment.alpha *
      fade *
      smoothstep(0, 0.18, localT) *
      (1 - smoothstep(0.72, 1, localT));
    if (alpha <= 0.002) continue;

    const size = fragment.size * lerp(0.8, 1, eased);
    scene.save();
    scene.translate(x, y);
    scene.rotate(fragment.spin * localT + fragment.skew);
    scene.beginPath();
    scene.moveTo(0, -size);
    scene.lineTo(size * 0.86, size * 0.42);
    scene.lineTo(-size * 0.62, size * 0.66);
    scene.closePath();
    scene.fillStyle = `rgba(${palette.ice}, ${alpha * 0.12 * palette.alphaBoost})`;
    scene.fill();
    scene.strokeStyle = `rgba(${palette.ice}, ${alpha * 0.6 * palette.alphaBoost})`;
    scene.lineWidth = 0.8;
    scene.stroke();
    scene.restore();
  }
}

function drawConstruction(centerX: number, centerY: number, p: number, logoSize: number, shrink: number): void {
  const local = progress(p, [0.45, 0.78]);
  if (local <= 0 || shrink >= 1) return;
  const alpha = (1 - shrink) * smoothstep(0, 0.25, local) * (1 - smoothstep(0.9, 1, local)) * 0.34;
  if (alpha <= 0.003) return;

  scene.save();
  scene.translate(centerX, centerY);
  scene.rotate(p * 0.35);
  const radius = logoSize * 1.28;
  for (let i = 0; i < 3; i += 1) {
    const start = (i / 3) * Math.PI * 2;
    scene.beginPath();
    scene.arc(0, 0, radius, start, start + Math.PI * 0.34);
    scene.strokeStyle = `rgba(${palette.ice}, ${alpha * (1 - i * 0.18) * palette.alphaBoost})`;
    scene.lineWidth = 0.9;
    scene.stroke();
  }
  for (let i = 0; i < 16; i += 1) {
    const angle = (i / 16) * Math.PI * 2;
    const long = i % 4 === 0;
    const inner = radius - (long ? 9 : 4);
    scene.beginPath();
    scene.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
    scene.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    scene.strokeStyle = `rgba(${palette.cyan}, ${alpha * (long ? 0.7 : 0.35) * palette.alphaBoost})`;
    scene.lineWidth = long ? 1 : 0.6;
    scene.stroke();
  }
  scene.restore();
}

function drawLogo(
  t: number,
  centerX: number,
  centerY: number,
  size: number,
  shrink: number,
  scanY: number,
): void {
  const reveal = smoothstep(2.5, 3.15, t);
  if (reveal <= 0.001) return;

  const converge = progress(t, [2.45, 3.35]);
  if (converge > 0 && converge < 1 && shrink < 0.5) {
    for (const shard of logoShards) {
      const localT = clamp01((converge - shard.delay) / (1 - shard.delay));
      if (localT <= 0 || localT >= 1) continue;
      const eased = easeOutExpo(localT);
      const orbit = lerp(shard.radius, 18, eased);
      const angle = shard.angle + (1 - eased) * 1.4;
      const x = centerX + Math.cos(angle) * orbit + lerp(0, shard.targetX, eased) * 0.6;
      const y = centerY + Math.sin(angle) * orbit + lerp(0, shard.targetY, eased) * 0.6;
      const alpha =
        shard.alpha * smoothstep(0, 0.15, localT) * (1 - smoothstep(0.65, 1, localT)) * (1 - shrink);
      if (alpha <= 0.003) continue;

      const s = shard.size * lerp(1, 0.45, eased);
      scene.save();
      scene.translate(x, y);
      scene.rotate(shard.spin * localT);
      scene.beginPath();
      scene.moveTo(0, -s);
      scene.lineTo(s * 0.9, s * 0.5);
      scene.lineTo(-s * 0.7, s * 0.68);
      scene.closePath();
      scene.fillStyle = `rgba(${palette.ice}, ${alpha * 0.1 * palette.alphaBoost})`;
      scene.fill();
      scene.strokeStyle = `rgba(${palette.ice}, ${Math.min(1, alpha * 0.8 * palette.alphaBoost)})`;
      scene.lineWidth = 0.7;
      scene.stroke();
      scene.restore();
    }
  }

  const opacity = smoothstep(2.75, 3.35, t) * (1 - shrink * 0.35);
  if (opacity <= 0.001) return;

  const scanned =
    scanY === Number.POSITIVE_INFINITY ? 1 : clamp01((scanY - (centerY - size / 2)) / size);
  const visible = smoothstep(0, 0.9, scanned);
  if (visible <= 0.001) return;

  if (logoGlowSprite) {
    const glowSize = size * 2.4;
    scene.save();
    scene.globalCompositeOperation = palette.additive ? "lighter" : "source-over";
    scene.globalAlpha = opacity * visible * 0.7;
    scene.drawImage(logoGlowSprite, centerX - glowSize / 2, centerY - glowSize / 2, glowSize, glowSize);
    scene.restore();
  }

  scene.save();
  scene.globalAlpha = opacity * visible;
  if (logo.complete && logo.naturalWidth > 0) {
    scene.drawImage(logo, centerX - size / 2, centerY - size / 2, size, size);
  } else {
    tracking(
      "SRL",
      centerX,
      centerY,
      `600 ${Math.round(size * 0.42)}px ${FONT_STACK}`,
      2,
      0.9,
      palette.logoFallback,
    );
  }
  scene.restore();
}

function drawScan(t: number): number {
  const local = progress(t, [3.15, 4.15]);
  if (local <= 0 || local >= 1) return Number.POSITIVE_INFINITY;
  const y = lerp(-12, height + 12, easeInOutCubic(local));
  const strength = Math.sin(Math.PI * local);

  if (scanGlowSprite && scanLineSprite) {
    scene.save();
    scene.globalCompositeOperation = palette.additive ? "lighter" : "source-over";
    scene.globalAlpha = strength;
    scene.drawImage(scanGlowSprite, 0, y - 32, width, 64);
    scene.globalAlpha = strength * 0.9;
    scene.drawImage(scanLineSprite, 0, y - 2, width, 4);
    scene.restore();
  }
  return y;
}

function drawShell(p: number): void {
  const local = smoothstep(0.8, 0.94, p);
  if (local <= 0.001) return;
  const ease = easeOutCubic(local);
  const sidebarW = Math.min(226, width * 0.24);

  if (shellSidebar) {
    scene.save();
    scene.globalAlpha = ease;
    scene.drawImage(shellSidebar, 0, 0, sidebarW, height);
    scene.restore();
  }

  const topAlpha = ease * smoothstep(0.05, 0.3, local);
  scene.save();
  scene.globalAlpha = topAlpha;
  scene.strokeStyle = palette.topbarBorder;
  scene.lineWidth = 1;
  scene.beginPath();
  scene.moveTo(sidebarW, 44.5);
  scene.lineTo(width, 44.5);
  scene.stroke();
  scene.restore();

  if (shellContent) {
    scene.save();
    scene.globalAlpha = ease * smoothstep(0.22, 0.55, local);
    scene.drawImage(shellContent, sidebarW + 22, 0, width - sidebarW - 44, height);
    scene.restore();
  }
}

function drawTitle(p: number, scanY: number): void {
  const alpha = smoothstep(0.58, 0.66, p) * (1 - smoothstep(0.82, 0.88, p));
  if (alpha <= 0.002) return;

  const centerX = width / 2;
  const baseY = height / 2 - 18;
  if (!titleSprite) return;

  scene.save();
  if (scanY !== Number.POSITIVE_INFINITY) {
    scene.beginPath();
    scene.rect(0, 0, width, scanY);
    scene.clip();
  }
  scene.globalAlpha = alpha;
  scene.drawImage(
    titleSprite,
    centerX - titleSpriteW / 2,
    baseY + 80,
    titleSpriteW,
    TITLE_SPRITE_H,
  );
  scene.restore();
}

function render(t: number): void {
  scene.clearRect(0, 0, width, height);

  if (reduced) {
    drawGlass(0.95);
    drawLogo(t, width / 2, height / 2, Math.min(width, height) * 0.18, 0, Number.POSITIVE_INFINITY);
    drawTitle(0.64, Number.POSITIVE_INFINITY);
    if (isFinished(t, true)) void finish();
    return;
  }

  const p = clamp01(t / SPLASH.total);
  drawAwakening(p);

  const { appear } = drawGlass(p);
  drawRefraction(p, appear);
  drawFragments(t);

  const shrink = smoothstep(0.86, 0.975, p);
  const centerX = lerp(width / 2, 30, shrink);
  const centerY = lerp(height / 2 - 18, 30, shrink);
  const logoSize = Math.min(150, Math.min(width, height) * 0.2);
  const size = lerp(logoSize, 26, shrink);

  drawConstruction(centerX, centerY, p, logoSize, shrink);
  const scanY = drawScan(t);
  drawShell(p);
  drawLogo(t, centerX, centerY, size, shrink, scanY);
  drawTitle(p, scanY);

  // Settle into the launcher's real background so the native swap is invisible.
  const settle = smoothstep(0.955, 1, p);
  if (settle > 0.001) {
    scene.save();
    scene.globalAlpha = settle;
    scene.fillStyle = palette.settle;
    scene.fillRect(0, 0, width, height);
    scene.restore();
  }

  if (isFinished(t, false)) void finish();
}

let start = 0;

function frame(now: number): void {
  if (start === 0) start = now;
  const t = (now - start) / 1000;
  render(t);
  if (t >= (reduced ? SPLASH.reducedTotal : SPLASH.total + 0.05)) return;
  requestAnimationFrame(frame);
}

function systemPrefersLight(): boolean {
  return window.matchMedia?.("(prefers-color-scheme: light)").matches ?? false;
}

async function detectTheme(): Promise<SplashTheme> {
  const forced = new URLSearchParams(window.location.search).get("theme");
  if (forced === "light" || forced === "dark") return forced;

  if (!("__TAURI_INTERNALS__" in window)) {
    return resolveSplashTheme(null, systemPrefersLight());
  }

  try {
    const preference = await Promise.race<string | null>([
      invoke<string>("splash_theme"),
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 400)),
    ]);
    return resolveSplashTheme(preference, systemPrefersLight());
  } catch (error) {
    console.warn("splash theme lookup failed; following the system appearance", error);
    return resolveSplashTheme(null, systemPrefersLight());
  }
}

async function boot(): Promise<void> {
  const theme = await detectTheme();
  palette = splashPalette(theme);
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.setProperty("--haze-core", palette.glow[0]);
  document.documentElement.style.setProperty("--haze-mid", palette.glow[1]);

  const decode = logo.decode().catch(() => undefined);
  await Promise.race([decode, new Promise<void>((resolve) => window.setTimeout(resolve, 650))]);
  resize();
  window.addEventListener("resize", resize);

  // Preview/debug hook: `?t=3.4` renders one frozen frame, `?theme=light`
  // forces a palette. Neither is used by the real splash window.
  const frozenParam = new URLSearchParams(window.location.search).get("t");
  const frozen = frozenParam === null ? Number.NaN : Number(frozenParam);
  if (Number.isFinite(frozen) && frozen >= 0) {
    render(frozen);
    return;
  }

  requestAnimationFrame(() => requestAnimationFrame(frame));
}

void boot();
