import { describe, expect, it } from 'vitest';
import {
  activeLyricIndex,
  buildTextDocument,
  lyricLineProgress,
  paginateUnsynchronized,
  parseLyricsText
} from '../src/shared/lyrics';

describe('LRC parsing', () => {
  it('parses synchronised lines and closes each line at the next timestamp', () => {
    const { lines, synced } = parseLyricsText(
      ['[00:01.00]First line', '[00:04.50]Second line', '[00:09.20]Third line'].join('\n')
    );
    expect(synced).toBe(true);
    expect(lines).toEqual([
      { startMs: 1000, endMs: 4500, text: 'First line' },
      { startMs: 4500, endMs: 9200, text: 'Second line' },
      { startMs: 9200, endMs: null, text: 'Third line' }
    ]);
  });

  it('supports metadata, offsets, multiple stamps and short fractions', () => {
    const { lines, synced } = parseLyricsText(
      [
        '[ar:Nova Vale]',
        '[ti:Velvet Hours]',
        '[offset:250]',
        '[00:02.5][00:12.58]A repeated line',
        '[00:20]Another line'
      ].join('\n')
    );
    expect(synced).toBe(true);
    expect(lines.map((line) => line.startMs)).toEqual([2750, 12830, 20250]);
    expect(lines[0].text).toBe('A repeated line');
    expect(lines[0].endMs).toBe(12830);
  });

  it('sorts out-of-order timestamps', () => {
    const { lines } = parseLyricsText('[00:10.00]Later\n[00:01.00]Earlier');
    expect(lines.map((line) => line.text)).toEqual(['Earlier', 'Later']);
  });

  it('falls back to plain, unsynchronised lines', () => {
    const { lines, synced } = parseLyricsText('One breath\n\nAnother breath\nThird');
    expect(synced).toBe(false);
    expect(lines).toEqual([
      { startMs: null, endMs: null, text: 'One breath' },
      { startMs: null, endMs: null, text: 'Another breath' },
      { startMs: null, endMs: null, text: 'Third' }
    ]);
  });

  it('ignores empty content and strips a byte order mark', () => {
    expect(parseLyricsText('   ').lines).toEqual([]);
    expect(parseLyricsText('\uFEFFHold the light').lines[0].text).toBe('Hold the light');
  });
});

describe('lyrics documents', () => {
  const document = buildTextDocument('My text', '[00:01.00]Hold\n[00:03.00]Listen', 'custom');

  it('builds a named document and rejects empty input', () => {
    expect(document?.name).toBe('My text');
    expect(document?.source).toBe('custom');
    expect(document?.synced).toBe(true);
    expect(buildTextDocument('Empty', '   ', 'custom')).toBeNull();
  });

  it('finds the active line with a binary search', () => {
    if (!document) throw new Error('document missing');
    expect(activeLyricIndex(document, 0)).toBe(-1);
    expect(activeLyricIndex(document, 1000)).toBe(0);
    expect(activeLyricIndex(document, 2000)).toBe(0);
    expect(activeLyricIndex(document, 3000)).toBe(1);
    expect(activeLyricIndex(document, 99_000)).toBe(1);
  });

  it('clamps line progress between zero and one', () => {
    if (!document) throw new Error('document missing');
    expect(lyricLineProgress(document, 0, 900)).toBe(0);
    expect(lyricLineProgress(document, 0, 2000)).toBeCloseTo(0.5, 6);
    expect(lyricLineProgress(document, 0, 4000)).toBe(1);
    expect(lyricLineProgress(document, 99, 1000)).toBe(0);
  });

  it('paginates unsynchronised text into readable pages', () => {
    const pages = paginateUnsynchronized(
      [1, 2, 3, 4, 5].map((value) => ({ startMs: null, endMs: null, text: `Line ${value}` })),
      2
    );
    expect(pages).toHaveLength(3);
    expect(pages[0].map((line) => line.text)).toEqual(['Line 1', 'Line 2']);
    expect(pages[2].map((line) => line.text)).toEqual(['Line 5']);
    expect(paginateUnsynchronized([], 3)).toHaveLength(1);
  });
});
