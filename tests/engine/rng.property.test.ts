import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { createRng, parseSeed, rollSpawnLevel } from '../../src/engine/rng';

const int32 = fc.integer({ min: -(2 ** 31), max: 2 ** 31 - 1 });

describe('engine/rng properties', () => {
  // Property 7: Spawn levels stay in range and all appear.
  // Invariant: for any seed, every roll is 1..4, and 1000 rolls contain each of 1, 2, 3, 4.
  // Validates: Requirement 3.1
  it('P7: spawn levels are 1 to 4 and all appear within 1000 rolls', () => {
    fc.assert(
      fc.property(int32, (seed) => {
        const rng = createRng(seed);
        const seen = new Set<number>();
        for (let i = 0; i < 1000; i++) seen.add(rollSpawnLevel(rng));
        // Any value outside 1..4 would show up here as an extra entry.
        expect([...seen].sort()).toEqual([1, 2, 3, 4]);
      }),
      { numRuns: 200 },
    );
  });

  // Property 8: Determinism.
  // Invariant: two RNGs built from the same seed produce identical spawn sequences,
  // and every raw value is in [0, 1).
  // Validates: Requirement 3.3
  it('P8: the same seed always produces the same sequence', () => {
    fc.assert(
      fc.property(int32, fc.integer({ min: 1, max: 500 }), (seed, length) => {
        const a = createRng(seed);
        const b = createRng(seed);
        const raw = createRng(seed);
        for (let i = 0; i < length; i++) {
          expect(rollSpawnLevel(a)).toBe(rollSpawnLevel(b));
          const r = raw();
          expect(r).toBeGreaterThanOrEqual(0);
          expect(r).toBeLessThan(1);
        }
      }),
    );
  });

  // Property 10: Seed parsing.
  // Invariant: parseSeed returns null or a 32-bit integer for any string,
  // and parseSeed(String(n)) === n for every 32-bit integer n.
  // Validates: Requirements 3.3, 3.4
  it('P10: parseSeed returns null or a 32-bit integer for any string', () => {
    const tricky = fc.constantFrom(
      '', ' ', '-', '1.5', '1e3', '0x10', ' 42', '42 ', '+7', 'NaN', 'Infinity',
      '2147483647', '2147483648', '-2147483648', '-2147483649', '99999999999', '-0',
    );
    fc.assert(
      fc.property(fc.oneof(fc.string(), fc.stringMatching(/^-?\d{1,12}$/), tricky), (raw) => {
        const seed = parseSeed(raw);
        if (seed !== null) {
          expect(Number.isInteger(seed)).toBe(true);
          expect(seed | 0).toBe(seed);
        }
      }),
    );
    expect(parseSeed(null)).toBeNull();
  });

  it('P10: parseSeed round-trips every 32-bit integer', () => {
    fc.assert(
      fc.property(int32, (n) => {
        expect(parseSeed(String(n))).toBe(n);
      }),
    );
  });
});
