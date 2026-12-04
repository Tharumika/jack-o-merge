import { describe, expect, it } from 'vitest';
import { BASE_RADIUS, RADIUS_GROWTH, radiusFor, type Level } from '../../src/engine/items';
import { JAR } from '../../src/physics/jar';

describe('game object sizes and doom line', () => {
  it('uses the original radius progression for every merge object', () => {
    for (let level = 1; level <= 8; level++) {
      expect(radiusFor(level as Level)).toBeCloseTo(BASE_RADIUS * RADIUS_GROWTH ** (level - 1));
    }
  });

  it('keeps the doom line at its lower position', () => {
    expect(JAR.doomY).toBe(265);
    expect(JAR.doomY - JAR.rimY).toBe(50);
  });
});
