import type { MediaCacheStore } from '../media/cacheStore';
import {
  LRCLIB_BASE,
  lyricDataFromRecord,
  normalizeTrackTitle,
  parseLrcTimestamps,
  pickBestRecord,
  type LrcLyricData,
  type LrcLyricLine,
  type LrclibApiRecord,
  type LyricState
} from '../../src/shared/lrc';

export { normalizeTrackTitle, parseLrcTimestamps };
export type { LrcLyricData, LrcLyricLine, LyricState };

const USER_AGENT = 'AFTERGLOW/1.0.0 (https://github.com/Mahir-bot-2003/Afterglow)';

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
    return lyricDataFromRecord({
      instrumental: cached.instrumental,
      syncedLyrics: cached.lrc,
      plainLyrics: cached.plain
    });
  }

  try {
    const params = new URLSearchParams({ artist_name: artist, track_name: cleanTitle });
    if (album) params.set('album_name', album);
    if (durationSec > 0) params.set('duration', String(Math.round(durationSec)));

    const res = await fetch(`${LRCLIB_BASE}/get?${params.toString()}`, {
      signal: AbortSignal.timeout(6000),
      headers: { 'User-Agent': USER_AGENT }
    });

    let record: LrclibApiRecord | null = null;
    if (res.ok) {
      record = (await res.json()) as LrclibApiRecord;
    } else if (res.status === 404) {
      const searchParams = new URLSearchParams({ q: `${artist} ${cleanTitle}`.trim() });
      const searchRes = await fetch(`${LRCLIB_BASE}/search?${searchParams.toString()}`, {
        signal: AbortSignal.timeout(6000),
        headers: { 'User-Agent': USER_AGENT }
      });
      if (searchRes.ok) {
        record = pickBestRecord((await searchRes.json()) as LrclibApiRecord[], durationSec);
      }
    }

    if (record) {
      cache?.setLyrics(artist, cleanTitle, {
        lrc: record.syncedLyrics ?? null,
        plain: record.plainLyrics ?? null,
        instrumental: Boolean(record.instrumental)
      });
    }

    return lyricDataFromRecord(record);
  } catch {
    return { lines: [], state: 'Unavailable', rawLrc: null, plainText: null };
  }
}
