import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { parseSettings } from '../src/ui/settings';

describe('settings parsing (task 11.1)', () => {
  it('accepts only real booleans and never throws', () => {
    fc.assert(
      fc.property(fc.oneof(fc.string(), fc.json()), (raw) => {
        const s = parseSettings(raw);
        expect(typeof s.muted).toBe('boolean');
      }),
    );
  });

  it('round-trips stored values and ignores truthy non-booleans', () => {
    expect(parseSettings(JSON.stringify({ muted: true }))).toEqual({ muted: true });
    expect(parseSettings(JSON.stringify({ muted: 1 }))).toEqual({ muted: false });
    expect(parseSettings(null)).toEqual({ muted: false });
    expect(parseSettings('{not json')).toEqual({ muted: false });
  });

  it('ignores the retired Plain mode flag in older saves', () => {
    expect(parseSettings(JSON.stringify({ plain: true, muted: true }))).toEqual({ muted: true });
  });
});
