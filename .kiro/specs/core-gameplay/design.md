# Design Document: core-gameplay

## Overview

Jack-o-Merge is a static Vite + TypeScript site. One `<canvas>` shows the jar, and a small DOM layer holds the HUD, settings, start screen, and game over dialog.

The code splits into three layers:

1. **Pure rules** in `src/engine/`: item table, seeded RNG, merge rules, contact timing, scoring, and game-over timing. No DOM and no Matter.js imports, so property tests run fast in Node.
2. **Adapters**: `src/physics/` wraps Matter.js, `src/render/` draws to Canvas 2D, `src/audio/` wraps Web Audio, and `src/ui/` handles DOM and input.
3. **Orchestrator**: `src/game.ts` owns the state machine and the fixed-step loop, and connects the layers.

Settings (Light mode, mute, reduced motion) are read only by render, audio, and UI code. The engine and physics never read them, which is how Requirement 7.5 (identical gameplay) is guaranteed. Light mode reaches the game only through `setPaused(true | false)`, which stops and resumes stepping without changing any rule (Req 7.2, 7.8).

## Architecture

```mermaid
flowchart LR
  Input[ui/input.ts<br/>pointer + keys] --> Game
  Game[src/game.ts<br/>state machine + fixed-step loop]
  Game --> Physics[physics/world.ts<br/>Matter.js]
  Physics -- same-level contact begin/end --> Game
  Game --> Engine[engine/*<br/>merge, score, gameOver, rng, items]
  Game --> Render[render/*<br/>renderer, itemArt, particles, palette]
  Game --> Audio[audio/synth.ts]
  Game --> UI[ui/*<br/>hud, settings, startScreen, gameOverDialog]
  Settings[ui/settings.ts] -. effects only .-> Render
  Settings -. effects only .-> Audio
```

### Game state machine

```mermaid
stateDiagram-v2
  [*] --> Title
  Title --> Playing: Start (click, tap, Enter, Space)
  Playing --> Over: one item above doom line for 2000 ms of game time
  Over --> Playing: Restart
```

- **Title**: start screen with the title, tagline, one-line how-to, and a Start button. No physics.
- **Playing**: physics runs, input drives the dropper, merges and doom checks run every step.
- **Over**: physics stops, the game over dialog opens. Items stay visible behind it.

### Frame loop (inside `requestAnimationFrame`)

```
STEP = 1000 / 60
frameDt = min(now - lastFrame, 100)            // Req 1.5
accumulator += frameDt
while accumulator >= STEP and state == Playing:
  applyKeyboardMovement(STEP)                  // Req 2.3
  physics.step(STEP); gameTime += STEP         // Req 1.4
  ready  = contacts.ready(gameTime)            // Req 4.1, 4.5
  merges = planMerges(ready, itemsById)        // Req 4.4, 4.6
  for m in merges: apply to physics, score, effects, audio
  doom   = updateDoom(doom.timers, aboveIds, gameTime)   // Req 6.2, 6.3
  if doom.over: endRun()
  accumulator -= STEP
render(view, effectsEnabled)
```

Game_Time is the sum of fixed steps. Because `requestAnimationFrame` stops in a hidden tab and `frameDt` is clamped, a hidden tab can never cause a game over.

## Components and Interfaces

### Layout constants: `src/physics/jar.ts`

```ts
export const JAR = {
  width: 480, height: 720,        // logical Play_Area
  left: 30, right: 450,           // inner wall faces
  floor: 690,                     // inner floor face
  rimY: 215,                      // top of the drawn jar
  doomY: 265,                     // Req 6.1
  dropY: 70,                      // Req 2.1
  wallThickness: 60,
} as const;
```

The physics walls extend from y = −400 to the floor, above the drawn rim, so items can never escape over the top.

### `src/engine/items.ts`

```ts
export type Level = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export const MAX_LEVEL = 8;
export interface ItemDef { level: Level; name: string; radius: number }
export const ITEMS: readonly ItemDef[];          // index = level - 1
export function radiusFor(level: Level): number; // 16 * 1.32^(level-1), Req 1.6
export function nameFor(level: Level): string;
export function nextLevel(level: Level): Level | null; // null for level 8
export function isLevel(n: number): n is Level;
```

| Level | Name | Radius (units) |
|---|---|---|
| 1 | Seed | 16.0 |
| 2 | Sprout | 21.1 |
| 3 | Gourd | 27.9 |
| 4 | Pumpkin | 36.8 |
| 5 | Jack-o'-Lantern | 48.6 |
| 6 | Wisp | 64.1 |
| 7 | Ghost | 84.6 |
| 8 | Harvest Moon | 111.7 |

### `src/engine/rng.ts`

