import type { MediaCacheStore } from '../media/cacheStore';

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

type LrclibApiRecord = {
  id?: number;
  trackName?: string;
  artistName?: string;
  instrumental?: boolean;
  plainLyrics?: string | null;
  syncedLyrics?: string | null;
};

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

const PAREN_NOISE_RE = new RegExp(`\\s*[\\(\\[](?:[^\\)\\]]*\\b(?:${STRIP_TOKENS.join('|')})\\b[^\\)\\]]*)[\\)\\]]`, 'gi');
const DASH_NOISE_RE = new RegExp(`\\s+-\\s+.*\\b(?:${STRIP_TOKENS.join('|')})\\b.*$`, 'gi');

/**
 * Normalizes a song title before querying LRCLIB by stripping edition/remaster noise.
 */
export function normalizeTrackTitle(title: string): string {
  return title
    .replace(PAREN_NOISE_RE, '')
    .replace(DASH_NOISE_RE, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Parses standard LRC `[mm:ss.xx]` timestamps into sorted LrcLyricLine entries.
 */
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
    lines.push({
      startSeconds: mins * 60 + secs + frac,
      text
    });
  }

  return lines.sort((a, b) => a.startSeconds - b.startSeconds);
}

function buildLyricDataFromRecord(record: LrclibApiRecord | null): LrcLyricData {
  if (!record) {
    return { lines: [], state: 'Unavailable', rawLrc: null, plainText: null };
  }
  if (record.instrumental) {
    return { lines: [], state: 'Instrumental', rawLrc: null, plainText: null };
  }
  if (record.syncedLyrics) {
    const lines = parseLrcTimestamps(record.syncedLyrics);
    if (lines.length > 0) {
      return {
        lines,
        state: 'Timed',
        rawLrc: record.syncedLyrics,
        plainText: record.plainLyrics ?? null
      };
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

export async function fetchLrclibLyrics(
  artist: string,
  title: string,
  album = '',
  durationSec = 0,
  cache?: MediaCacheStore
): Promise<LrcLyricData> {
  const cleanTitle = normalizeTrackTitle(title);
  if (!cleanTitle) {
    return { lines: [], state: 'None', rawLrc: null, plainText: null };
  }

  const cached = cache?.getLyrics(artist, cleanTitle);
  if (cached) {
    return buildLyricDataFromRecord({
      instrumental: cached.instrumental,
      syncedLyrics: cached.lrc,
      plainLyrics: cached.plain
    });
  }

  try {
    const params = new URLSearchParams({
      artist_name: artist,
      track_name: cleanTitle
    });
    if (album) params.set('album_name', album);
    if (durationSec > 0) params.set('duration', String(Math.round(durationSec)));

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(`https://lrclib.net/api/get?${params.toString()}`, {
      signal: controller.signal,
      headers: { 'User-Agent': 'AFTERGLOW/1.0.0' }
    });
    clearTimeout(timer);

    let record: LrclibApiRecord | null = null;
    if (res.ok) {
      record = (await res.json()) as LrclibApiRecord;
    } else if (res.status === 404) {
      const searchParams = new URLSearchParams({ q: `${artist} ${cleanTitle}`.trim() });
      const searchRes = await fetch(`https://lrclib.net/api/search?${searchParams.toString()}`, {
        headers: { 'User-Agent': 'AFTERGLOW/1.0.0' }
      });
      if (searchRes.ok) {
        const list = (await searchRes.json()) as LrclibApiRecord[];
        record = list.find((item) => item.syncedLyrics || item.plainLyrics || item.instrumental) ?? null;
      }
    }

    if (record) {
      cache?.setLyrics(artist, cleanTitle, {
        lrc: record.syncedLyrics ?? null,
        plain: record.plainLyrics ?? null,
        instrumental: Boolean(record.instrumental)
      });
    }

    return buildLyricDataFromRecord(record);
  } catch {
    return { lines: [], state: 'Unavailable', rawLrc: null, plainText: null };
  }
}
