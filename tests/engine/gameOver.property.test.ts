import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { DOOM_HOLD_MS, NO_DOOM_TIMERS, isAboveDoom, updateDoom, type DoomTimers } from '../../src/engine/gameOver';

interface Sample {
  readonly dt: number;
  readonly above: readonly number[];
}

/**
 * Reference model, written independently of updateDoom: at sample k, an id is "doomed"
 * if it was above the line in every sample from some j to k and time[k] - time[j] >= 2000.
 */
function referenceOver(times: readonly number[], samples: readonly Sample[], k: number): boolean {
  for (const id of samples[k].above) {
    let j = k;
    while (j > 0 && samples[j - 1].above.includes(id)) j--;
    if (times[k] - times[j] >= DOOM_HOLD_MS) return true;
  }
  return false;
}

describe('engine/gameOver properties', () => {
  // Property 9: Game over timing.
  // Invariant: updateDoom reports `over` exactly when one single item has been above the
  // doom line in every sample for a continuous span of at least 2000 ms; an item that drops
  // below restarts from zero; `warning` is true exactly when some item is above.
  // Validates: Requirements 6.2, 6.3
  it('P9: game over fires only after 2 continuous seconds for one item, never earlier', () => {
    const sample = fc.record({
      dt: fc.integer({ min: 0, max: 700 }),
      above: fc.uniqueArray(fc.integer({ min: 1, max: 4 }), { maxLength: 4 }),
    });
    fc.assert(
      fc.property(fc.array(sample, { maxLength: 40 }), (samples) => {
        let timers: DoomTimers = NO_DOOM_TIMERS;
        let now = 0;
        const times: number[] = [];
        samples.forEach((s, k) => {
          now += s.dt;
          times.push(now);
          const r = updateDoom(timers, new Set(s.above), now);
          expect(r.over).toBe(referenceOver(times, samples, k));
          expect(r.warning).toBe(s.above.length > 0);
          timers = r.timers;
        });
      }),
    );
  });

  it('P9: a stream of different items passing the line never ends the game', () => {
    // Each item is above for 600 ms, then the next one takes over: shared timing would
    // reach 2000 ms, per-item timing must not.
    fc.assert(
      fc.property(fc.integer({ min: 5, max: 40 }), (count) => {
        let timers: DoomTimers = NO_DOOM_TIMERS;
        let now = 0;
        for (let id = 1; id <= count; id++) {
          for (let t = 0; t < 600; t += 100) {
            const r = updateDoom(timers, new Set([id]), now);
            expect(r.over).toBe(false);
            timers = r.timers;
            now += 100;
          }
        }
      }),
    );
  });

  it('isAboveDoom uses the top edge of the item', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 720 }), fc.integer({ min: 1, max: 120 }), (y, r) => {
        expect(isAboveDoom(y, r, 150)).toBe(y - r < 150);
      }),
    );
  });
});
