// Visual effects that explain the game: the two merged items flow into the new one, a ring
// spreads from the merge point, and the points rise from that exact spot. Plus embers, the
// merge pop, screen shake, and fog drift.
// Purely cosmetic: nothing here affects physics, merges, or scoring (Req 7.5).
import { radiusFor, type Level } from '../engine/items';
import type { ItemSnapshot } from '../physics/world';
import { JAR } from '../physics/jar';
import { levelTint } from './itemArt';
import { css, mix, type Palette, type Rgb } from './palette';

/** Particle pool cap (Req 9.3). */
export const MAX_PARTICLES = 200;
/** The new item grows from small to slightly too big and settles. */
const POP_MS = 340;
/** Under reduced motion the pop becomes a fade of at most 150 ms (Req 7.4). */
const FADE_MS = 150;
/** The two merged items slide into the merge point while they shrink and fade. */
const FLOW_MS = 150;
const RING_MS = 520;
const POPUP_MS = 950;
const SHAKE_MS = 200;
const SHAKE_UNITS = 4;

export interface EffectsMode {
  /** Embers. Off in Plain mode (Req 7.2). */
  readonly particles: boolean;
  /** Off in Plain mode and under reduced motion (Req 7.2, 7.4). */
  readonly shake: boolean;
  readonly fog: boolean;
  /**
   * Reduced motion: fade instead of the scale pop, no rings or flowing parts, and the points
   * appear in place instead of rising.
   */
  readonly gentle: boolean;
  /** Glow on the floating points (off in Plain mode). */
  readonly glow: boolean;
}

/** Draws one item sprite; supplied by the renderer, which owns the sprite cache. */
export type DrawItem = (level: Level, x: number, y: number, angle: number, alpha: number, scale: number) => void;

export interface Effects {
  /** A merge created `level` at (x, y). `parts` are the two items it replaced. */
  merge(
    x: number,
    y: number,
    level: Level,
    spawnedId: number | null,
    now: number,
    parts: readonly [ItemSnapshot, ItemSnapshot] | null,
    points: number,
  ): void;
  vanish(x: number, y: number, now: number, parts: readonly [ItemSnapshot, ItemSnapshot] | null, points: number): void;
  setMode(mode: EffectsMode): void;
  clear(): void;
  /** Scale and alpha for an item that may have just been created by a merge. */
  pop(id: number, nowMs: number): { scale: number; alpha: number };
  shakeOffset(nowMs: number): { x: number; y: number };
  drawFog(ctx: CanvasRenderingContext2D, nowMs: number): void;
  /** Flowing parts, rings, embers, and floating points, drawn over the items. */
  drawOver(ctx: CanvasRenderingContext2D, nowMs: number, drawItem: DrawItem): void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  life: number;
  size: number;
  color: Rgb;
  spark: boolean;
}

interface Flow {
  readonly level: Level;
  readonly x: number;
  readonly y: number;
  readonly angle: number;
  readonly tx: number;
  readonly ty: number;
  readonly born: number;
}

interface Ring {
  readonly x: number;
  readonly y: number;
  readonly from: number;
  readonly to: number;
  readonly born: number;
  readonly life: number;
  readonly color: Rgb;
  readonly width: number;
}

interface Popup {
  readonly x: number;
  readonly y: number;
  readonly text: string;
  readonly size: number;
  readonly color: Rgb;
  readonly born: number;
}

const easeOut = (k: number): number => 1 - (1 - k) ** 3;
const easeIn = (k: number): number => k * k;
/** Overshoots to about 1.1 and settles at 1. */
const backOut = (k: number): number => {
  const c = 1.9;
  return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2;
};