```ts
export type Rng = () => number;                    // uniform in [0, 1)
export function createRng(seed: number): Rng;      // mulberry32, 32-bit integer seed
export const SPAWN_WEIGHTS: readonly [4, 3, 2, 1]; // levels 1..4, Req 3.1
export function rollSpawnLevel(rng: Rng): Level;   // always 1..4
export function parseSeed(raw: string | null): number | null; // Req 3.3, 3.4
export function randomSeed(): number;              // from crypto.getRandomValues
```

`parseSeed` accepts only `^-?\d{1,10}$` within the 32-bit signed range and returns `null` otherwise. The URL parameter is untrusted input, so it is never used in any other way.

### `src/engine/merge.ts`

```ts
export const MERGE_CONTACT_MS = 100;
export const HARVEST_BONUS = 100;
export interface ItemRef { id: number; level: Level; x: number; y: number }
export type MergeResult =
  | { kind: 'merge';  removed: [number, number]; spawn: { level: Level; x: number; y: number }; points: number }
  | { kind: 'vanish'; removed: [number, number]; points: number };

export function mergePoints(createdLevel: Level): number;   // L * (L + 1) / 2, Req 4.2
export function mergePair(a: ItemRef, b: ItemRef): MergeResult; // throws if levels differ

export class ContactTracker {
  begin(a: number, b: number, now: number): void; // ignored if pair already tracked
  end(a: number, b: number): void;                // Req 4.5
  forget(id: number): void;                       // drop all pairs that include id
  ready(now: number): Array<[number, number]>;    // pairs touching >= 100 ms, sorted by (min id, max id)
}

export function planMerges(
  ready: ReadonlyArray<readonly [number, number]>,
  items: ReadonlyMap<number, ItemRef>,
): MergeResult[];
```

- Pair keys are order-independent (`min:max`).
- `planMerges` walks `ready` in order, skips any pair whose ids are missing, have different levels, or were already used in this step (Req 4.4, 4.6), and calls `mergePair` for the rest.
- After applying a result, the game calls `contacts.forget(id)` for both removed ids.

### `src/engine/score.ts`

```ts
export interface ScoreState { score: number; best: number }
export interface KeyValueStore { getItem(key: string): string | null; setItem(key: string, value: string): void }
export const BEST_KEY = 'jack-o-merge:best';

export function startRun(best: number): ScoreState;                      // score 0, Req 5.2
export function addPoints(s: ScoreState, points: number): ScoreState;   // ignores anything but positive safe integers; raises best, Req 5.3, 5.4
export function loadBest(store: KeyValueStore | null): number;          // 0 on any problem, Req 5.6
export function saveBest(store: KeyValueStore | null, best: number): void; // swallows errors
```

The engine takes the store as a parameter. Only `src/game.ts` passes `window.localStorage`, inside a `try` because reading the property can throw.

### `src/engine/gameOver.ts`

```ts
export const DOOM_HOLD_MS = 2000;
export type DoomTimers = ReadonlyMap<number, number>; // item id -> game time first seen above
export interface DoomUpdate { timers: DoomTimers; over: boolean; warning: boolean }

export function isAboveDoom(y: number, radius: number, doomY: number): boolean; // y - radius < doomY
export function updateDoom(timers: DoomTimers, aboveIds: ReadonlySet<number>, now: number): DoomUpdate;
```

Each item has its own timer (Req 6.2, 6.3). A shared "any item above" timer would wrongly end the game while the player drops quickly, because a new item is always falling through the zone. A fall from the dropper to below the line takes about 0.6 s, well under 2 s.

### `src/physics/world.ts`

```ts
export interface ItemSnapshot { id: number; level: Level; x: number; y: number; angle: number; radius: number }
export interface ContactHandler { begin(a: number, b: number): void; end(a: number, b: number): void }

export interface PhysicsWorld {
  addItem(level: Level, x: number, y: number): number; // returns item id
  removeItem(id: number): void;                        // no-op if already removed
  clear(): void;
  step(ms: number): void;
  snapshot(): ItemSnapshot[];
  setContactHandler(h: ContactHandler): void;          // called only for same-level item pairs
}
export function createPhysicsWorld(): PhysicsWorld;
```

- Matter.js `Engine`, static wall and floor rectangles, `Bodies.circle` per item (restitution 0.1, friction 0.3).
- `collisionStart` and `collisionEnd` events are filtered to item–item pairs of the same level, then forwarded as item ids.
- A `Map<bodyId, itemId>` maps Matter bodies to item ids. Item ids increase from 1 and are never reused within a page session.

### `src/game.ts`

