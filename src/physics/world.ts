// Matter.js world: jar walls, items, and same-level contact events.
import Matter from 'matter-js';
import { radiusFor, type Level } from '../engine/items';
import { JAR } from './jar';

const { Engine, Bodies, Composite, Events } = Matter;

export interface ItemSnapshot {
  readonly id: number;
  readonly level: Level;
  readonly x: number;
  readonly y: number;
  readonly angle: number;
  readonly radius: number;
}

export interface ContactHandler {
  begin(a: number, b: number): void;
  end(a: number, b: number): void;
}

export interface PhysicsWorld {
  /** Adds an item and returns its id. Ids start at 1 and are never reused. */
  addItem(level: Level, x: number, y: number): number;
  /** Removes an item. Unknown ids are ignored. */
  removeItem(id: number): void;
  /** Removes every item; the jar stays. */
  clear(): void;
  step(ms: number): void;
  snapshot(): ItemSnapshot[];
  /** Receives begin/end only for pairs of items with the same level. */
  setContactHandler(handler: ContactHandler): void;
  readonly count: number;
}

interface Entry {
  readonly id: number;
  readonly level: Level;
  readonly body: Matter.Body;
}

const ITEM_OPTIONS: Matter.IBodyDefinition = {
  restitution: 0.1,
  friction: 0.3,
  frictionAir: 0.01,
};

function createWalls(): Matter.Body[] {
  const t = JAR.wallThickness;
  const wallHeight = JAR.floor - JAR.wallTop + t;
  const wallCenterY = (JAR.wallTop + JAR.floor + t) / 2;
  const opts: Matter.IChamferableBodyDefinition = { isStatic: true, friction: 0.3, label: 'jar' };
  return [
    Bodies.rectangle(JAR.left - t / 2, wallCenterY, t, wallHeight, opts),
    Bodies.rectangle(JAR.right + t / 2, wallCenterY, t, wallHeight, opts),
    Bodies.rectangle(
      (JAR.left + JAR.right) / 2,
      JAR.floor + t / 2,
      JAR.right - JAR.left + 2 * t,
      t,
      opts,
    ),
  ];
}

export function createPhysicsWorld(): PhysicsWorld {
  const engine = Engine.create({ enableSleeping: false });
  engine.positionIterations = 8;
  engine.velocityIterations = 6;
  Composite.add(engine.world, createWalls());

  const byId = new Map<number, Entry>();
  const byBody = new Map<number, Entry>();
  let nextId = 1;
  let handler: ContactHandler | null = null;

  const entryOf = (body: Matter.Body): Entry | undefined => byBody.get(body.parent.id);

  const forward = (pairs: Matter.Pair[], kind: 'begin' | 'end'): void => {
    if (handler === null) return;
    for (const pair of pairs) {
      const a = entryOf(pair.bodyA);
      const b = entryOf(pair.bodyB);
      if (a === undefined || b === undefined || a.level !== b.level) continue;
      handler[kind](a.id, b.id);
    }
  };

  Events.on(engine, 'collisionStart', (e) => forward(e.pairs, 'begin'));
  Events.on(engine, 'collisionEnd', (e) => forward(e.pairs, 'end'));

  return {
    addItem(level, x, y) {
      const id = nextId++;
      const body = Bodies.circle(x, y, radiusFor(level), { ...ITEM_OPTIONS, label: `item:${id}` });
      const entry: Entry = { id, level, body };
      byId.set(id, entry);
      byBody.set(body.id, entry);
      Composite.add(engine.world, body);
      return id;
    },

    removeItem(id) {
      const entry = byId.get(id);
      if (entry === undefined) return;
      byId.delete(id);
      byBody.delete(entry.body.id);
      Composite.remove(engine.world, entry.body);
    },

    clear() {
      for (const entry of byId.values()) Composite.remove(engine.world, entry.body);
      byId.clear();
      byBody.clear();
    },

    step(ms) {
      Engine.update(engine, ms);
    },

    snapshot() {
      const out: ItemSnapshot[] = [];
      for (const { id, level, body } of byId.values()) {
        out.push({
          id,
          level,
          x: body.position.x,
          y: body.position.y,
          angle: body.angle,
          radius: radiusFor(level),
        });
      }
      return out;
    },

    setContactHandler(h) {
      handler = h;
    },

    get count() {
      return byId.size;
    },
  };
}