export function createEffects(p: Palette): Effects {
  let mode: EffectsMode = { particles: true, shake: true, fog: true, gentle: false, glow: true };
  const particles: Particle[] = [];
  const flows: Flow[] = [];
  const rings: Ring[] = [];
  const popups: Popup[] = [];
  const pops = new Map<number, number>(); // item id -> born at
  let shakeUntil = 0;
  let lastUpdate = 0;
  let seed = 1;
  const rand = (): number => {
    // Small LCG: effects need no quality randomness and must not touch the game RNG.
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const burst = (x: number, y: number, count: number, colors: readonly Rgb[], speed: number, now: number, from = 0): void => {
    for (let i = 0; i < count; i++) {
      if (particles.length >= MAX_PARTICLES) particles.shift();
      const angle = rand() * Math.PI * 2;
      const v = speed * (0.4 + rand() * 0.6);
      particles.push({
        x: x + Math.cos(angle) * from,
        y: y + Math.sin(angle) * from,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - speed * 0.25,
        born: now,
        life: 450 + rand() * 500,
        size: 1.5 + rand() * 2.5,
        color: colors[i % colors.length],
        spark: i % 4 === 0,
      });
    }
  };

  const addFlows = (parts: readonly [ItemSnapshot, ItemSnapshot] | null, x: number, y: number, now: number): void => {
    if (parts === null || mode.gentle) return;
    for (const it of parts) flows.push({ level: it.level, x: it.x, y: it.y, angle: it.angle, tx: x, ty: y, born: now });
  };

  const addPopup = (x: number, y: number, points: number, level: number, color: Rgb, now: number): void => {
    popups.push({ x, y, text: `+${points}`, size: 22 + level * 3, color, born: now });
    if (popups.length > 24) popups.shift();
  };

  const step = (now: number): void => {
    const dt = Math.min(50, Math.max(0, now - lastUpdate)) / 1000;
    lastUpdate = now;
    for (let i = particles.length - 1; i >= 0; i--) {
      const q = particles[i];
      if (now - q.born > q.life) {
        particles.splice(i, 1);
        continue;
      }
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.vx *= 0.96;
      q.vy = q.vy * 0.96 - 40 * dt; // embers drift upward
    }
    for (const [id, born] of pops) if (now - born > POP_MS) pops.delete(id);
    const expire = <T extends { born: number }>(list: T[], life: (t: T) => number): void => {
      for (let i = list.length - 1; i >= 0; i--) if (now - list[i].born > life(list[i])) list.splice(i, 1);
    };
    expire(flows, () => FLOW_MS);
    expire(rings, (r) => r.life);
    expire(popups, () => POPUP_MS);
  };

  const drawPopup = (ctx: CanvasRenderingContext2D, q: Popup, now: number): void => {
    const k = Math.min(1, (now - q.born) / POPUP_MS);
    const rise = mode.gentle ? 0 : easeOut(k) * 56;
    const scale = mode.gentle ? 1 : k < 0.18 ? 0.6 + 0.4 * backOut(k / 0.18) : 1;
    const alpha = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.translate(q.x, Math.max(28, q.y - rise));
    ctx.scale(scale, scale);
    ctx.font = `400 ${q.size}px "Pirata One", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5;
    ctx.strokeStyle = css(p.void, 0.85);
    ctx.strokeText(q.text, 0, 0);
    if (mode.glow) {
      ctx.shadowColor = css(q.color, 0.7);
      ctx.shadowBlur = 12;
    }
    ctx.fillStyle = css(q.color);
    ctx.fillText(q.text, 0, 0);
    ctx.restore();
  };

  return {
    merge(x, y, level, spawnedId, now, parts, points) {
      if (spawnedId !== null) pops.set(spawnedId, now);
      addFlows(parts, x, y, now);
      const r = radiusFor(level);
      const tint = levelTint(p, level);
      if (!mode.gentle) {
        rings.push({ x, y, from: r * 0.7, to: r * 1.9, born: now, life: RING_MS, color: mix(tint, p.text, 0.3), width: 3 + level * 0.4 });
        if (level >= 6) rings.push({ x, y, from: r * 0.9, to: r * 2.6, born: now + 90, life: RING_MS + 200, color: tint, width: 2 });
      }
      addPopup(x, y - r * 0.3, points, level, level >= 6 ? p.ecto : p.pumpkin, now);
      if (mode.particles) burst(x, y, 8 + level * 2, [tint, p.glow], 60 + level * 18, now, r * 0.6);
      if (mode.shake && level >= 7) shakeUntil = now + SHAKE_MS;
    },
    vanish(x, y, now, parts, points) {
      addFlows(parts, x, y, now);
      if (!mode.gentle) {
        for (let i = 0; i < 3; i++) {
          rings.push({ x, y, from: 40, to: 150 + i * 40, born: now + i * 120, life: 700, color: [p.glow, p.ecto, p.pumpkin][i], width: 4 - i });
        }
      }
      addPopup(x, y, points, 8, p.ecto, now);
      if (mode.particles) burst(x, y, 60, [p.glow, p.ecto, p.pumpkin, p.text], 260, now, 30);
      if (mode.shake) shakeUntil = now + SHAKE_MS * 1.5;
    },
    setMode(m) {
      mode = m;
      if (!m.particles) particles.length = 0;
      if (!m.shake) shakeUntil = 0;
      if (m.gentle) {
        flows.length = 0;
        rings.length = 0;
      }
    },
    clear() {
      particles.length = 0;
      flows.length = 0;
      rings.length = 0;
      popups.length = 0;
      pops.clear();
      shakeUntil = 0;
    },
    pop(id, now) {
      const born = pops.get(id);
      if (born === undefined) return { scale: 1, alpha: 1 };
      const t = now - born;
      if (mode.gentle) return { scale: 1, alpha: Math.min(1, 0.35 + (0.65 * t) / FADE_MS) };
      // Hold back while the parts flow in, then grow from 55% with a small overshoot.
      const k = Math.min(1, Math.max(0, (t - FLOW_MS * 0.5) / (POP_MS - FLOW_MS * 0.5)));
      return { scale: 0.55 + 0.45 * backOut(k), alpha: Math.min(1, 0.4 + t / 120) };
    },
    shakeOffset(now) {
      if (!mode.shake || now >= shakeUntil) return { x: 0, y: 0 };
      const k = (shakeUntil - now) / SHAKE_MS;
      return { x: (rand() * 2 - 1) * SHAKE_UNITS * k, y: (rand() * 2 - 1) * SHAKE_UNITS * k };
    },
    drawFog(ctx, now) {
      if (!mode.fog) return;
      const t = now / 1000;
      const banks: ReadonlyArray<readonly [number, number, number, number]> = [
        // y, radius, speed, phase
        [JAR.floor - 40, 170, 0.07, 0],
        [JAR.floor - 140, 140, 0.05, 2.1],
        [JAR.rimY + 60, 120, 0.04, 4.2],
      ];
      ctx.save();
      for (const [y, r, speed, phase] of banks) {
        const x = JAR.left + (JAR.right - JAR.left) * (0.5 + 0.42 * Math.sin(t * speed * Math.PI * 2 + phase));
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, css(p.muted, 0.08));
        g.addColorStop(1, css(p.muted, 0));
        ctx.fillStyle = g;
        ctx.fillRect(JAR.left, Math.max(JAR.rimY, y - r), JAR.right - JAR.left, r * 2);
      }
      ctx.restore();
    },
    drawOver(ctx, now, drawItem) {
      step(now);
      for (const f of flows) {
        const k = easeIn(Math.min(1, (now - f.born) / FLOW_MS));
        drawItem(f.level, f.x + (f.tx - f.x) * k, f.y + (f.ty - f.y) * k, f.angle, 1 - k * 0.8, 1 - k * 0.45);
      }
      ctx.save();
      for (const ring of rings) {
        const t = now - ring.born;
        if (t < 0) continue;
        const k = easeOut(Math.min(1, t / ring.life));
        ctx.globalAlpha = 0.85 * (1 - k);
        ctx.lineWidth = ring.width * (1 - k * 0.7);
        ctx.strokeStyle = css(ring.color);
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.from + (ring.to - ring.from) * k, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
      if (particles.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const q of particles) {
          const life = 1 - (now - q.born) / q.life;
          ctx.globalAlpha = Math.max(0, life);
          ctx.fillStyle = css(q.color);
          const s = q.size * (0.5 + life * 0.5);
          ctx.beginPath();
          if (q.spark) {
            // A four-point twinkle.
            ctx.moveTo(q.x, q.y - s * 2);
            ctx.lineTo(q.x + s * 0.5, q.y - s * 0.5);
            ctx.lineTo(q.x + s * 2, q.y);
            ctx.lineTo(q.x + s * 0.5, q.y + s * 0.5);
            ctx.lineTo(q.x, q.y + s * 2);
            ctx.lineTo(q.x - s * 0.5, q.y + s * 0.5);
            ctx.lineTo(q.x - s * 2, q.y);
            ctx.lineTo(q.x - s * 0.5, q.y - s * 0.5);
            ctx.closePath();
          } else {
            ctx.arc(q.x, q.y, s, 0, Math.PI * 2);
          }
          ctx.fill();
        }
        ctx.restore();
      }
      for (const q of popups) drawPopup(ctx, q, now);
    },
  };
}
