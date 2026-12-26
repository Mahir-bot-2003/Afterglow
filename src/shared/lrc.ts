/**
 * Pure LRCLIB / LRC helpers shared by the Electron main process and the web
 * build. No DOM or Node APIs are used here so both targets can import it.
 */

export type LyricState = 'Timed' | 'NotTimed' | 'Instrumental' | 'Unavailable' | 'None';

export type LrcLyricLine = {
  startSeconds: number;
  text: string;
};

export type LrcLyricData = {
  lines: LrcLyricLine[];
  state: LyricState;
  rawLrc: string | null;
  plainText: string | null;
};

export type LrclibApiRecord = {
  id?: number;
  trackName?: string;
  artistName?: string;
  albumName?: string;
  duration?: number;
  instrumental?: boolean;
  plainLyrics?: string | null;
  syncedLyrics?: string | null;
};

export const LRCLIB_BASE = 'https://lrclib.net/api';

const STRIP_TOKENS = [
  'remaster(?:ed)?',
  'version',
  'edit',
  'live',
  'mono',
  'stereo',
  'mix',
  'edition',
  'acoustic',
  'single',
  'bonus',
  'demo',
  'deluxe',
  'anniversary',
  'from'
];

const PAREN_NOISE_RE = new RegExp(
  `\\s*[\\(\\[](?:[^\\)\\]]*\\b(?:${STRIP_TOKENS.join('|')})\\b[^\\)\\]]*)[\\)\\]]`,
  'gi'
);
const DASH_NOISE_RE = new RegExp(`\\s+-\\s+.*\\b(?:${STRIP_TOKENS.join('|')})\\b.*$`, 'gi');

/** Normalizes a song title before querying LRCLIB by stripping edition/remaster noise. */
export function normalizeTrackTitle(title: string): string {
  return title
    .replace(PAREN_NOISE_RE, '')
    .replace(DASH_NOISE_RE, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** Parses standard LRC `[mm:ss.xx]` timestamps into sorted lines. */
export function parseLrcTimestamps(lrc: string): LrcLyricLine[] {
  const lines: LrcLyricLine[] = [];
  const lineRe = /^\[(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)$/;

  for (const rawLine of lrc.split(/\r?\n/)) {
    const match = rawLine.trim().match(lineRe);
    if (!match) continue;
    const mins = Number(match[1]);
    const secs = Number(match[2]);
    const fracRaw = match[3] ?? '0';
    const frac = Number(fracRaw.padEnd(3, '0').slice(0, 3)) / 1000;
    const text = match[4].trim();
    if (!text) continue;
    lines.push({ startSeconds: mins * 60 + secs + frac, text });
  }

  return lines.sort((a, b) => a.startSeconds - b.startSeconds);
}

/** Converts an LRCLIB record into a typed lyric payload with a LyricState. */
export function lyricDataFromRecord(record: LrclibApiRecord | null): LrcLyricData {
  if (!record) return { lines: [], state: 'Unavailable', rawLrc: null, plainText: null };
  if (record.instrumental) return { lines: [], state: 'Instrumental', rawLrc: null, plainText: null };

  if (record.syncedLyrics) {
    const lines = parseLrcTimestamps(record.syncedLyrics);
    if (lines.length > 0) {
      return { lines, state: 'Timed', rawLrc: record.syncedLyrics, plainText: record.plainLyrics ?? null };
    }
  }

  if (record.plainLyrics) {
    const lines = record.plainLyrics
      .split(/\r?\n/)
      .map((text) => text.trim())
      .filter(Boolean)
      .map((text, idx) => ({ startSeconds: idx * 3, text }));
    return {
      lines,
      state: lines.length > 0 ? 'NotTimed' : 'None',
      rawLrc: null,
      plainText: record.plainLyrics
    };
  }

  return { lines: [], state: 'None', rawLrc: null, plainText: null };
}

/** Picks the most useful record from an LRCLIB search result list. */
export function pickBestRecord(records: LrclibApiRecord[], durationSec = 0): LrclibApiRecord | null {
  if (records.length === 0) return null;
  const scored = records.map((record) => {
    let score = 0;
    if (record.syncedLyrics) score += 4;
    else if (record.plainLyrics) score += 2;
    else if (record.instrumental) score += 1;
    if (durationSec > 0 && typeof record.duration === 'number') {
      const delta = Math.abs(record.duration - durationSec);
      if (delta <= 2) score += 3;
      else if (delta <= 6) score += 1;
    }
    return { record, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored[0].score > 0 ? scored[0].record : null;
}
