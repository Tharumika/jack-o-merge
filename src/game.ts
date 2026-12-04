// Orchestrator: state machine, fixed-step loop, dropper, merges, and game over.
// Reads no settings, so gameplay is identical in either theme and with reduced motion (Req 7.5).
// Light mode only pauses the Run (setPaused); it never changes a rule.
import { radiusFor, type Level } from './engine/items';
import { ContactTracker, planMerges, type MergeResult } from './engine/merge';
import { createRng, rollSpawnLevel, type Rng } from './engine/rng';
import { addPoints, startRun as startScore, type ScoreState } from './engine/score';
import { DOOM_HOLD_MS, NO_DOOM_TIMERS, isAboveDoom, updateDoom, type DoomTimers } from './engine/gameOver';
import { JAR, clampX } from './physics/jar';
import type { ItemSnapshot, PhysicsWorld } from './physics/world';

export type GameState = 'title' | 'playing' | 'over';

/** Fixed physics step (Req 1.4). */
export const STEP_MS = 1000 / 60;
/** Longest frame we simulate; protects against hidden tabs and slow frames (Req 1.5). */
export const MAX_FRAME_MS = 100;
/** Minimum game time between releases (Req 2.5). */
export const DROP_COOLDOWN_MS = 500;
/** Keyboard dropper speed in units per second (Req 2.3). */
export const DROPPER_SPEED = 480;
/**
 * Doom progress from which the danger cues (warning toll, countdown, heartbeat) start. Each new
 * item passes the line while it falls (measured peak 0.35, or 700 ms, for a Pumpkin in an empty
 * jar), so 0.45 keeps the cues for a real overflow. Cosmetic only: the game ends at progress 1
 * either way (Req 6.2).
 */
export const DANGER_FROM = 0.45;

export interface GameView {
  readonly state: GameState;
  readonly items: readonly ItemSnapshot[];
  readonly dropperX: number;
  readonly current: Level;
  readonly next: Level;
  /** False during the release cooldown. */
  readonly canDrop: boolean;
  /** True while any item is above the doom line (Req 6.4). */
  readonly warning: boolean;
  /** 0..1: how close the most endangered item is to ending the Run. */
  readonly doomProgress: number;
  readonly score: number;
  readonly best: number;
  readonly gameTime: number;
  /** True while the Run is frozen (the pumpkins sleep in Light mode). */
  readonly paused: boolean;
}

export interface GameEvents {
  onStateChange?(state: GameState): void;
  onDrop?(level: Level, x: number): void;
  /**
   * `spawnedId` is the new item's id for merges, null for Harvest Moon vanishes.
   * `at` is the midpoint of the two removed items, and `parts` are the two removed items as
   * they were just before the merge (null if either was missing), for effects.
   */
  onMerge?(
    result: MergeResult,
    spawnedId: number | null,
    at: { x: number; y: number },
    parts: readonly [ItemSnapshot, ItemSnapshot] | null,
  ): void;
  onScore?(score: number, best: number): void;
}

export interface GameOptions {
  readonly physics: PhysicsWorld;
  /** Seed for each Run. Called at every start, so a fixed seed replays the same sequence. */
  readonly seedForRun: () => number;
  readonly initialBest: number;
  readonly events?: GameEvents;
}

export interface Game {
  start(): void;
  /** Feeds one animation frame; advances physics in fixed steps. */
  frame(nowMs: number): void;
  requestDrop(): boolean;
  /** Pointer target in logical x, or null to stop following. */
  setDropperTarget(x: number | null): void;
  setKeyDirection(dir: -1 | 0 | 1): void;
  /**
   * Freezes or resumes the Run. While paused nothing advances: no physics steps, no dropper
   * movement, no doom timer, no drops. Positions, velocities, and the score stay as they were.
   */
  setPaused(paused: boolean): void;
  view(): GameView;
}

