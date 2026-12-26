import type { DeviceInfo, Track } from './schema';

/**
 * Browser- and Node-safe Spotify Web API helpers. Crypto lives in the
 * platform-specific PKCE modules; everything here is pure.
 */

export const SPOTIFY_API_BASE = 'https://api.spotify.com/v1';
export const SPOTIFY_AUTHORIZE_ENDPOINT = 'https://accounts.spotify.com/authorize';
export const SPOTIFY_TOKEN_ENDPOINT = 'https://accounts.spotify.com/api/token';
export const SPOTIFY_CLIENT_ID_RE = /^[a-zA-Z0-9]{20,64}$/;

export const SPOTIFY_SCOPES = [
  'user-read-playback-state',
  'user-modify-playback-state',
  'user-read-currently-playing',
  'user-read-private'
];

export function buildAuthorizeUrl(options: {
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
  scopes?: string[];
  showDialog?: boolean;
}): string {
  const params = new URLSearchParams({
    client_id: options.clientId,
    response_type: 'code',
    redirect_uri: options.redirectUri,
    state: options.state,
    scope: (options.scopes ?? SPOTIFY_SCOPES).join(' '),
    code_challenge_method: 'S256',
    code_challenge: options.codeChallenge,
    show_dialog: options.showDialog === false ? 'false' : 'true'
  });
  return `${SPOTIFY_AUTHORIZE_ENDPOINT}?${params.toString()}`;
}

export function parseRetryAfter(header: string | null): number {
  if (!header) return 30_000;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.min(15 * 60_000, Math.max(1_000, seconds * 1000));
  const date = Date.parse(header);
  if (Number.isFinite(date)) return Math.min(15 * 60_000, Math.max(1_000, date - Date.now()));
  return 30_000;
}

type ApiImage = { url: string; width?: number; height?: number };
type ApiArtist = { name: string };
type ApiTrack = {
  type?: string;
  id?: string;
  name?: string;
  artists?: ApiArtist[];
  album?: { name?: string; images?: ApiImage[] };
  show?: { name?: string; publisher?: string; images?: ApiImage[] };
  duration_ms?: number;
  external_urls?: { spotify?: string };
};

export type SpotifyCurrentlyPlaying = {
  is_playing?: boolean;
  progress_ms?: number | null;
  currently_playing_type?: string;
  item?: ApiTrack | null;
  device?: { name?: string };
};

export type SpotifyTokenPayload = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  error?: string;
  error_description?: string;
};

export type SpotifyDevicesPayload = {
  devices?: {
    id?: string | null;
    name?: string;
    type?: string;
    is_active?: boolean;
    is_restricted?: boolean;
    volume_percent?: number | null;
  }[];
};

export function mapCurrentlyPlaying(data: SpotifyCurrentlyPlaying, now = Date.now()): Track | null {
  const isPlaying = Boolean(data.is_playing);
  const progress = typeof data.progress_ms === 'number' ? data.progress_ms : 0;
  const deviceName = data.device?.name ?? null;

  if (data.currently_playing_type === 'ad' || (!data.item && isPlaying)) {
    return {
      id: 'spotify-ad',
      title: 'Advertisement',
      artists: ['Spotify'],
      album: 'Spotify',
      durationMs: 0,
      progressMs: 0,
      isPlaying,
      artworkUrl: null,
      url: null,
      deviceName,
      isAd: true,
      isEpisode: false,
      updatedAt: now
    };
  }

  const item = data.item;
  if (!item) return null;

  const isEpisode = item.type === 'episode' || Boolean(item.show) || data.currently_playing_type === 'episode';
  const images = item.album?.images ?? item.show?.images ?? [];
  const artwork = images.find((image) => image.url)?.url ?? null;

  return {
    id: item.id ?? `${item.name ?? 'unknown'}-${now}`,
    title: item.name ?? 'Unknown track',
    artists: isEpisode
      ? [item.show?.name ?? 'Spotify episode']
      : (item.artists ?? []).map((artist) => artist.name).filter(Boolean),
    album: isEpisode ? (item.show?.name ?? 'Spotify episode') : (item.album?.name ?? ''),
    durationMs: item.duration_ms ?? 0,
    progressMs: progress,
    isPlaying,
    artworkUrl: artwork,
    url: item.external_urls?.spotify ?? null,
    deviceName,
    isAd: false,
    isEpisode,
    updatedAt: now
  };
}

export function mapDevices(data: SpotifyDevicesPayload): DeviceInfo[] {
  return (data.devices ?? []).map((device) => ({
    id: device.id ?? null,
    name: device.name ?? 'Unknown device',
    type: device.type ?? 'Unknown',
    isActive: Boolean(device.is_active),
    isRestricted: Boolean(device.is_restricted),
    volumePercent: typeof device.volume_percent === 'number' ? device.volume_percent : null
  }));
}

/** Maps a playback action to its Spotify endpoint. */
export function playbackRequestFor(
  action: 'play' | 'pause' | 'next' | 'previous' | 'volume',
  volume?: number
): { method: 'PUT' | 'POST'; path: string; body?: string } {
  switch (action) {
    case 'play':
      return { method: 'PUT', path: '/me/player/play', body: '{}' };
    case 'pause':
      return { method: 'PUT', path: '/me/player/pause' };
    case 'next':
      return { method: 'POST', path: '/me/player/next' };
    case 'previous':
      return { method: 'POST', path: '/me/player/previous' };
    case 'volume': {
      const value = Math.max(0, Math.min(100, Math.round(volume ?? 50)));
      return { method: 'PUT', path: `/me/player/volume?volume_percent=${value}` };
    }
  }
}
