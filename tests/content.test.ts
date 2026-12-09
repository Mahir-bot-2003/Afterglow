import { describe, expect, it } from 'vitest';
import { clamp, clampText, formatMinutes, pad2, seeded } from '../src/utils/format';
import { emphasize, hashString, verseForKey, verseLines } from '../src/content/verses';
import { splitTitleLines, wordsFromLine } from '../src/engine/typography/KineticText';

describe('format helpers', () => {
  it('formats playback durations', () => {
    expect(formatMinutes(0)).toBe('0:00');
    expect(formatMinutes(-12)).toBe('0:00');
    expect(formatMinutes(65_000)).toBe('1:05');
    expect(formatMinutes(3_600_000)).toBe('60:00');
    expect(formatMinutes(Number.NaN)).toBe('0:00');
  });

  it('pads, clamps and truncates', () => {
    expect(pad2(4)).toBe('04');
    expect(pad2(12)).toBe('12');
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
    expect(clampText('  a   b   c  ', 10)).toBe('a b c');
    expect(clampText('abcdefghij', 5)).toBe('abcd…');
  });
});

describe('original writing', () => {
  it('splits verse lines and marks emphasis without leaking asterisks', () => {
    expect(verseLines('Hold the *light*|a little longer')).toEqual(['Hold the *light*', 'a little longer']);
    const parts = emphasize('Hold the *light* a little *longer*');
    expect(parts.map((part) => part.text)).toEqual(['Hold the ', 'light', ' a little ', 'longer']);
    expect(parts[1].emphasis).toBe(true);
    expect(parts[3].emphasis).toBe(true);
  });

  it('wraps verse keys safely', () => {
    expect(verseForKey(0).attribution).toBe('original');
    expect(verseForKey(-1).attribution).toBe('original');
    expect(verseForKey(1_000).attribution).toBe('original');
  });

  it('hashes text deterministically', () => {
    expect(hashString('afterglow')).toBe(hashString('afterglow'));
    expect(hashString('afterglow')).not.toBe(hashString('Afterglow'));
  });

  it('generates deterministic procedural seeds', () => {
    const first = seeded(42);
    const second = seeded(42);
    expect(first()).toBe(second());
    expect(first()).toBe(second());
    const value = first();
    expect(value).toBeGreaterThanOrEqual(0);
    expect(value).toBeLessThan(1);
  });
});

describe('kinetic typography tokens', () => {
  it('splits a line into plain and emphasised words', () => {
    expect(wordsFromLine('Hold the *light*')).toEqual([
      { text: 'Hold', emphasis: false },
      { text: 'the', emphasis: false },
      { text: 'light', emphasis: true }
    ]);
  });

  it('emphasises the last word of a title', () => {
    const lines = splitTitleLines('Velvet Hours', 3);
    expect(lines).toHaveLength(1);
    expect(lines[0][1].emphasis).toBe(true);
  });

  it('wraps long titles across balanced lines', () => {
    const lines = splitTitleLines('A Very Long Song Title Without Any Pause', 3);
    expect(lines).toHaveLength(3);
    expect(lines.at(-1)?.at(-1)?.emphasis).toBe(true);
  });

  it('falls back for empty titles', () => {
    expect(splitTitleLines('   ')).toEqual([[{ text: 'UNTITLED' }]]);
  });
});