export function createGame(opts: GameOptions): Game {
  const { physics, events = {} } = opts;

  let state: GameState = 'title';
  let paused = false;
  let gameTime = 0;
  let accumulator = 0;
  let lastFrame: number | null = null;

  let rng: Rng = createRng(opts.seedForRun());
  let current: Level = rollSpawnLevel(rng);
  let next: Level = rollSpawnLevel(rng);
  let dropperX = (JAR.left + JAR.right) / 2;
  let targetX: number | null = null;
  let keyDir: -1 | 0 | 1 = 0;
  let lastDropAt = -Infinity;

  let score: ScoreState = startScore(opts.initialBest);
  const contacts = new ContactTracker();
  let doomTimers: DoomTimers = NO_DOOM_TIMERS;
  let warning = false;
  let doomProgress = 0;
  let items: ItemSnapshot[] = [];

  physics.setContactHandler({
    begin: (a, b) => contacts.begin(a, b, gameTime),
    end: (a, b) => contacts.end(a, b),
  });

  const setState = (s: GameState): void => {
    state = s;
    events.onStateChange?.(s);
  };

  const moveDropper = (ms: number): void => {
    if (keyDir !== 0) {
      dropperX += (keyDir * DROPPER_SPEED * ms) / 1000;
      targetX = null; // keys take over from the pointer until it moves again
    } else if (targetX !== null) {
      dropperX = targetX;
    }
    dropperX = clampX(dropperX, radiusFor(current));
  };

  const applyMerge = (m: MergeResult, byId: ReadonlyMap<number, ItemSnapshot>): void => {
    const a = byId.get(m.removed[0]);
    const b = byId.get(m.removed[1]);
    const at = a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : { x: JAR.width / 2, y: JAR.floor };
    for (const id of m.removed) {
      physics.removeItem(id);
      contacts.forget(id);
    }
    let spawnedId: number | null = null;
    if (m.kind === 'merge') {
      const r = radiusFor(m.spawn.level);
      const x = clampX(m.spawn.x, r);
      const y = Math.min(m.spawn.y, JAR.floor - r);
      spawnedId = physics.addItem(m.spawn.level, x, y);
    }
    score = addPoints(score, m.points);
    events.onMerge?.(m, spawnedId, at, a && b ? [a, b] : null);
    events.onScore?.(score.score, score.best);
  };

  const tick = (): void => {
    moveDropper(STEP_MS);
    gameTime += STEP_MS;
    physics.step(STEP_MS);

    const before = physics.snapshot();
    const byId = new Map(before.map((s) => [s.id, s]));
    const merges = planMerges(contacts.ready(gameTime), byId);
    for (const m of merges) applyMerge(m, byId);
    items = merges.length > 0 ? physics.snapshot() : before;

    const above = new Set<number>();
    for (const it of items) if (isAboveDoom(it.y, it.radius, JAR.doomY)) above.add(it.id);
    const doom = updateDoom(doomTimers, above, gameTime);
    doomTimers = doom.timers;
    warning = doom.warning;
    let oldest = gameTime;
    for (const since of doomTimers.values()) oldest = Math.min(oldest, since);
    doomProgress = Math.min(1, (gameTime - oldest) / DOOM_HOLD_MS);

    if (doom.over) setState('over');
  };

  return {
    start() {
      physics.clear();
      contacts.clear();
      items = [];
      doomTimers = NO_DOOM_TIMERS;
      warning = false;
      doomProgress = 0;
      gameTime = 0;
      accumulator = 0;
      lastDropAt = -Infinity;
      rng = createRng(opts.seedForRun());
      current = rollSpawnLevel(rng);
      next = rollSpawnLevel(rng);
      dropperX = clampX(dropperX, radiusFor(current));
      score = startScore(score.best);
      events.onScore?.(score.score, score.best);
      setState('playing');
    },

    frame(nowMs) {
      const dt = lastFrame === null ? 0 : Math.min(Math.max(nowMs - lastFrame, 0), MAX_FRAME_MS);
      lastFrame = nowMs;
      if (state !== 'playing') {
        accumulator = 0;
        return;
      }
      // The frame clock keeps running while paused, so resuming never replays the pause.
      if (paused) return;
      accumulator += dt;
      while (accumulator >= STEP_MS && state === 'playing') {
        tick();
        accumulator -= STEP_MS;
      }
    },

    requestDrop() {
      if (state !== 'playing' || paused || gameTime - lastDropAt < DROP_COOLDOWN_MS) return false;
      const level = current;
      const x = clampX(dropperX, radiusFor(level));
      physics.addItem(level, x, JAR.dropY);
      items = physics.snapshot();
      lastDropAt = gameTime;
      current = next;
      next = rollSpawnLevel(rng);
      dropperX = clampX(dropperX, radiusFor(current));
      events.onDrop?.(level, x);
      return true;
    },

    setDropperTarget(x) {
      targetX = x;
    },

    setKeyDirection(dir) {
      keyDir = dir;
    },

    setPaused(p) {
      paused = p;
    },

    view() {
      return {
        state,
        items,
        dropperX,
        current,
        next,
        canDrop: state === 'playing' && gameTime - lastDropAt >= DROP_COOLDOWN_MS,
        warning,
        doomProgress,
        score: score.score,
        best: score.best,
        gameTime,
        paused,
      };
    },
  };
}
