// Score, best score, and safe persistence. Pure: storage is passed in, no DOM imports.

export interface ScoreState {
  readonly score: number;
  readonly best: number;
}

/** The subset of the Storage API the engine needs. Lets tests pass an in-memory store. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const BEST_KEY = 'jack-o-merge:best';

/** Up to 15 digits always fits in a safe integer. */
const STORED_BEST_PATTERN = /^\d{1,15}$/;

function sanitize(n: number): number {
  return Number.isSafeInteger(n) && n >= 0 ? n : 0;
}

/** A new Run starts at 0 (Req 5.2). */
export function startRun(best: number): ScoreState {
  return { score: 0, best: sanitize(best) };
}

/**
 * Adds points and raises the best score when beaten (Req 5.3, 5.4).
 * Anything that is not a positive safe integer is ignored, so the score can never decrease.
 */
export function addPoints(state: ScoreState, points: number): ScoreState {
  if (!Number.isSafeInteger(points) || points <= 0) return state;
  const score = Math.min(state.score + points, Number.MAX_SAFE_INTEGER);
  return { score, best: Math.max(state.best, score) };
}

/** Reads the best score. Returns 0 on a missing store, an error, or a bad value (Req 5.6). */
export function loadBest(store: KeyValueStore | null): number {
  if (store === null) return 0;
  try {
    const raw = store.getItem(BEST_KEY);
    if (raw === null || !STORED_BEST_PATTERN.test(raw)) return 0;
    return sanitize(Number(raw));
  } catch {
    return 0;
  }
}

/** Saves the best score. Never throws, even if storage is full or blocked (Req 5.5, 5.6). */
export function saveBest(store: KeyValueStore | null, best: number): void {
  if (store === null) return;
  try {
    store.setItem(BEST_KEY, String(sanitize(best)));
  } catch {
    // Storage blocked or full: the game keeps running without a saved best.
  }
}
