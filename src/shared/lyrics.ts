import type { LyricsDocument, LyricsLine } from '../shared/schema';

const META_RE = /^\[(ar|ti|al|by|offset|re|ve|length):(.*)\]$/i;
const TIME_RE = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

function fractionToMs(raw: string | undefined): number {
  if (!raw) return 0;
  if (raw.length === 1) return Number(raw) * 100;
  if (raw.length === 2) return Number(raw) * 10;
  return Number(raw.padEnd(3, '0').slice(0, 3));
}

/**
 * Parses LRC (synced) and plain text (unsynced). The caller must only supply
 * content the user owns or is licensed to display.
 */
export function parseLyricsText(input: string): { lines: LyricsLine[]; synced: boolean } {
  const text = input.replace(/\r\n/g, '\n').replace(/^\uFEFF/, '');
  const rawLines = text.split('\n');
  const timed: { startMs: number; text: string }[] = [];
  let offsetMs = 0;
  let sawTimestamps = false;

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const meta = trimmed.match(META_RE);
    if (meta) {
      if (meta[1].toLowerCase() === 'offset') {
        const value = Number(meta[2].trim());
        if (Number.isFinite(value)) offsetMs = value;
      }
      continue;
    }

    TIME_RE.lastIndex = 0;
    const stamps: number[] = [];
    let match: RegExpExecArray | null;
    while ((match = TIME_RE.exec(trimmed)) !== null) {
      const minutes = Number(match[1]);
      const seconds = Number(match[2]);
      if (seconds > 59) continue;
      stamps.push(minutes * 60_000 + seconds * 1000 + fractionToMs(match[3]));
    }

    if (stamps.length > 0) {
      sawTimestamps = true;
      const lyric = trimmed.replace(TIME_RE, '').trim();
      if (!lyric) continue;
      for (const stamp of stamps) timed.push({ startMs: Math.max(0, stamp + offsetMs), text: lyric });
    }
  }

  if (sawTimestamps && timed.length > 0) {
    timed.sort((a, b) => a.startMs - b.startMs);
    const lines: LyricsLine[] = timed.map((entry, index) => ({
      startMs: entry.startMs,
      endMs: timed[index + 1]?.startMs ?? null,
      text: entry.text
    }));
    return { lines, synced: true };
  }

  const lines: LyricsLine[] = rawLines
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && line.length < 400)
    .slice(0, 2000)
    .map((line) => ({ startMs: null, endMs: null, text: line }));

  return { lines, synced: false };
}

export function buildTextDocument(
  name: string,
  content: string,
  source: 'custom' | 'imported'
): LyricsDocument | null {
  const trimmed = content.trim();
  if (!trimmed) return null;
  const parsed = parseLyricsText(trimmed);
  if (parsed.lines.length === 0) return null;
  return {
    source,
    name: name.trim() || (source === 'custom' ? 'Your words' : 'Imported text'),
    synced: parsed.synced,
    lines: parsed.lines
  };
}

/** Marks the currently active line for a synced document. */
export function activeLyricIndex(doc: LyricsDocument, positionMs: number): number {
  if (!doc.synced) return -1;
  let low = 0;
  let high = doc.lines.length - 1;
  let result = -1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const line = doc.lines[mid];
    if (line.startMs !== null && line.startMs <= positionMs) {
      result = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return result;
}

export function lyricLineProgress(doc: LyricsDocument, index: number, positionMs: number): number {
  const line = doc.lines[index];
  if (!line || line.startMs === null) return 0;
  const end = line.endMs ?? line.startMs + 4000;
  if (positionMs <= line.startMs) return 0;
  if (positionMs >= end) return 1;
  return (positionMs - line.startMs) / Math.max(1, end - line.startMs);
}

/** Paginates unsynchronized text into readable screenfuls. */
export function paginateUnsynchronized(lines: LyricsLine[], pageSize = 3): LyricsLine[][] {
  const pages: LyricsLine[][] = [];
  const meaningful = lines.filter((line) => line.text.trim().length > 0);
  for (let index = 0; index < meaningful.length; index += pageSize) {
    pages.push(meaningful.slice(index, index + pageSize));
  }
  return pages.length > 0 ? pages : [[{ startMs: null, endMs: null, text: '' }]];
}
