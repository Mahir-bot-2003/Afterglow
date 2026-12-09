import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';

export type CachedCoverEntry = {
  artworkUrl: string;
  source: 'deezer' | 'itunes';
  updatedAt: number;
};

export type CachedLyricsEntry = {
  lrc: string | null;
  plain: string | null;
  instrumental: boolean;
  updatedAt: number;
};

type CacheFileShape = {
  covers: Record<string, CachedCoverEntry>;
  lyrics: Record<string, CachedLyricsEntry>;
};

const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export function makeMediaCacheKey(artist: string, title: string): string {
  return `${artist.trim().toLowerCase()}::${title.trim().toLowerCase()}`;
}

export class MediaCacheStore {
  private readonly filePath: string;
  private data: CacheFileShape = { covers: {}, lyrics: {} };
  private loaded = false;

  constructor(customPath?: string) {
    this.filePath = customPath ?? path.join(app.getPath('userData'), 'media-cache.json');
  }

  private ensureLoaded(): void {
    if (this.loaded) return;
    this.loaded = true;
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<CacheFileShape>;
        this.data = {
          covers: parsed.covers ?? {},
          lyrics: parsed.lyrics ?? {}
        };
      }
    } catch {
      this.data = { covers: {}, lyrics: {} };
    }
  }

  private save(): void {
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      fs.writeFileSync(this.filePath, JSON.stringify(this.data), 'utf-8');
    } catch {
      // Ignore non-fatal cache write errors
    }
  }

  getCover(artist: string, title: string): CachedCoverEntry | null {
    this.ensureLoaded();
    const key = makeMediaCacheKey(artist, title);
    const entry = this.data.covers[key];
    if (!entry) return null;
    if (Date.now() - entry.updatedAt > CACHE_TTL_MS) {
      delete this.data.covers[key];
      return null;
    }
    return entry;
  }

  setCover(artist: string, title: string, entry: Omit<CachedCoverEntry, 'updatedAt'>): void {
    this.ensureLoaded();
    const key = makeMediaCacheKey(artist, title);
    this.data.covers[key] = { ...entry, updatedAt: Date.now() };
    this.save();
  }

  getLyrics(artist: string, title: string): CachedLyricsEntry | null {
    this.ensureLoaded();
    const key = makeMediaCacheKey(artist, title);
    const entry = this.data.lyrics[key];
    if (!entry) return null;
    if (Date.now() - entry.updatedAt > CACHE_TTL_MS) {
      delete this.data.lyrics[key];
      return null;
    }
    return entry;
  }

  setLyrics(artist: string, title: string, entry: Omit<CachedLyricsEntry, 'updatedAt'>): void {
    this.ensureLoaded();
    const key = makeMediaCacheKey(artist, title);
    this.data.lyrics[key] = { ...entry, updatedAt: Date.now() };
    this.save();
  }
}
