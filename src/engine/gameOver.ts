// Doom line timing. Pure: no DOM or Matter.js imports.

/** An item must stay above the doom line this long (game time) to end the Run (Req 6.2). */
export const DOOM_HOLD_MS = 2000;

/** Item id -> game time when it was first seen above the line in its current stretch. */
export type DoomTimers = ReadonlyMap<number, number>;

export interface DoomUpdate {
  readonly timers: DoomTimers;
  /** True when one item has been above the line for DOOM_HOLD_MS (Req 6.2). */
  readonly over: boolean;
  /** True while any item is above the line, for the warning pulse (Req 6.4). */
  readonly warning: boolean;
}

export const NO_DOOM_TIMERS: DoomTimers = new Map();

/** An item is above the doom line when its top edge is (y grows downward). */
export function isAboveDoom(y: number, radius: number, doomY: number): boolean {
  return y - radius < doomY;
}

/**
 * Advances the per-item doom timers (Req 6.2, 6.3).
 * Items not in `aboveIds` lose their timer, so dropping back below the line resets it.
 * Each item is timed on its own, so a stream of falling items cannot add up to a game over.
 */
export function updateDoom(
  timers: DoomTimers,
  aboveIds: ReadonlySet<number>,
  now: number,
): DoomUpdate {
  const next = new Map<number, number>();
  let over = false;
  for (const id of aboveIds) {
    const since = timers.get(id) ?? now;
    next.set(id, since);
    if (now - since >= DOOM_HOLD_MS) over = true;
  }
  return { timers: next, over, warning: next.size > 0 };
}
