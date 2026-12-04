// Merge rules and contact timing. Pure: no DOM or Matter.js imports.
import { nextLevel, type Level } from './items';

/** Two same-level items must touch this long (game time) before they merge (Req 4.1). */
export const MERGE_CONTACT_MS = 100;

/** Points for two Harvest Moons vanishing (Req 4.3). */
export const HARVEST_BONUS = 100;

export interface ItemRef {
  readonly id: number;
  readonly level: Level;
  readonly x: number;
  readonly y: number;
}

export type MergeResult =
  | {
      readonly kind: 'merge';
      readonly removed: readonly [number, number];
      readonly spawn: { readonly level: Level; readonly x: number; readonly y: number };
      readonly points: number;
    }
  | {
      readonly kind: 'vanish';
      readonly removed: readonly [number, number];
      readonly points: number;
    };

/** Points for creating an item of `createdLevel`: L * (L + 1) / 2 (Req 4.2). */
export function mergePoints(createdLevel: Level): number {
  return (createdLevel * (createdLevel + 1)) / 2;
}

/** Merges two same-level items. Throws if the levels differ or the ids match. */
export function mergePair(a: ItemRef, b: ItemRef): MergeResult {
  if (a.level !== b.level) {
    throw new RangeError(`cannot merge level ${a.level} with level ${b.level}`);
  }
  if (a.id === b.id) {
    throw new RangeError(`cannot merge item ${a.id} with itself`);
  }
  const removed = [a.id, b.id] as const;
  const up = nextLevel(a.level);
  if (up === null) {
    return { kind: 'vanish', removed, points: HARVEST_BONUS };
  }
  return {
    kind: 'merge',
    removed,
    spawn: { level: up, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    points: mergePoints(up),
  };
}

interface Contact {
  readonly lo: number;
  readonly hi: number;
  readonly since: number;
}

function pairKey(a: number, b: number): string {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

/** Tracks how long each pair of items has been touching (Req 4.1, 4.5). */
export class ContactTracker {
  readonly #contacts = new Map<string, Contact>();

  /** Starts timing a contact. Ignored if the pair is already touching. */
  begin(a: number, b: number, now: number): void {
    if (a === b) return;
    const key = pairKey(a, b);
    if (this.#contacts.has(key)) return;
    this.#contacts.set(key, { lo: Math.min(a, b), hi: Math.max(a, b), since: now });
  }

  /** The pair separated: its timer resets (Req 4.5). */
  end(a: number, b: number): void {
    this.#contacts.delete(pairKey(a, b));
  }

  /** Drops every contact involving `id` (call when an item is removed). */
  forget(id: number): void {
    for (const [key, c] of this.#contacts) {
      if (c.lo === id || c.hi === id) this.#contacts.delete(key);
    }
  }

  clear(): void {
    this.#contacts.clear();
  }

  get size(): number {
    return this.#contacts.size;
  }

  /** Pairs touching for at least MERGE_CONTACT_MS, sorted by (lower id, higher id). */
  ready(now: number): Array<[number, number]> {
    const out: Array<[number, number]> = [];
    for (const c of this.#contacts.values()) {
      if (now - c.since >= MERGE_CONTACT_MS) out.push([c.lo, c.hi]);
    }
    out.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    return out;
  }
}

/**
 * Turns ready pairs into merges for one physics step (Req 4.4, 4.6).
 * Each item is used at most once; missing, self, or mixed-level pairs are skipped.
 */
export function planMerges(
  ready: ReadonlyArray<readonly [number, number]>,
  items: ReadonlyMap<number, ItemRef>,
): MergeResult[] {
  const used = new Set<number>();
  const out: MergeResult[] = [];
  for (const [idA, idB] of ready) {
    if (idA === idB || used.has(idA) || used.has(idB)) continue;
    const a = items.get(idA);
    const b = items.get(idB);
    if (a === undefined || b === undefined || a.level !== b.level) continue;
    used.add(idA);
    used.add(idB);
    out.push(mergePair(a, b));
  }
  return out;
}
