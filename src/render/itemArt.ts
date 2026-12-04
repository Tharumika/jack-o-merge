// Procedural item art: one drawing function per level, pre-rendered to sprites (Req 8.7, 9.2).
// Every level differs in silhouette as well as size, so color is never the only cue.
// All colors come from the token palette; derived shades use mix().
import { MAX_LEVEL, radiusFor, type Level } from '../engine/items';
import { css, mix, type Palette, type Rgb } from './palette';

interface Art {
  readonly ctx: CanvasRenderingContext2D;
  readonly r: number;
  readonly p: Palette;
  /** Glow on (off for the favicon, which has no room for it). */
  readonly glow: boolean;
  /** Device pixels per logical unit; canvas shadowBlur ignores transforms. */
  readonly px: number;
}

function setGlow(a: Art, color: Rgb, blur: number, alpha = 0.85): void {
  if (!a.glow) return;
  a.ctx.shadowColor = css(color, alpha);
  a.ctx.shadowBlur = blur * a.px;
}

function clearGlow(a: Art): void {
  a.ctx.shadowColor = css(a.p.void, 0);
  a.ctx.shadowBlur = 0;
}

function outline(a: Art): void {
  a.ctx.lineWidth = Math.max(1.5, a.r * 0.05);
  a.ctx.strokeStyle = css(a.p.void, 0.55);
  a.ctx.stroke();
}

function shine(a: Art, x: number, y: number, rx: number, ry: number, alpha = 0.28): void {
  const { ctx } = a;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, -0.6, 0, Math.PI * 2);
  ctx.fillStyle = css(a.p.text, alpha);
  ctx.fill();
}

function radial(a: Art, inner: Rgb, outer: Rgb, cx = -0.3, cy = -0.35): CanvasGradient {
  const g = a.ctx.createRadialGradient(cx * a.r, cy * a.r, a.r * 0.1, 0, 0, a.r * 1.05);
  g.addColorStop(0, css(inner));
  g.addColorStop(1, css(outer));
  return g;
}

// 1. Seed: a small dark teardrop with a pale rim.
function seed(a: Art): void {
  const { ctx, r, p } = a;
  const k = r * 1.25; // bezier control so the widest point is ~0.94 r
  const drop = (s: number, dy: number): void => {
    ctx.beginPath();
    ctx.moveTo(0, -r * s + dy);
    ctx.bezierCurveTo(k * s, -r * 0.35 * s + dy, k * s, r * s + dy, 0, r * s + dy);
    ctx.bezierCurveTo(-k * s, r * s + dy, -k * s, -r * 0.35 * s + dy, 0, -r * s + dy);
  };
  drop(1, 0);
  ctx.fillStyle = radial(a, mix(p.pumpkin, p.void, 0.15), mix(p.pumpkin, p.void, 0.55));
  ctx.fill();
  outline(a);
  drop(0.62, r * 0.12);
  ctx.lineWidth = Math.max(1, r * 0.08);
  ctx.strokeStyle = css(mix(p.pumpkin, p.text, 0.4), 0.55);
  ctx.stroke();
  shine(a, -r * 0.25, -r * 0.1, r * 0.16, r * 0.3, 0.3);
}

// 2. Sprout: a round violet bulb with two green leaves.
function sprout(a: Art): void {
  const { ctx, r, p } = a;
  const leaf = mix(p.ecto, p.void, 0.3);
  ctx.lineWidth = Math.max(1.5, r * 0.09);
  ctx.strokeStyle = css(leaf);
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.45);
  ctx.quadraticCurveTo(r * 0.06, -r * 0.62, 0, -r * 0.78);
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * r * 0.36, -r * 0.74, r * 0.38, r * 0.17, side * -0.5, 0, Math.PI * 2);
    ctx.fillStyle = css(leaf);
    ctx.fill();
    outline(a);
    ctx.beginPath();
    ctx.moveTo(side * r * 0.08, -r * 0.7);
    ctx.lineTo(side * r * 0.62, -r * 0.86);
    ctx.lineWidth = Math.max(1, r * 0.04);
    ctx.strokeStyle = css(mix(p.ecto, p.text, 0.4), 0.6);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, r * 0.16, r * 0.8, 0, Math.PI * 2);
  ctx.fillStyle = radial(a, mix(p.primary, p.ecto, 0.55), mix(p.primary, p.void, 0.35), -0.3, -0.1);
  ctx.fill();
  outline(a);
  shine(a, -r * 0.3, -r * 0.08, r * 0.22, r * 0.13);
}

