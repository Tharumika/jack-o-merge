import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { parseSettings } from '../src/ui/settings';

describe('settings parsing (task 11.1)', () => {
  it('accepts only real booleans and never throws', () => {
    fc.assert(
      fc.property(fc.oneof(fc.string(), fc.json()), (raw) => {
        const s = parseSettings(raw);
        expect(typeof s.plain).toBe('boolean');
        expect(typeof s.muted).toBe('boolean');
      }),
    );
  });

  it('round-trips stored values and ignores truthy non-booleans', () => {
    expect(parseSettings(JSON.stringify({ plain: true, muted: false }))).toEqual({ plain: true, muted: false });
    expect(parseSettings(JSON.stringify({ plain: 'yes', muted: 1 }))).toEqual({ plain: false, muted: false });
    expect(parseSettings(null)).toEqual({ plain: false, muted: false });
    expect(parseSettings('{not json')).toEqual({ plain: false, muted: false });
  });
});
