import { describe, expect, it } from 'vitest';
import { shownTrack } from '../src/client/race/shown-track';

describe('shownTrack', () => {
  it('follows the race being shown, not a different setting chosen since', () => {
    expect(shownTrack({ track: 'ring' }, 'monza')).toBe('ring');
  });

  it('falls back to the setting before any race has arrived', () => {
    expect(shownTrack(null, 'monza')).toBe('monza');
  });

  it('is undefined when there is neither', () => {
    expect(shownTrack(null, undefined)).toBeUndefined();
  });
});