// 3. Gourd: a pale bottle shape (two stacked bulbs) with stripes and a curly stem.
function gourd(a: Art): void {
  const { ctx, r, p } = a;
  const base = mix(p.pumpkin, p.text, 0.45);
  ctx.beginPath();
  ctx.arc(0, r * 0.28, r * 0.7, 0, Math.PI * 2);
  ctx.moveTo(r * 0.44, -r * 0.46);
  ctx.arc(0, -r * 0.46, r * 0.44, 0, Math.PI * 2);
  // Stroke at double width, then fill over it: only the outer silhouette stays outlined,
  // with no line across the neck where the two bulbs overlap.
  ctx.lineWidth = Math.max(3, a.r * 0.1);
  ctx.strokeStyle = css(p.void, 0.55);
  ctx.stroke();
  ctx.fillStyle = radial(a, mix(base, p.text, 0.35), mix(base, p.pumpkin, 0.35), -0.25, -0.2);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.lineWidth = r * 0.07;
  ctx.strokeStyle = css(mix(p.pumpkin, p.void, 0.05), 0.35);
  for (const x of [-0.32, 0, 0.32]) {
    ctx.beginPath();
    ctx.moveTo(x * r * 0.6, -r * 0.9);
    ctx.quadraticCurveTo(x * r * 1.6, r * 0.25, x * r * 0.9, r * 0.98);
    ctx.stroke();
  }
  ctx.restore();
  ctx.lineWidth = Math.max(1.5, r * 0.08);
  ctx.strokeStyle = css(mix(p.ecto, p.void, 0.5));
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.86);
  ctx.bezierCurveTo(r * 0.05, -r * 1.02, r * 0.3, -r * 1.0, r * 0.26, -r * 0.86);
  ctx.stroke();
  shine(a, -r * 0.3, r * 0.05, r * 0.2, r * 0.12);
  shine(a, -r * 0.16, -r * 0.6, r * 0.1, r * 0.07, 0.25);
}

// Shared pumpkin body: five overlapping lobes and a stem.
function pumpkinBody(a: Art, base: Rgb): void {
  const { ctx, r, p } = a;
  const lobes: ReadonlyArray<readonly [number, number, number, number]> = [
    [-0.6, 0.08, 0.38, 0.7],
    [0.6, 0.08, 0.38, 0.7],
    [-0.34, 0.06, 0.48, 0.8],
    [0.34, 0.06, 0.48, 0.8],
    [0, 0.06, 0.44, 0.84],
  ];
  // Stem first so the lobes overlap its base.
  ctx.beginPath();
  ctx.moveTo(-r * 0.1, -r * 0.7);
  ctx.quadraticCurveTo(-r * 0.12, -r * 0.95, r * 0.06, -r * 1.0);
  ctx.lineTo(r * 0.14, -r * 0.92);
  ctx.quadraticCurveTo(r * 0.04, -r * 0.86, r * 0.1, -r * 0.7);
  ctx.closePath();
  ctx.fillStyle = css(mix(p.ecto, p.void, 0.55));
  ctx.fill();
  outline(a);
  lobes.forEach(([x, y, rx, ry], i) => {
    ctx.beginPath();
    ctx.ellipse(x * r, y * r, rx * r, ry * r, 0, 0, Math.PI * 2);
    const depth = i < 2 ? 0.28 : i < 4 ? 0.14 : 0;
    ctx.fillStyle = radial(a, mix(base, p.text, 0.18 - depth / 2), mix(base, p.void, 0.18 + depth), x - 0.15, -0.3);
    ctx.fill();
    ctx.lineWidth = Math.max(1, r * 0.035);
    ctx.strokeStyle = css(mix(base, p.void, 0.6), 0.55);
    ctx.stroke();
  });
}

