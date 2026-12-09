import type { MediaCacheStore } from './cacheStore';

export type DeezerTrackItem = {
  title: string;
  artist?: { name?: string };
  album?: { cover_medium?: string; cover_big?: string; cover_xl?: string };
};

export type DeezerSearchResponse = {
  data?: DeezerTrackItem[];
};

export type ItunesTrackItem = {
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  artworkUrl100?: string;
};

export type ItunesSearchResponse = {
  results?: ItunesTrackItem[];
};

export type CoverLookupResult = {
  artworkUrl: string;
  source: 'deezer' | 'itunes';
};

async function fetchJsonWithRetry<T>(url: string, retries = 2): Promise<T | null> {
  let delayMs = 350;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) {
        return (await res.json()) as T;
      }
      if (res.status === 429 || res.status >= 500) {
        await new Promise((r) => setTimeout(r, delayMs));
        delayMs *= 2;
        continue;
      }
      return null;
    } catch {
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, delayMs));
        delayMs *= 2;
      }
    }
  }
  return null;
}

export async function fetchDeezerCover(artist: string, title: string): Promise<CoverLookupResult | null> {
  const q = encodeURIComponent(`${artist} ${title}`.trim());
  const data = await fetchJsonWithRetry<DeezerSearchResponse>(`https://api.deezer.com/search?limit=15&q=${q}`);
  const hit = data?.data?.find((item) => item.album?.cover_xl || item.album?.cover_big || item.album?.cover_medium);
  const url = hit?.album?.cover_xl || hit?.album?.cover_big || hit?.album?.cover_medium;
  return url ? { artworkUrl: url, source: 'deezer' } : null;
}

export async function fetchItunesCover(artist: string, title: string): Promise<CoverLookupResult | null> {
  const term = encodeURIComponent(`${artist} ${title}`.trim());
  const data = await fetchJsonWithRetry<ItunesSearchResponse>(
    `https://itunes.apple.com/search?media=music&entity=song&limit=15&term=${term}`
  );
  const hit = data?.results?.find((item) => item.artworkUrl100);
  if (!hit?.artworkUrl100) return null;
  const highRes = hit.artworkUrl100.replace('100x100bb', '600x600bb');
  return { artworkUrl: highRes, source: 'itunes' };
}

export async function lookupCoverArt(
  artist: string,
  title: string,
  cache?: MediaCacheStore
): Promise<CoverLookupResult | null> {
  if (!title.trim()) return null;
  const cached = cache?.getCover(artist, title);
  if (cached) {
    return { artworkUrl: cached.artworkUrl, source: cached.source };
  }

  const deezer = await fetchDeezerCover(artist, title);
  if (deezer) {
    cache?.setCover(artist, title, deezer);
    return deezer;
  }

  const itunes = await fetchItunesCover(artist, title);
  if (itunes) {
    cache?.setCover(artist, title, itunes);
    return itunes;
  }

  return null;
}
