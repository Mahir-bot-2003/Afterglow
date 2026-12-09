/**
 * Lyrics provider adapter boundary.
 *
 * AFTERGLOW deliberately ships with **no** lyrics provider enabled. Spotify's
 * playback API is not a lyrics source, and displaying synchronized lyrics
 * requires a license from the rights holders plus platform terms that allow
 * the use. A provider may only be registered here after:
 *
 *   1. It supplies display + synchronization rights for the content.
 *   2. Its terms permit use inside a third-party desktop application.
 *   3. Spotify's current developer terms permit the combined experience.
 *
 * Until then the app offers original AFTERGLOW writing, user-created text and
 * user-imported text that the user has the rights to display.
 */

export type TimedWord = {
  startMs: number;
  endMs: number;
  text: string;
};

export type TimedLine = {
  startMs: number;
  endMs: number | null;
  text: string;
  words?: TimedWord[];
};

export type LicensedLyrics = {
  provider: string;
  trackId: string;
  lines: TimedLine[];
  attribution: string;
};

export interface LyricsProvider {
  readonly id: string;
  readonly displayName: string;
  /** A human-readable note shown in Settings. */
  readonly rightsNote: string;
  isEnabled(): boolean;
  fetchForTrack(trackId: string): Promise<LicensedLyrics | null>;
}

const providers: LyricsProvider[] = [];

export function registerLyricsProvider(provider: LyricsProvider): void {
  if (!provider.isEnabled()) return;
  providers.push(provider);
}

export function licensedProviderStatus(): { available: boolean; reason: string } {
  if (providers.length === 0) {
    return {
      available: false,
      reason:
        'No licensed lyrics provider is configured. Synchronized lyrics stay disabled until display and synchronization rights are verified.'
    };
  }
  return { available: true, reason: 'A licensed provider is configured.' };
}

export async function fetchLicensedLyrics(trackId: string): Promise<LicensedLyrics | null> {
  for (const provider of providers) {
    if (!provider.isEnabled()) continue;
    const result = await provider.fetchForTrack(trackId);
    if (result) return result;
  }
  return null;
}
