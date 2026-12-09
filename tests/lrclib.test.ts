import { describe, expect, it } from 'vitest';
import { normalizeTrackTitle, parseLrcTimestamps } from '../electron/lyrics/lrclib';
import { computeLyricSyncFrame } from '../src/engine/lyrics/LyricSyncEngine';

describe('LRCLIB & Synced Lyrics Engine', () => {
  it('normalizes song titles by stripping edition and remaster noise', () => {
    expect(normalizeTrackTitle('Blinding Lights (Remastered 2021)')).toBe('Blinding Lights');
    expect(normalizeTrackTitle('Midnight City [Live Version]')).toBe('Midnight City');
    expect(normalizeTrackTitle('Dreams - Acoustic Mix')).toBe('Dreams');
  });

  it('parses LRC timestamps into sorted LyricLine entries', () => {
    const lrc = '[00:15.50] Second line\n[00:05.25] First line\n[01:02.00] Third line';
    const parsed = parseLrcTimestamps(lrc);
    expect(parsed).toHaveLength(3);
    expect(parsed[0]).toEqual({ startSeconds: 5.25, text: 'First line' });
    expect(parsed[1]).toEqual({ startSeconds: 15.5, text: 'Second line' });
    expect(parsed[2]).toEqual({ startSeconds: 62, text: 'Third line' });
  });

  it('computes activeIndex, positionInLine, and beatProgress', () => {
    const lines = [
      { startMs: 1000, endMs: null, text: 'One' },
      { startMs: 3000, endMs: null, text: 'Two' },
      { startMs: 7000, endMs: null, text: 'Three' }
    ];
    const frame = computeLyricSyncFrame(lines, 2000);
    expect(frame.activeIndex).toBe(0);
    expect(frame.positionInLine).toBeCloseTo(0.5, 2);
    expect(frame.beatProgress).toBeGreaterThanOrEqual(0);
    expect(frame.beatProgress).toBeLessThan(1);
  });
});
