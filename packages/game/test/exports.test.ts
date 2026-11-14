import { describe, expect, it } from 'vitest';
import * as game from '../src/index';

describe('what the rules hand to a client that draws the track', () => {
  it('exports the units and the pieces of every track, as data', () => {
    expect(game.TILE).toBe(4096);
    expect(game.TURN).toBe(4096);
    const ring: game.TrackData | undefined = game.TRACKS.ring;
    const piece: game.Piece | undefined = ring?.pieces[0];
    expect(piece).toEqual({ kind: 'arc', radius: 2.5, angle: 90, turn: 'right' });
    expect(ring?.pieces.length).toBeGreaterThan(8);
  });
});

describe('what a client needs to draw a built track', () => {
  it('exports buildTrack, point and the track ids, the ids in order and matching TRACKS', () => {
    const track: game.Track = game.buildTrack(game.TRACKS.ring as game.TrackData);
    const ids: game.TrackId[] = [...game.TRACK_IDS];
    expect(game.TRACK_IDS).toEqual(['monza15', 'monza20', 'ring']);
    expect(ids).toHaveLength(3);
    expect(new Set(game.TRACK_IDS)).toEqual(new Set(Object.keys(game.TRACKS)));
    const p = game.point(track, 0, 0, 0);
    expect(Number.isInteger(p.x) && Number.isInteger(p.y)).toBe(true);
  });
});