Owns `state`, `gameTime`, `rng`, `current` and `next` levels, `dropperX`, `lastDropAt`, `ScoreState`, `ContactTracker`, and `DoomTimers`. Exposes `startRun()`, `requestDrop()`, `setDropperTarget(x)`, and `endRun()`. Release rules: Req 2.4 to 2.6 (500 ms cooldown measured in Game_Time).

### `src/render/`

- `palette.ts`: reads every token from `getComputedStyle(document.documentElement)` once at startup. Colors not in the token list (such as "pale orange" for the Gourd) are computed with `mix(tokenA, tokenB, t)`. No hex literals outside `tokens.css`.
- `itemArt.ts`: one drawing function per level using Canvas 2D and `Path2D` (SVG path data). Each level differs in **shape** as well as size (Req 8.7): Seed is a teardrop, Sprout has two leaves, Gourd is a ribbed oval, Pumpkin has ridges and a stem, Jack-o'-Lantern adds a carved face, Wisp is a flame, Ghost has a wavy hem and eyes, Harvest Moon has craters. `createSpriteCache(palette, dpr, glow)` pre-renders every level to an offscreen canvas (Req 9.2).
- `renderer.ts`: sizes the canvas to fit the viewport at a 2 : 3 ratio, backing store × min(devicePixelRatio, 2) (Req 9.4). Draws the background, jar, doom line (warning pulse at 1 Hz, Req 6.4), dropper guide, held item, items (sprites rotated by body angle), and effects.
- `particles.ts`: merge burst particles (pool capped at 200, Req 9.3), merge pop (scale 1.15 → 1 over 200 ms, or a 150 ms fade under Reduced_Motion), screen shake on level 7 and 8 merges (4 units, 200 ms), and fog drift.

### `src/audio/synth.ts`

```ts
export interface Synth {
  unlock(): void;              // creates or resumes AudioContext; called from a user gesture (Req 7.7)
  setEnabled(on: boolean): void;
  drop(): void;
  merge(level: Level): void;   // short chime, pitch rises with level
  vanish(): void;
  gameOver(): void;
}
```

Sounds use oscillators and gain envelopes only. If `AudioContext` is missing or fails, every method becomes a no-op.

### `src/audio/music.ts`

Plays the two audio files (Req 10.3). The background music streams from an `<audio>` element with `preload="none"` (Req 10.4); the Welcome_Voice is preloaded (65 KB). Both route through Web Audio gains, created in the first gesture (Req 7.7). `unlock()` starts the music and, once per visit, the voice; `setEnabled`, `setAsleep`, and `setHidden` fade the music out or in (Req 7.2, 7.3, 7.9); `duck(ms)` dips it under the game-over bells. A failed `play()` leaves the game running silently.

### `src/ui/`

- `input.ts`: pointer events on the canvas (`pointermove` sets the target x, `pointerup` requests a drop) and keyboard on `window` (ArrowLeft, ArrowRight held state, Space to drop, Enter or Space to start). Key handling is skipped when the event target is a button or the dialog, so Space on a focused button still activates the button. Screen coordinates are converted to logical units.
- `hud.ts`: score and best (`font-variant-numeric: tabular-nums`), and a Next_Item preview with a small canvas plus the item name as text.
- `settings.ts`: Light mode and Mute toggle buttons (`aria-pressed`). Only Mute is persisted, under `jack-o-merge:settings`; Light mode always starts off. Tracks Reduced_Motion with `matchMedia`, including changes at runtime.
- `sleepScreen.ts`: the Light mode sleep screen, a modal `<dialog>` with a sleeping pumpkin and a "Wake them up" button (Esc also wakes), so nothing behind it takes input while the Run is paused.
- `startScreen.ts`: title, tagline, controls hint, Start button.
- `gameOverDialog.ts`: native `<dialog>` opened with `showModal()`. Shows final and best scores, focuses Restart, and writes "Game over. Score N." to a polite live region (Req 8.5).

### Files beyond `structure.md`

`src/main.ts` (entry), `src/game.ts` (orchestrator), `src/physics/jar.ts`, `src/render/palette.ts`, `src/ui/input.ts`, `src/ui/startScreen.ts`. The scaffold placeholder `index.ts` files in `physics`, `render`, `audio`, and `ui` are deleted once real files exist.

## Data Models

| Data | Shape | Where |
|---|---|---|
| Item (rules view) | `ItemRef { id, level, x, y }` | engine |
| Item (render view) | `ItemSnapshot { id, level, x, y, angle, radius }` | physics → render |
| Score | `ScoreState { score, best }` | engine, owned by game |
| Contacts | `Map<"min:max", beganAt>` inside `ContactTracker` | engine |
| Doom timers | `Map<itemId, firstAboveAt>` | engine |
| Best score (stored) | `"jack-o-merge:best"` → decimal integer string | localStorage |
| Settings (stored) | `"jack-o-merge:settings"` → `{"muted":boolean}` | localStorage |

