import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import type { Level } from '../../src/engine/items';
import {
  ContactTracker,
  HARVEST_BONUS,
  MERGE_CONTACT_MS,
  mergePair,
  mergePoints,
  planMerges,
  type ItemRef,
} from '../../src/engine/merge';

const coord = fc.integer({ min: -10_000, max: 10_000 });
const anyLevel = fc.integer({ min: 1, max: 8 }).map((n) => n as Level);
const levelBelow8 = fc.integer({ min: 1, max: 7 }).map((n) => n as Level);

const pairOf = (level: fc.Arbitrary<Level>) =>
  fc
    .tuple(level, coord, coord, coord, coord, fc.uniqueArray(fc.nat(), { minLength: 2, maxLength: 2 }))
    .map(([lvl, ax, ay, bx, by, [idA, idB]]) => ({
      a: { id: idA, level: lvl, x: ax, y: ay } satisfies ItemRef,
      b: { id: idB, level: lvl, x: bx, y: by } satisfies ItemRef,
    }));

describe('engine/merge properties', () => {
  // Property 1: A merge yields exactly one next-level item at the midpoint.
  // Invariant: merging two level-N items (N < 8) removes both ids and spawns exactly one
  // level N+1 item at the midpoint, worth mergePoints(N+1) > 0.
  // Validates: Requirements 4.1, 4.2
  it('P1: two level-N items (N < 8) become one level N+1 item at their midpoint', () => {
    fc.assert(
      fc.property(pairOf(levelBelow8), ({ a, b }) => {
        const r = mergePair(a, b);
        expect(r.kind).toBe('merge');
        if (r.kind !== 'merge') return;
        expect([...r.removed].sort()).toEqual([a.id, b.id].sort());
        expect(r.spawn.level).toBe(a.level + 1);
        // Integer coordinates make the midpoint exact in floating point.
        expect(2 * r.spawn.x).toBe(a.x + b.x);
        expect(2 * r.spawn.y).toBe(a.y + b.y);
        expect(r.points).toBe(mergePoints(r.spawn.level));
        expect(r.points).toBeGreaterThan(0);
      }),
    );
  });

  // Property 2: Level 8 never becomes level 9.
  // Invariant: two level-8 items vanish for HARVEST_BONUS with no spawn, and no merge
  // of any equal-level pair ever spawns a level above 8.
  // Validates: Requirements 4.3, 4.7
  it('P2: level 8 pairs vanish for the bonus; nothing above level 8 is created', () => {
    fc.assert(
      fc.property(pairOf(fc.constant(8 as Level)), ({ a, b }) => {
        const r = mergePair(a, b);
        expect(r).toEqual({ kind: 'vanish', removed: [a.id, b.id], points: HARVEST_BONUS });
        expect('spawn' in r).toBe(false);
      }),
    );
    fc.assert(
      fc.property(pairOf(anyLevel), ({ a, b }) => {
        const r = mergePair(a, b);
        if (r.kind === 'merge') expect(r.spawn.level).toBeLessThanOrEqual(8);
      }),
    );
  });

  it('P2: mixed levels are rejected by mergePair', () => {
    fc.assert(
      fc.property(anyLevel, anyLevel, (la, lb) => {
        fc.pre(la !== lb);
        expect(() => mergePair({ id: 1, level: la, x: 0, y: 0 }, { id: 2, level: lb, x: 0, y: 0 })).toThrow(
          RangeError,
        );
      }),
    );
  });

  // Property 3: Planned merges are valid and disjoint.
  // Invariant: every result of planMerges comes from a listed pair of existing, same-level
  // items; no id appears in two results; and no valid listed pair is left with both ids unused.
  // Validates: Requirements 4.4, 4.6
  it('P3: planMerges only merges listed same-level pairs, each item at most once', () => {
    const scenario = fc
      .array(fc.integer({ min: 1, max: 4 }), { minLength: 0, maxLength: 12 })
      .chain((levels) => {
        // Ids 1..n exist; ids up to n + 3 may appear in pairs but are missing from the map.
        const maxId = levels.length + 3;
        const id = fc.integer({ min: 1, max: maxId });
        return fc.tuple(fc.constant(levels), fc.array(fc.tuple(id, id), { maxLength: 30 }));
      });

    fc.assert(
      fc.property(scenario, ([levels, ready]) => {
        const items = new Map<number, ItemRef>(
          levels.map((lvl, i) => [i + 1, { id: i + 1, level: lvl as Level, x: i, y: 0 }]),
        );
        const results = planMerges(ready, items);

        const listed = new Set(ready.map(([p, q]) => (p < q ? `${p}:${q}` : `${q}:${p}`)));
        const used = new Set<number>();
        for (const r of results) {
          const [p, q] = r.removed;
          expect(listed.has(p < q ? `${p}:${q}` : `${q}:${p}`)).toBe(true);
          expect(items.get(p)?.level).toBeDefined();
          expect(items.get(p)?.level).toBe(items.get(q)?.level);
          expect(used.has(p) || used.has(q)).toBe(false);
          used.add(p);
          used.add(q);
        }
        // Greedy maximality: a valid pair is never skipped while both items are free.
        for (const [p, q] of ready) {
          const a = items.get(p);
          const b = items.get(q);
          if (p !== q && a && b && a.level === b.level) {
            expect(used.has(p) || used.has(q)).toBe(true);
          }
        }
      }),
    );
  });

  // Property 4: Contact timing.
  // Invariant: ready(now) reports exactly the pairs that are currently touching (begun, not
  // ended or forgotten) for at least MERGE_CONTACT_MS since the first begin of that contact.
  // Validates: Requirements 4.1, 4.5
  it('P4: ready() matches a reference model of contact timers', () => {
    const id = fc.integer({ min: 1, max: 5 });
    const dt = fc.integer({ min: 0, max: 80 });
    const op = fc.oneof(
      fc.record({ type: fc.constant('begin' as const), a: id, b: id, dt }),
      fc.record({ type: fc.constant('end' as const), a: id, b: id, dt }),
      fc.record({ type: fc.constant('forget' as const), a: id, b: fc.constant(0), dt }),
      fc.record({ type: fc.constant('ready' as const), a: fc.constant(0), b: fc.constant(0), dt }),
    );

    fc.assert(
      fc.property(fc.array(op, { maxLength: 60 }), (ops) => {
        const tracker = new ContactTracker();
        const model = new Map<string, number>(); // "lo:hi" -> since
        let now = 0;
        for (const o of ops) {
          now += o.dt;
          const lo = Math.min(o.a, o.b);
          const hi = Math.max(o.a, o.b);
          switch (o.type) {
            case 'begin':
              tracker.begin(o.a, o.b, now);
              if (o.a !== o.b && !model.has(`${lo}:${hi}`)) model.set(`${lo}:${hi}`, now);
              break;
            case 'end':
              tracker.end(o.a, o.b);
              model.delete(`${lo}:${hi}`);
              break;
            case 'forget':
              tracker.forget(o.a);
              for (const key of [...model.keys()]) {
                if (key.split(':').map(Number).includes(o.a)) model.delete(key);
              }
              break;
            case 'ready': {
              const expected = [...model.entries()]
                .filter(([, since]) => now - since >= MERGE_CONTACT_MS)
                .map(([key]) => key.split(':').map(Number) as [number, number])
                .sort((x, y) => x[0] - y[0] || x[1] - y[1]);
              expect(tracker.ready(now)).toEqual(expected);
              break;
            }
          }
          expect(tracker.size).toBe(model.size);
        }
      }),
    );
  });
});