// 4. Pumpkin: wide lobes and a stem.
function pumpkin(a: Art): void {
  pumpkinBody(a, a.p.pumpkin);
  shine(a, -a.r * 0.35, -a.r * 0.35, a.r * 0.14, a.r * 0.24, 0.22);
}

// 5. Jack-o'-Lantern: a deeper pumpkin with a glowing carved face.
function jackOLantern(a: Art): void {
  const { ctx, r, p } = a;
  setGlow(a, p.pumpkin, r * 0.35, 0.5);
  pumpkinBody(a, mix(p.pumpkin, p.danger, 0.22));
  clearGlow(a);
  const face = new Path2D();
  // Eyes: triangles tilted toward the nose.
  for (const s of [-1, 1]) {
    face.moveTo(s * r * 0.48, -r * 0.08);
    face.lineTo(s * r * 0.16, -r * 0.14);
    face.lineTo(s * r * 0.3, -r * 0.42);
    face.closePath();
  }
  face.moveTo(0, -r * 0.08);
  face.lineTo(r * 0.09, r * 0.08);
  face.lineTo(-r * 0.09, r * 0.08);
  face.closePath();
  // Jagged grin.
  face.moveTo(-r * 0.56, r * 0.2);
  face.quadraticCurveTo(0, r * 0.38, r * 0.56, r * 0.2);
  face.lineTo(r * 0.4, r * 0.48);
  face.lineTo(r * 0.24, r * 0.4);
  face.lineTo(r * 0.12, r * 0.58);
  face.lineTo(0, r * 0.46);
  face.lineTo(-r * 0.12, r * 0.58);
  face.lineTo(-r * 0.24, r * 0.4);
  face.lineTo(-r * 0.4, r * 0.48);
  face.closePath();
  const light = ctx.createRadialGradient(0, r * 0.1, r * 0.05, 0, r * 0.1, r * 0.7);
  light.addColorStop(0, css(mix(p.glow, p.text, 0.75)));
  light.addColorStop(1, css(p.glow));
  setGlow(a, p.glow, r * 0.25);
  ctx.fillStyle = light;
  ctx.fill(face);
  clearGlow(a);
  ctx.lineWidth = Math.max(1, r * 0.03);
  ctx.strokeStyle = css(mix(p.pumpkin, p.void, 0.65), 0.7);
  ctx.stroke(face);
}

