import {
  LRCLIB_BASE,
  lyricDataFromRecord,
  normalizeTrackTitle,
  pickBestRecord,
  type LrclibApiRecord
} from '../../shared/lrc';
import type { LyricsDocument, Track } from '../../shared/schema';

export type WebSongSearchResult = {
  id: string;
  title: string;
  artist: string;
  album: string;
  durationMs: number;
  artworkUrl: string | null;
};

type ItunesItem = {
  trackId?: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  trackTimeMillis?: number;
  artworkUrl100?: string;
};

/**
 * Searches Apple iTunes (CORS-enabled) for songs matching a user query.
 */
export async function searchItunesSongs(query: string): Promise<WebSongSearchResult[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const url = `https://itunes.apple.com/search?media=music&entity=song&limit=10&term=${encodeURIComponent(trimmed)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
  if (!res.ok) return [];

  const data = (await res.json()) as { results?: ItunesItem[] };
  return (data.results ?? [])
    .filter((item) => item.trackName && item.artistName)
    .map((item) => ({
      id: `itunes:${item.trackId ?? `${item.artistName}-${item.trackName}`}`,
      title: item.trackName!,
      artist: item.artistName!,
      album: item.collectionName ?? '',
      durationMs: item.trackTimeMillis ?? 210_000,
      artworkUrl: item.artworkUrl100 ? item.artworkUrl100.replace('100x100bb', '600x600bb') : null
    }));
}

/**
 * Fetches synced or plain lyrics from LRCLIB (CORS-enabled) for a given track.
 */
export async function fetchWebLyrics(
  artist: string,
  title: string,
  album = '',
  durationSec = 0
): Promise<LyricsDocument | null> {
  const cleanTitle = normalizeTrackTitle(title);
  if (!cleanTitle) return null;

  try {
    const params = new URLSearchParams({
      artist_name: artist,
      track_name: cleanTitle
    });
    if (album) params.set('album_name', album);
    if (durationSec > 0) params.set('duration', String(Math.round(durationSec)));

    let record: LrclibApiRecord | null = null;
    const res = await fetch(`${LRCLIB_BASE}/get?${params.toString()}`, {
      signal: AbortSignal.timeout(6000)
    });

    if (res.ok) {
      record = (await res.json()) as LrclibApiRecord;
    } else if (res.status === 404) {
      const searchParams = new URLSearchParams({ q: `${artist} ${cleanTitle}`.trim() });
      const searchRes = await fetch(`${LRCLIB_BASE}/search?${searchParams.toString()}`, {
        signal: AbortSignal.timeout(6000)
      });
      if (searchRes.ok) {
        record = pickBestRecord((await searchRes.json()) as LrclibApiRecord[], durationSec);
      }
    }

    const parsed = lyricDataFromRecord(record);
    if (parsed.lines.length === 0) return null;

    return {
      name: title,
      source: 'imported',
      synced: parsed.state === 'Timed',
      lines: parsed.lines.map((line) => ({
        startMs: Math.round(line.startSeconds * 1000),
        endMs: null,
        text: line.text
      }))
    };
  } catch {
    return null;
  }
}

export function toWebTrack(song: WebSongSearchResult, isPlaying = true, progressMs = 0): Track {
  return {
    id: song.id,
    title: song.title,
    artists: [song.artist],
    album: song.album,
    durationMs: song.durationMs,
    progressMs,
    isPlaying,
    artworkUrl: song.artworkUrl,
    url: null,
    deviceName: 'Web Clock',
    isAd: false,
    isEpisode: false,
    updatedAt: Date.now()
  };
}
