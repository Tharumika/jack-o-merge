// Item table for the 8-level merge chain. Pure data: no DOM or Matter.js imports.

export type Level = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export const MAX_LEVEL = 8;

/** Radius of a level 1 item, in logical units (Req 1.6). */
export const BASE_RADIUS = 16;

/** Each level's radius is this many times the level below it (Req 1.6). */
export const RADIUS_GROWTH = 1.32;

export interface ItemDef {
  readonly level: Level;
  readonly name: string;
  readonly radius: number;
}

const NAMES = [
  'Seed',
  'Sprout',
  'Gourd',
  'Pumpkin',
  "Jack-o'-Lantern",
  'Wisp',
  'Ghost',
  'Harvest Moon',
] as const;

/** Index is `level - 1`. */
export const ITEMS: readonly ItemDef[] = Object.freeze(
  NAMES.map((name, i) =>
    Object.freeze({
      level: (i + 1) as Level,
      name,
      radius: BASE_RADIUS * RADIUS_GROWTH ** i,
    }),
  ),
);

export function isLevel(n: number): n is Level {
  return Number.isInteger(n) && n >= 1 && n <= MAX_LEVEL;
}

export function radiusFor(level: Level): number {
  return ITEMS[level - 1].radius;
}

export function nameFor(level: Level): string {
  return ITEMS[level - 1].name;
}

/** The level a merge of two `level` items creates, or null for level 8 (Req 4.7). */
export function nextLevel(level: Level): Level | null {
  return level < MAX_LEVEL ? ((level + 1) as Level) : null;
}