// 6. Wisp: a flame with a bright core and two small eyes.
function wisp(a: Art): void {
  const { ctx, r, p } = a;
  const flame = (s: number, dy: number): Path2D => {
    const f = new Path2D();
    const cy = r * 0.22 * s + dy;
    f.moveTo(-r * 0.74 * s, cy);
    f.arc(0, cy, r * 0.74 * s, Math.PI, 0, true);
    f.bezierCurveTo(r * 0.78 * s, cy - r * 0.6 * s, r * 0.2 * s, cy - r * 0.62 * s, r * 0.14 * s, cy - r * 1.22 * s);
    f.bezierCurveTo(-r * 0.04 * s, cy - r * 0.86 * s, -r * 0.9 * s, cy - r * 0.6 * s, -r * 0.74 * s, cy);
    f.closePath();
    return f;
  };
  const outer = flame(1, 0);
  setGlow(a, p.ecto, r * 0.4, 0.7);
  ctx.fillStyle = radial(a, mix(p.ecto, p.text, 0.35), mix(p.ecto, p.primary, 0.35), 0, 0.3);
  ctx.fill(outer);
  clearGlow(a);
  ctx.lineWidth = Math.max(1.5, r * 0.04);
  ctx.strokeStyle = css(p.void, 0.45);
  ctx.stroke(outer);
  ctx.fillStyle = css(mix(p.ecto, p.text, 0.7), 0.85);
  ctx.fill(flame(0.55, r * 0.3));
  ctx.fillStyle = css(p.void, 0.85);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(s * r * 0.2, r * 0.34, r * 0.07, r * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// 7. Ghost: a dome with a wavy hem, eyes, and a small "o" mouth.
function ghost(a: Art): void {
  const { ctx, r, p } = a;
  const body = new Path2D();
  const w = r * 0.84;
  const hemY = r * 0.72;
  body.arc(0, -r * 0.08, w, Math.PI, 0);
  body.lineTo(w, hemY);
  const scallops = 4;
  for (let i = 0; i < scallops; i++) {
    const x0 = w - (2 * w * i) / scallops;
    const x1 = w - (2 * w * (i + 1)) / scallops;
    body.quadraticCurveTo((x0 + x1) / 2, hemY + r * (i % 2 === 0 ? 0.3 : 0.18), x1, hemY);
  }
  body.closePath();
  setGlow(a, p.ecto, r * 0.3, 0.55);
  ctx.fillStyle = radial(a, mix(p.text, p.glow, 0.05), mix(p.text, p.glow, 0.45));
  ctx.fill(body);
  clearGlow(a);
  ctx.lineWidth = Math.max(1.5, r * 0.035);
  ctx.strokeStyle = css(p.void, 0.4);
  ctx.stroke(body);
  ctx.fillStyle = css(p.void, 0.88);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(s * r * 0.28, -r * 0.16, r * 0.1, r * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.ellipse(0, r * 0.2, r * 0.08, r * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = css(mix(p.danger, p.text, 0.4), 0.35);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(s * r * 0.48, r * 0.06, r * 0.1, r * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  shine(a, -r * 0.42, -r * 0.5, r * 0.12, r * 0.2, 0.4);
}

// 8. Harvest Moon: a large glowing disc with craters and a sleepy face.
function harvestMoon(a: Art): void {
  const { ctx, r, p } = a;
  const pale = mix(p.text, p.pumpkin, 0.18);
  setGlow(a, mix(p.glow, p.pumpkin, 0.25), r * 0.3, 0.6);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.98, 0, Math.PI * 2);
  ctx.fillStyle = radial(a, mix(pale, p.text, 0.4), mix(pale, p.glow, 0.45));
  ctx.fill();
  clearGlow(a);
  outline(a);
  const craters: ReadonlyArray<readonly [number, number, number]> = [
    [0.45, -0.45, 0.16], [-0.55, 0.38, 0.12], [0.58, 0.32, 0.1], [-0.18, -0.68, 0.08], [0.1, 0.7, 0.09],
  ];
  for (const [x, y, cr] of craters) {
    ctx.beginPath();
    ctx.arc(x * r, y * r, cr * r, 0, Math.PI * 2);
    ctx.fillStyle = css(mix(pale, p.glow, 0.6), 0.45);
    ctx.fill();
    ctx.lineWidth = Math.max(1, r * 0.015);
    ctx.strokeStyle = css(mix(p.glow, p.void, 0.3), 0.3);
    ctx.stroke();
  }
  // Sleepy closed eyes and a small smile.
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(2, r * 0.04);
  ctx.strokeStyle = css(mix(p.glow, p.void, 0.45), 0.75);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(s * r * 0.26, -r * 0.06, r * 0.12, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, r * 0.16, r * 0.14, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();
  ctx.fillStyle = css(mix(p.danger, p.text, 0.45), 0.3);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(s * r * 0.48, r * 0.14, r * 0.11, r * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

const DRAW: Readonly<Record<Level, (a: Art) => void>> = {
  1: seed,
  2: sprout,
  3: gourd,
  4: pumpkin,
  5: jackOLantern,
  6: wisp,
  7: ghost,
  8: harvestMoon,
};

/** A main color per level, for particles and accents. */
export function levelTint(p: Palette, level: Level): Rgb {
  switch (level) {
    case 1: return mix(p.pumpkin, p.void, 0.3);
    case 2: return mix(p.primary, p.ecto, 0.5);
    case 3: return mix(p.pumpkin, p.text, 0.45);
    case 4: return p.pumpkin;
    case 5: return p.glow;
    case 6: return p.ecto;
    case 7: return mix(p.text, p.glow, 0.3);
    case 8: return mix(p.text, p.pumpkin, 0.2);
  }
}

/**
 * A pumpkin fast asleep, for the Light mode card: closed eyes, a small round mouth, and rosy
 * cheeks, carved dark because its candle is out. Fills a `cssPx` square canvas.
 */
export function paintSleepingPumpkin(canvas: HTMLCanvasElement, p: Palette, cssPx: number): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = canvas.height = Math.round(cssPx * dpr);
  const ctx = canvas.getContext('2d');
  if (ctx === null) return;
  const r = cssPx * 0.44;
  ctx.setTransform(dpr, 0, 0, dpr, (cssPx / 2) * dpr, cssPx * 0.54 * dpr);
  ctx.lineJoin = 'round';
  const a: Art = { ctx, r, p, glow: false, px: dpr };
  pumpkinBody(a, p.pumpkin);
  shine(a, -r * 0.38, -r * 0.34, r * 0.12, r * 0.2, 0.22);
  const carved = css(mix(p.pumpkin, p.void, 0.72));
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(2, r * 0.07);
  ctx.strokeStyle = carved;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(side * r * 0.3, -r * 0.12, r * 0.15, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(0, r * 0.3, r * 0.08, r * 0.11, 0, 0, Math.PI * 2);
  ctx.fillStyle = carved;
  ctx.fill();
  ctx.fillStyle = css(mix(p.danger, p.text, 0.35), 0.45);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * r * 0.54, r * 0.12, r * 0.12, r * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

export interface Sprite {
  readonly canvas: HTMLCanvasElement;
  /** Half the sprite's size in logical units (radius plus glow padding). */
  readonly half: number;
}

export interface SpriteCache {
  get(level: Level): Sprite;
  /** Soft light behind glowing levels (5 to 8), drawn with a flicker; null when there is none. */
  halo(level: Level): Sprite | null;
  readonly px: number;
  readonly glow: boolean;
}

function haloSprite(p: Palette, px: number, level: Level): Sprite {
  const r = radiusFor(level) * 1.75;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.ceil(r * 2 * px);
  const ctx = canvas.getContext('2d');
  if (ctx !== null) {
    const tint = level === 5 ? p.pumpkin : level === 8 ? mix(p.text, p.pumpkin, 0.25) : p.ecto;
    const g = ctx.createRadialGradient(r * px, r * px, 0, r * px, r * px, r * px);
    g.addColorStop(0, css(tint, 0.38));
    g.addColorStop(0.45, css(tint, 0.14));
    g.addColorStop(1, css(tint, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  return { canvas, half: r };
}

/** Renders every level once at `px` device pixels per logical unit (Req 9.2). */
export function createSpriteCache(p: Palette, px: number, glow: boolean): SpriteCache {
  const shine = glow;
  const sprites: Sprite[] = [];
  const halos: Array<Sprite | null> = [];
  for (let i = 1; i <= MAX_LEVEL; i++) {
    const level = i as Level;
    const r = radiusFor(level);
    const pad = (shine ? r * 0.45 : 0) + 4;
    const half = r + pad;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = Math.ceil(half * 2 * px);
    const ctx = canvas.getContext('2d');
    if (ctx !== null) {
      ctx.setTransform(px, 0, 0, px, half * px, half * px);
      ctx.lineJoin = 'round';
      DRAW[level]({ ctx, r, p, glow: shine, px });
    }
    sprites.push({ canvas, half });
    halos.push(shine && level >= 5 ? haloSprite(p, px, level) : null);
  }
  return { get: (level) => sprites[level - 1], halo: (level) => halos[level - 1], px, glow: shine };
}
