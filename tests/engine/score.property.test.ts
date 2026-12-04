import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  BEST_KEY,
  addPoints,
  loadBest,
  saveBest,
  startRun,
  type KeyValueStore,
} from '../../src/engine/score';

function memoryStore(initial: Record<string, string> = {}): KeyValueStore & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
  };
}

const throwingStore: KeyValueStore = {
  getItem: () => {
    throw new Error('SecurityError: storage blocked');
  },
  setItem: () => {
    throw new Error('QuotaExceededError');
  },
};

describe('engine/score properties', () => {
  // Property 5: Score never decreases.
  // Invariant: for any starting best and any point values (including 0, negatives, fractions,
  // NaN, and Infinity), each addPoints leaves score >= previous score and best >= score.
  // Validates: Requirements 5.3, 5.4
  it('P5: score never decreases and best is always at least the score', () => {
    const points = fc.oneof(fc.integer(), fc.double(), fc.constantFrom(0, -1, NaN, Infinity, -Infinity, 0.5));
    fc.assert(
      fc.property(fc.nat(), fc.array(points, { maxLength: 50 }), (best, deltas) => {
        let s = startRun(best);
        expect(s.score).toBe(0);
        for (const p of deltas) {
          const next = addPoints(s, p);
          expect(next.score).toBeGreaterThanOrEqual(s.score);
          expect(next.best).toBeGreaterThanOrEqual(s.best);
          expect(next.best).toBeGreaterThanOrEqual(next.score);
          expect(Number.isSafeInteger(next.score)).toBe(true);
          s = next;
        }
      }),
    );
  });

  // Property 6: Best score loading is safe.
  // Invariant: loadBest never throws and always returns a non-negative safe integer,
  // whatever is stored or if storage throws; saveBest followed by loadBest round-trips.
  // Validates: Requirement 5.6
  it('P6: loadBest returns a non-negative integer for any stored string', () => {
    const tricky = fc.constantFrom('', '-1', 'NaN', 'Infinity', '1e5', ' 12', '12.5', '0x10', '9'.repeat(16), '007');
    fc.assert(
      fc.property(fc.oneof(fc.string(), fc.stringMatching(/^\d{1,20}$/), tricky), (raw) => {
        const best = loadBest(memoryStore({ [BEST_KEY]: raw }));
        expect(Number.isSafeInteger(best)).toBe(true);
        expect(best).toBeGreaterThanOrEqual(0);
      }),
    );
    expect(loadBest(null)).toBe(0);
    expect(loadBest(memoryStore())).toBe(0);
    expect(loadBest(throwingStore)).toBe(0);
    expect(() => saveBest(throwingStore, 10)).not.toThrow();
  });

  it('P6: saveBest then loadBest round-trips any realistic best score', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 999_999_999_999_999 }), (n) => {
        const store = memoryStore();
        saveBest(store, n);
        expect(loadBest(store)).toBe(n);
      }),
    );
  });
});
