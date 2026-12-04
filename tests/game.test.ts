import { describe, expect, it } from 'vitest';
import type { Level } from '../src/engine/items';
import { radiusFor } from '../src/engine/items';
import { DANGER_FROM, DROP_COOLDOWN_MS, STEP_MS, createGame, type Game } from '../src/game';
import { JAR } from '../src/physics/jar';
import { createPhysicsWorld, type ContactHandler, type ItemSnapshot, type PhysicsWorld } from '../src/physics/world';

/** Physics stand-in: items stay exactly where they are put; contacts are fired by the test. */
function fakePhysics() {
  const items = new Map<number, ItemSnapshot>();
  let nextId = 1;
  let handler: ContactHandler | null = null;
  const world: PhysicsWorld = {
    addItem(level: Level, x: number, y: number) {
      const id = nextId++;
      items.set(id, { id, level, x, y, angle: 0, radius: radiusFor(level) });
      return id;
    },
    removeItem: (id) => void items.delete(id),
    clear: () => items.clear(),
    step: () => {},
    snapshot: () => [...items.values()],
    setContactHandler: (h) => void (handler = h),
    get count() {
      return items.size;
    },
  };
  return { world, items, touch: (a: number, b: number) => handler?.begin(a, b) };
}

/** Runs the game for `ms` of simulated time in 60 fps frames. */
function run(game: Game, clock: { t: number }, ms: number): void {
  const end = clock.t + ms;
  while (clock.t < end) {
    clock.t += STEP_MS;
    game.frame(clock.t);
  }
}

describe('game loop wiring (task 6.3)', () => {
  it('ends the Run once an item has stayed above the doom line for 2 s, not before', () => {
    const { world } = fakePhysics();
    const states: string[] = [];
    const game = createGame({
      physics: world,
      seedForRun: () => 1,
      initialBest: 0,
      events: { onStateChange: (s) => states.push(s) },
    });
    const clock = { t: 0 };
    game.frame(clock.t);
    game.start();
    expect(game.requestDrop()).toBe(true); // stays at dropY, above the doom line
    run(game, clock, 1900);
    expect(game.view().state).toBe('playing');
    expect(game.view().warning).toBe(true);
    run(game, clock, 200);
    expect(game.view().state).toBe('over');
    expect(states).toEqual(['playing', 'over']);
    expect(game.requestDrop()).toBe(false); // no releases after game over (Req 6.5)
  });

  it('enforces the 500 ms release cooldown in game time', () => {
    const { world } = fakePhysics();
    const game = createGame({ physics: world, seedForRun: () => 3, initialBest: 0 });
    const clock = { t: 0 };
    game.frame(clock.t);
    game.start();
    expect(game.requestDrop()).toBe(true);
    run(game, clock, DROP_COOLDOWN_MS - 50);
    expect(game.requestDrop()).toBe(false);
    run(game, clock, 60);
    expect(game.requestDrop()).toBe(true);
  });

  it('merges a same-level pair after 100 ms of contact and scores it', () => {
    const fake = fakePhysics();
    const game = createGame({ physics: fake.world, seedForRun: () => 5, initialBest: 40 });
    const clock = { t: 0 };
    game.frame(clock.t);
    game.start();
    const a = fake.world.addItem(3, 200, 600);
    const b = fake.world.addItem(3, 240, 600);
    fake.touch(a, b);
    run(game, clock, 80);
    expect(fake.items.has(a)).toBe(true);
    run(game, clock, 40);
    expect(fake.items.has(a) || fake.items.has(b)).toBe(false);
    const spawned = [...fake.items.values()];
    expect(spawned).toHaveLength(1);
    expect(spawned[0]).toMatchObject({ level: 4, x: 220, y: 600 });
    expect(game.view().score).toBe(10); // creating a level 4 item: 4 * 5 / 2
    expect(game.view().best).toBe(40);
  });

  it('restart clears the jar and resets the score', () => {
    const fake = fakePhysics();
    const game = createGame({ physics: fake.world, seedForRun: () => 9, initialBest: 0 });
    const clock = { t: 0 };
    game.frame(clock.t);
    game.start();
    const a = fake.world.addItem(1, 200, 600);
    const b = fake.world.addItem(1, 220, 600);
    fake.touch(a, b);
    run(game, clock, 200);
    expect(game.view().score).toBe(3);
    game.start();
    expect(fake.items.size).toBe(0);
    expect(game.view().score).toBe(0);
    expect(game.view().best).toBe(3);
  });
});

describe('real Matter.js physics', () => {
  it('an item falling past the doom line never starts the danger cues', () => {
    for (const level of [1, 2, 3, 4] as Level[]) {
      const physics = createPhysicsWorld();
      const game = createGame({ physics, seedForRun: () => 1, initialBest: 0 });
      const clock = { t: 0 };
      game.frame(clock.t);
      game.start();
      physics.addItem(level, (JAR.left + JAR.right) / 2, JAR.dropY);
      let peak = 0;
      for (let i = 0; i < 180; i++) {
        run(game, clock, STEP_MS);
        peak = Math.max(peak, game.view().doomProgress);
      }
      expect(peak).toBeLessThan(DANGER_FROM);
    }
  });

  it('keeps every item inside the jar and never above level 8 (Req 1.3, 4.7)', () => {
    const physics = createPhysicsWorld();
    const game = createGame({ physics, seedForRun: () => 2026, initialBest: 0 });
    const clock = { t: 0 };
    game.frame(clock.t);
    game.start();
    const xs = [60, 420, 240, 150, 330];
    let worstOverlap = 0;
    for (let i = 0; i < 150 && game.view().state === 'playing'; i++) {
      game.setDropperTarget(xs[i % xs.length]);
      run(game, clock, STEP_MS * 2); // let the dropper move
      game.requestDrop();
      run(game, clock, 520);
      for (const it of game.view().items) {
        expect(it.level).toBeLessThanOrEqual(8);
        worstOverlap = Math.max(
          worstOverlap,
          JAR.left - (it.x - it.radius),
          it.x + it.radius - JAR.right,
          it.y + it.radius - JAR.floor,
        );
      }
    }
    // Matter.js resolves contacts softly, so a heavy pile can press an item slightly into a
    // wall. The walls are 60 units thick (no escape), and the drawn wall stroke is 6 units,
    // so any overlap below that is invisible.
    expect(worstOverlap).toBeLessThan(6);
    expect(game.view().score).toBeGreaterThan(0);
  });
});
