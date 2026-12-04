// Visual effects: merge bursts, merge pop, screen shake, and fog drift.
// Purely cosmetic: nothing here affects physics, merges, or scoring (Req 7.5).
import type { Level } from '../engine/items';
import { JAR } from '../physics/jar';
import { levelTint } from './itemArt';
import { css, type Palette, type Rgb } from './palette';

/** Particle pool cap (Req 9.3). */
export const MAX_PARTICLES = 200;
const POP_MS = 200;
/** Under reduced motion the pop becomes a fade of at most 150 ms (Req 7.4). */
const FADE_MS = 150;
const SHAKE_MS = 200;
const SHAKE_UNITS = 4;

export interface EffectsMode {
  /** Off in Plain mode (Req 7.2). */
  readonly particles: boolean;
  /** Off in Plain mode and under reduced motion (Req 7.2, 7.4). */
  readonly shake: boolean;
  readonly fog: boolean;
  /** Fade instead of scale pop. */
  readonly gentle: boolean;
}

export interface Effects {
  merge(x: number, y: number, level: Level, spawnedId: number | null, nowMs: number): void;
  vanish(x: number, y: number, nowMs: number): void;
  setMode(mode: EffectsMode): void;
  clear(): void;
  /** Scale and alpha for an item that may have just been created by a merge. */
  pop(id: number, nowMs: number): { scale: number; alpha: number };
  shakeOffset(nowMs: number): { x: number; y: number };
  drawFog(ctx: CanvasRenderingContext2D, nowMs: number): void;
  drawParticles(ctx: CanvasRenderingContext2D, nowMs: number): void;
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
}

export function createEffects(p: Palette): Effects {
  let mode: EffectsMode = { particles: true, shake: true, fog: true, gentle: false };
  const particles: Particle[] = [];
  const pops = new Map<number, number>(); // item id -> born at
  let shakeUntil = 0;
  let lastUpdate = 0;
  let seed = 1;
  const rand = (): number => {
    // Small LCG: effects need no quality randomness and must not touch the game RNG.
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const burst = (x: number, y: number, count: number, colors: readonly Rgb[], speed: number, now: number): void => {
    for (let i = 0; i < count; i++) {
      if (particles.length >= MAX_PARTICLES) particles.shift();
      const angle = rand() * Math.PI * 2;
      const v = speed * (0.4 + rand() * 0.6);
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - speed * 0.25,
        born: now,
        life: 450 + rand() * 450,
        size: 1.5 + rand() * 2.5,
        color: colors[i % colors.length],
      });
    }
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
  };

  return {
    merge(x, y, level, spawnedId, now) {
      if (spawnedId !== null) pops.set(spawnedId, now);
      if (mode.particles) burst(x, y, 8 + level * 2, [levelTint(p, level), p.glow], 60 + level * 18, now);
      if (mode.shake && level >= 7) shakeUntil = now + SHAKE_MS;
    },
    vanish(x, y, now) {
      if (mode.particles) burst(x, y, 60, [p.glow, p.ecto, p.pumpkin, p.text], 260, now);
      if (mode.shake) shakeUntil = now + SHAKE_MS * 1.5;
    },
    setMode(m) {
      mode = m;
      if (!m.particles) particles.length = 0;
      if (!m.shake) shakeUntil = 0;
    },
    clear() {
      particles.length = 0;
      pops.clear();
      shakeUntil = 0;
    },
    pop(id, now) {
      const born = pops.get(id);
      if (born === undefined) return { scale: 1, alpha: 1 };
      const t = now - born;
      if (mode.gentle) return { scale: 1, alpha: Math.min(1, 0.35 + (0.65 * t) / FADE_MS) };
      const k = Math.min(1, t / POP_MS);
      return { scale: 1 + 0.15 * Math.sin(k * Math.PI), alpha: 1 };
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
        g.addColorStop(0, css(p.muted, 0.07));
        g.addColorStop(1, css(p.muted, 0));
        ctx.fillStyle = g;
        ctx.fillRect(JAR.left, Math.max(JAR.rimY, y - r), JAR.right - JAR.left, r * 2);
      }
      ctx.restore();
    },
    drawParticles(ctx, now) {
      step(now);
      if (particles.length === 0) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const q of particles) {
        const life = 1 - (now - q.born) / q.life;
        ctx.globalAlpha = Math.max(0, life);
        ctx.fillStyle = css(q.color);
        ctx.beginPath();
        ctx.arc(q.x, q.y, q.size * (0.5 + life * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    },
  };
}
