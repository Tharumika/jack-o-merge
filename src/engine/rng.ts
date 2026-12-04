// Seeded random numbers and spawn-level rolls. Pure: no DOM or Matter.js imports.
import type { Level } from './items';

/** Returns a uniform number in [0, 1). */
export type Rng = () => number;

/** mulberry32: small, fast, deterministic 32-bit PRNG (Req 3.3). */
export function createRng(seed: number): Rng {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Relative odds for spawn levels 1, 2, 3, 4 (Req 3.1). */
export const SPAWN_WEIGHTS = [4, 3, 2, 1] as const;

const WEIGHT_TOTAL = SPAWN_WEIGHTS.reduce((sum, w) => sum + w, 0);

/** Picks the next spawn level. Always 1 to 4 (Req 3.1). */
export function rollSpawnLevel(rng: Rng): Level {
  let r = rng() * WEIGHT_TOTAL;
  for (let i = 0; i < SPAWN_WEIGHTS.length; i++) {
    r -= SPAWN_WEIGHTS[i];
    if (r < 0) return (i + 1) as Level;
  }
  return SPAWN_WEIGHTS.length as Level;
}

const INT32_MIN = -(2 ** 31);
const INT32_MAX = 2 ** 31 - 1;
const SEED_PATTERN = /^-?\d{1,10}$/;

/**
 * Parses the untrusted `?seed=` URL value (Req 3.3, 3.4).
 * Returns a 32-bit signed integer, or null for anything else.
 */
export function parseSeed(raw: string | null): number | null {
  if (raw === null || !SEED_PATTERN.test(raw)) return null;
  const n = Number(raw);
  if (n < INT32_MIN || n > INT32_MAX) return null;
  return n | 0; // also turns -0 into 0
}

/** A fresh random 32-bit seed for normal play (Req 3.4). */
export function randomSeed(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    return crypto.getRandomValues(new Uint32Array(1))[0] | 0;
  }
  return Math.floor(Math.random() * 2 ** 32) | 0;
}