Stored settings are parsed with `JSON.parse` inside `try`, and each field is accepted only if it is a boolean. Anything else falls back to `false`. A `plain` field left by older versions is ignored.

## Correctness Properties

*A property is a statement that must hold for every valid input. Each one below is checked with fast-check (at least 100 generated cases) against the pure code in `src/engine/`.*

### Property 1: A merge yields exactly one next-level item at the midpoint
*For any* level N in 1..7 and any two items of level N at any positions, `mergePair` SHALL return `kind: 'merge'` with both ids removed, one spawn of level N + 1 at the midpoint of the two centers, and `points = mergePoints(N + 1) > 0`.
**Validates: Requirements 4.1, 4.2**

### Property 2: Level 8 never becomes level 9
*For any* two level 8 items, `mergePair` SHALL return `kind: 'vanish'` with no spawn and `points = HARVEST_BONUS`. *For any* pair of equal levels, no result SHALL contain a level above 8.
**Validates: Requirements 4.3, 4.7**

### Property 3: Planned merges are valid and disjoint
*For any* set of items and any list of ready pairs, every result of `planMerges` SHALL come from a pair in the list whose two items exist and share a level, and no item id SHALL appear in more than one result.
**Validates: Requirements 4.4, 4.6**

### Property 4: Contact timing
*For any* sequence of `begin`, `end`, `forget`, and `ready` calls with non-decreasing times, a pair SHALL be reported by `ready(now)` if and only if it is currently in contact (a `begin` with no later `end` or `forget` of either id) and `now − beganAt ≥ 100`, where `beganAt` is the time of the first `begin` of the current contact. Repeated `begin` calls during one contact do not restart its timer.
**Validates: Requirements 4.1, 4.5**

### Property 5: Score never decreases
*For any* starting best and any sequence of point values (including 0, negatives, NaN, and Infinity), the score after each `addPoints` SHALL be greater than or equal to the score before it, and `best ≥ score` SHALL always hold.
**Validates: Requirements 5.3, 5.4**

### Property 6: Best score loading is safe
*For any* stored string, or a store whose `getItem` throws, `loadBest` SHALL return a finite, non-negative integer and SHALL NOT throw.
**Validates: Requirement 5.6**

### Property 7: Spawn levels stay in range and all appear
*For any* seed, `rollSpawnLevel` SHALL return only levels 1 to 4, and in 1000 consecutive rolls every level from 1 to 4 SHALL appear.
**Validates: Requirement 3.1**

### Property 8: Determinism
*For any* seed, two RNGs created with that seed SHALL produce identical sequences of spawn levels.
**Validates: Requirement 3.3**

### Property 9: Game over timing
*For any* sequence of samples (time step, set of ids above the line), `updateDoom` SHALL report `over` if and only if some single id has been in every sample for a continuous span of at least 2000 ms. An id that leaves the set SHALL restart from zero.
**Validates: Requirements 6.2, 6.3**

### Property 10: Seed parsing
*For any* string, `parseSeed` SHALL return either `null` or a 32-bit integer, and for any 32-bit integer n, `parseSeed(String(n))` SHALL return n.
**Validates: Requirements 3.3, 3.4**

## Error Handling

| Situation | Behavior |
|---|---|
| `localStorage` missing or throws (private mode, blocked storage) | Best score 0, settings default; game runs normally (Req 5.6). |
| Stored value corrupt | Ignored, defaults used, overwritten on next save. |
| Invalid `?seed=` | Random seed (Req 3.4). |
| `AudioContext` missing or blocked | Synth methods become no-ops. |
| `canvas.getContext('2d')` returns null | Show a text message in the page; no crash. |
| Tab hidden mid-run | No game time passes; best score saved on `pagehide` and `visibilitychange` (Req 5.5). |
| Item removed twice (two merges racing) | `removeItem` is a no-op for unknown ids; `planMerges` prevents it in the same step. |
| Window resized or rotated | Canvas re-fits; logical coordinates stay the same, so physics is unaffected. |

## Testing Strategy

- **Property tests (required):** `tests/engine/*.property.test.ts` with Vitest and fast-check, one test per property above, each tagged in a comment with its property number and the invariant. Failing runs print the shrunk counterexample.
- **Unit tests (optional):** small example tests for item names and radii, input coordinate conversion, and settings parsing.
- **Manual and Playwright checks:** keyboard-only and touch-only runs, focus rings, no horizontal scroll at 320, 390, and 1280 px, contrast against tokens, and a 60-item frame-time check using the dev-only `?stress=60` flag (enabled only when `import.meta.env.DEV` is true, so it is never in the production build).
- **Gate:** every task ends with `npm test` and `npm run build` passing.
