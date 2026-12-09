import type {
  ActionResponse,
  DeviceInfo,
  PlaybackAction,
  SpotifyStatus,
  Track
} from '../../src/shared/schema';
import { SpotifyStatusSchema, redirectUri } from '../../src/shared/schema';
import type { SettingsStore } from '../settings/store';
import { SpotifyAuth } from './auth';
import { SPOTIFY_TOKEN_ENDPOINT } from './pkce';
import type { StoredTokens, TokenStore } from './tokenStore';

const API_BASE = 'https://api.spotify.com/v1';
const CLIENT_ID_RE = /^[a-zA-Z0-9]{20,64}$/;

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
type CurrentlyPlaying = {
  is_playing?: boolean;
  progress_ms?: number | null;
  currently_playing_type?: string;
  item?: ApiTrack | null;
  device?: { name?: string };
};
type TokenPayload = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  error?: string;
  error_description?: string;
};

class SpotifyApiError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
  }
}

class RateLimitError extends Error {
  constructor(readonly retryAfterMs: number) {
    super('Spotify rate limit reached.');
  }
}

class AuthError extends Error {}

function parseRetryAfter(header: string | null): number {
  if (!header) return 30_000;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.min(15 * 60_000, Math.max(1_000, seconds * 1000));
  const date = Date.parse(header);
  if (Number.isFinite(date)) return Math.min(15 * 60_000, Math.max(1_000, date - Date.now()));
  return 30_000;
}

export class SpotifyService {
  private readonly auth = new SpotifyAuth();
  private tokens: StoredTokens | null = null;
  private status: SpotifyStatus;
  private track: Track | null = null;
  private pollTimer: NodeJS.Timeout | null = null;
  private polling = false;
  private suspended = false;
  private failures = 0;
  private accountName: string | null = null;
  private product: string | null = null;
  private readonly statusListeners = new Set<(status: SpotifyStatus) => void>();
  private readonly trackListeners = new Set<(track: Track | null) => void>();

  constructor(
    private readonly settingsStore: SettingsStore,
    private readonly tokenStore: TokenStore
  ) {
    this.status = this.composeStatus({
      state: 'disconnected',
      accountName: null,
      product: null,
      error: null,
      lastSyncAt: null,
      rateLimitedUntil: null
    });
  }

  /* ---------------------------------------------------------------- */
  /*  Subscription                                                     */
  /* ---------------------------------------------------------------- */

  onStatus(listener: (status: SpotifyStatus) => void): () => void {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  }

  onTrack(listener: (track: Track | null) => void): () => void {
    this.trackListeners.add(listener);
    return () => this.trackListeners.delete(listener);
  }

  getTrack(): Track | null {
    return this.track;
  }

  isConnected(): boolean {
    return this.tokens !== null && this.status.state === 'connected';
  }

  private emitStatus(): void {
    const snapshot = this.getStatus();
    for (const listener of this.statusListeners) listener(snapshot);
  }

  private emitTrack(): void {
    for (const listener of this.trackListeners) listener(this.track);
  }

  /* ---------------------------------------------------------------- */
  /*  Status                                                           */
  /* ---------------------------------------------------------------- */

  private effectiveClientId(): string {
    const stored = this.settingsStore.get().spotifyClientId.trim();
    if (stored) return stored;
    return (process.env.AFTERGLOW_SPOTIFY_CLIENT_ID ?? '').trim();
  }

  private composeStatus(patch: Partial<SpotifyStatus>): SpotifyStatus {
    const settings = this.settingsStore.get();
    const clientId = this.effectiveClientId();
    return SpotifyStatusSchema.parse({
      redirectUri: redirectUri(settings.spotifyRedirectPort),
      configured: CLIENT_ID_RE.test(clientId),
      secureStorage: this.tokenStore.encryptionAvailable,
      state: 'disconnected',
      accountName: this.accountName,
      product: this.product,
      error: null,
      lastSyncAt: null,
      rateLimitedUntil: null,
      ...patch
    });
  }

  getStatus(): SpotifyStatus {
    return this.composeStatus({ ...this.status });
  }

  private updateStatus(patch: Partial<SpotifyStatus>): void {
    this.status = this.composeStatus({ ...this.status, ...patch });
    this.emitStatus();
  }

  /* ---------------------------------------------------------------- */
  /*  Lifecycle                                                        */
  /* ---------------------------------------------------------------- */

  async initialize(): Promise<void> {
    this.tokens = this.tokenStore.load();
    if (!this.tokens) {
      this.updateStatus({ state: 'disconnected' });
      return;
    }

    const clientId = this.effectiveClientId();
    if (this.tokens.clientId !== clientId) {
      this.tokens = null;
      this.tokenStore.clear();
      this.updateStatus({
        state: 'disconnected',
        error: 'The Spotify Client ID changed. Reconnect to continue.'
      });
      return;
    }

    this.updateStatus({ state: 'connected', error: null });
    try {
      await this.loadAccount();
      this.scheduleNext(1200);
    } catch (error) {
      if (error instanceof AuthError) {
        this.handleAuthFailure(error.message);
      } else {
        this.updateStatus({
          state: 'connected',
          error: 'Spotify is offline. AFTERGLOW will keep trying in the background.'
        });
        this.scheduleNext(15_000);
      }
    }
  }

  suspend(): void {
    this.suspended = true;
    if (this.pollTimer) {
      clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }
  }

  async resume(): Promise<void> {
    this.suspended = false;
    if (!this.tokens) return;
    await this.refreshNow();
  }

  handleSettingsChanged(): void {
    const clientId = this.effectiveClientId();
    if (this.tokens && clientId && this.tokens.clientId !== clientId) {
      this.tokens = null;
      this.tokenStore.clear();
      this.track = null;
      this.stopPolling();
      this.updateStatus({
        state: 'disconnected',
        error: 'The Spotify Client ID changed. Reconnect to continue.',
        lastSyncAt: null
      });
      this.emitTrack();
      return;
    }
    this.updateStatus({});
    if (this.tokens && !this.suspended && !this.pollTimer) this.scheduleNext(500);
  }

  /* ---------------------------------------------------------------- */
  /*  OAuth                                                            */
  /* ---------------------------------------------------------------- */

  async connect(clientIdOverride?: string): Promise<SpotifyStatus> {
    const clientId = (clientIdOverride ?? this.effectiveClientId()).trim();
    const settings = this.settingsStore.get();
    const port = settings.spotifyRedirectPort;

    if (!CLIENT_ID_RE.test(clientId)) {
      this.updateStatus({
        state: 'error',
        error: 'Add a valid Spotify Client ID in Settings before connecting.'
      });
      return this.getStatus();
    }

    if (this.auth.isAuthorizing) {
      return this.getStatus();
    }

    this.updateStatus({ state: 'connecting', error: null });
    try {
      const tokens = await this.auth.authorize({
        clientId,
        port,
        redirectUri: redirectUri(port)
      });
      this.tokens = tokens;
      this.tokenStore.save(tokens);
      await this.loadAccount();
      this.updateStatus({
        state: 'connected',
        error: null,
        lastSyncAt: null,
        rateLimitedUntil: null
      });
      this.scheduleNext(400);
      return this.getStatus();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Spotify connection failed.';
      this.updateStatus({ state: this.tokens ? 'connected' : 'error', error: message });
      return this.getStatus();
    }
  }

  cancelConnect(): void {
    this.auth.cancel();
  }

  disconnect(): SpotifyStatus {
    this.auth.cancel();
    this.stopPolling();
    this.tokens = null;
    this.track = null;
    this.accountName = null;
    this.product = null;
    this.failures = 0;
    this.tokenStore.clear();
    this.updateStatus({
      state: 'disconnected',
      error: null,
      accountName: null,
      product: null,
      lastSyncAt: null,
      rateLimitedUntil: null
    });
    this.emitTrack();
    return this.getStatus();
  }

  private handleAuthFailure(message: string): void {
    this.stopPolling();
    this.tokens = null;
    this.track = null;
    this.tokenStore.clear();
    this.updateStatus({
      state: 'error',
      error: message,
      lastSyncAt: null
    });
    this.emitTrack();
  }

  /* ---------------------------------------------------------------- */
  /*  Token handling                                                   */
  /* ---------------------------------------------------------------- */

  private async ensureAccessToken(forceRefresh = false): Promise<string> {
    if (!this.tokens) throw new AuthError('Connect Spotify to continue.');
    if (!forceRefresh && this.tokens.expiresAt > Date.now() + 20_000) {
      return this.tokens.accessToken;
    }

    let response: Response;
    try {
      response = await fetch(SPOTIFY_TOKEN_ENDPOINT, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: this.tokens.refreshToken,
          client_id: this.tokens.clientId
        }),
        signal: AbortSignal.timeout(15_000)
      });
    } catch {
      throw new Error('Could not reach Spotify to refresh the session.');
    }

    const payload = (await response.json().catch(() => ({}))) as TokenPayload;
    if (!response.ok || !payload.access_token) {
      if (response.status === 400 || response.status === 401) {
        throw new AuthError('Your Spotify session expired. Reconnect your account.');
      }
      throw new Error('Spotify session refresh failed. Retrying shortly.');
    }

    this.tokens = {
      accessToken: payload.access_token,
      refreshToken: payload.refresh_token ?? this.tokens.refreshToken,
      expiresAt: Date.now() + Math.max(60, (payload.expires_in ?? 3600) - 60) * 1000,
      scope: payload.scope ?? this.tokens.scope,
      clientId: this.tokens.clientId
    };
    this.tokenStore.save(this.tokens);
    return this.tokens.accessToken;
  }

  /* ---------------------------------------------------------------- */
  /*  Low-level API                                                    */
  /* ---------------------------------------------------------------- */

  private async request(path: string, init: RequestInit = {}, allowRetry = true): Promise<Response> {
    let accessToken: string;
    try {
      accessToken = await this.ensureAccessToken();
    } catch (error) {
      if (error instanceof AuthError) this.handleAuthFailure(error.message);
      throw error;
    }

    let response: Response;
    try {
      response = await fetch(`${API_BASE}${path}`, {
        ...init,
        headers: {
          ...(init.body ? { 'content-type': 'application/json' } : {}),
          ...(init.headers ?? {}),
          Authorization: `Bearer ${accessToken}`
        },
        signal: AbortSignal.timeout(15_000)
      });
    } catch {
      throw new Error('Could not reach Spotify.');
    }

    if (response.status === 401 && allowRetry) {
      try {
        await this.ensureAccessToken(true);
      } catch (error) {
        if (error instanceof AuthError) this.handleAuthFailure(error.message);
        throw error;
      }
      return this.request(path, init, false);
    }

    if (response.status === 429) {
      const waitMs = parseRetryAfter(response.headers.get('retry-after'));
      this.updateStatus({
        state: 'connected',
        rateLimitedUntil: Date.now() + waitMs,
        error: 'Spotify rate limit reached. AFTERGLOW will resume automatically.'
      });
      this.scheduleNext(waitMs + 1000);
      throw new RateLimitError(waitMs);
    }

    if (!response.ok && response.status !== 204) {
      let detail = `Spotify request failed (${response.status}).`;
      try {
        const body = (await response.json()) as { error?: { message?: string } | string };
        if (typeof body.error === 'string') detail = body.error;
        else if (body.error?.message) detail = body.error.message;
      } catch {
        /* keep generic detail */
      }
      throw new SpotifyApiError(response.status, detail);
    }

    return response;
  }

  private async loadAccount(): Promise<void> {
    const response = await this.request('/me');
    const data = (await response.json()) as { display_name?: string | null; product?: string };
    this.accountName = data.display_name ?? 'Spotify account';
    this.product = data.product ?? null;
    this.updateStatus({ accountName: this.accountName, product: this.product });
  }

  /* ---------------------------------------------------------------- */
  /*  Polling                                                          */
  /* ---------------------------------------------------------------- */

  private stopPolling(): void {
    if (this.pollTimer) {
      clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }
  }

  private scheduleNext(delayMs: number): void {
    if (this.suspended || !this.tokens) return;
    this.stopPolling();
    const lowPowerFactor = this.settingsStore.get().lowPower ? 1.8 : 1;
    this.pollTimer = setTimeout(() => {
      void this.pollTick();
    }, Math.max(500, delayMs * lowPowerFactor));
  }

  private async pollTick(): Promise<void> {
    this.pollTimer = null;
    if (!this.tokens || this.suspended) return;
    if (this.status.rateLimitedUntil && this.status.rateLimitedUntil > Date.now()) {
      this.scheduleNext(this.status.rateLimitedUntil - Date.now() + 1000);
      return;
    }
    if (this.polling) {
      this.scheduleNext(2000);
      return;
    }

    this.polling = true;
    try {
      await this.fetchCurrentlyPlaying();
      this.failures = 0;
      const baseDelay = this.track ? (this.track.isPlaying ? 5000 : 12_000) : 20_000;
      this.scheduleNext(baseDelay);
    } catch (error) {
      this.failures += 1;
      if (error instanceof AuthError) {
        this.handleAuthFailure(error.message);
        return;
      }
      if (error instanceof RateLimitError) {
        this.scheduleNext(error.retryAfterMs + 1000);
        return;
      }
      const message =
        error instanceof SpotifyApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : 'Spotify is unavailable.';
      this.updateStatus({
        state: 'connected',
        error: message
      });
      const backoff = Math.min(60_000, 5000 * this.failures);
      this.scheduleNext(backoff);
    } finally {
      this.polling = false;
    }
  }

  async refreshNow(): Promise<SpotifyStatus> {
    if (!this.tokens) return this.getStatus();
    if (this.status.rateLimitedUntil && this.status.rateLimitedUntil > Date.now()) return this.getStatus();
    try {
      await this.fetchCurrentlyPlaying();
      this.failures = 0;
      this.scheduleNext(this.track?.isPlaying ? 5000 : 15_000);
    } catch (error) {
      if (error instanceof RateLimitError) {
        this.scheduleNext(error.retryAfterMs + 1000);
      } else if (error instanceof AuthError) {
        this.handleAuthFailure(error.message);
      } else {
        this.updateStatus({
          state: this.tokens ? 'connected' : 'error',
          error: error instanceof Error ? error.message : 'Spotify is unavailable.'
        });
      }
    }
    return this.getStatus();
  }

  private async fetchCurrentlyPlaying(): Promise<void> {
    const response = await this.request('/me/player?additional_types=track,episode');
    if (response.status === 204) {
      this.track = null;
      this.updateStatus({
        state: 'connected',
        error: null,
        lastSyncAt: Date.now(),
        rateLimitedUntil: null
      });
      this.emitTrack();
      return;
    }

    const data = (await response.json()) as CurrentlyPlaying;
    this.track = mapCurrentlyPlaying(data);
    this.updateStatus({
      state: 'connected',
      error: null,
      lastSyncAt: Date.now(),
      rateLimitedUntil: null
    });
    this.emitTrack();
  }

  /* ---------------------------------------------------------------- */
  /*  Playback controls                                                */
  /* ---------------------------------------------------------------- */

  async control(command: PlaybackAction): Promise<ActionResponse> {
    if (!this.tokens) {
      return { ok: false, error: 'Connect Spotify to use playback controls.' };
    }

    try {
      const method = command.action === 'next' || command.action === 'previous' ? 'POST' : 'PUT';
      let path = '';
      let body: string | undefined;

      switch (command.action) {
        case 'play':
          path = '/me/player/play';
          body = '{}';
          break;
        case 'pause':
          path = '/me/player/pause';
          break;
        case 'next':
          path = '/me/player/next';
          break;
        case 'previous':
          path = '/me/player/previous';
          break;
        case 'volume': {
          const volume = Math.max(0, Math.min(100, Math.round(command.volume ?? 50)));
          path = `/me/player/volume?volume_percent=${volume}`;
          break;
        }
        default:
          return { ok: false, error: 'Unsupported playback action.' };
      }

      await this.request(path, { method, ...(body ? { body } : {}) });
      this.scheduleNext(650);
      return { ok: true, error: null };
    } catch (error) {
      if (error instanceof RateLimitError) {
        return { ok: false, error: 'Spotify rate limit reached. Try again in a moment.' };
      }
      if (error instanceof AuthError) {
        this.handleAuthFailure(error.message);
        return { ok: false, error: error.message };
      }
      if (error instanceof SpotifyApiError) {
        if (error.status === 403) {
          return {
            ok: false,
            error: 'Spotify Premium is required for playback control. Your display still works.'
          };
        }
        if (error.status === 404) {
          return { ok: false, error: 'No active Spotify device. Open Spotify on a device first.' };
        }
        return { ok: false, error: error.message };
      }
      return { ok: false, error: error instanceof Error ? error.message : 'Playback action failed.' };
    }
  }

  async getDevices(): Promise<DeviceInfo[]> {
    if (!this.tokens) return [];
    try {
      const response = await this.request('/me/player/devices');
      const data = (await response.json()) as {
        devices?: {
          id?: string | null;
          name?: string;
          type?: string;
          is_active?: boolean;
          is_restricted?: boolean;
          volume_percent?: number | null;
        }[];
      };
      return (data.devices ?? []).map((device) => ({
        id: device.id ?? null,
        name: device.name ?? 'Unknown device',
        type: device.type ?? 'Unknown',
        isActive: Boolean(device.is_active),
        isRestricted: Boolean(device.is_restricted),
        volumePercent: typeof device.volume_percent === 'number' ? device.volume_percent : null
      }));
    } catch (error) {
      if (error instanceof AuthError) this.handleAuthFailure(error.message);
      return [];
    }
  }

  shutdown(): void {
    this.stopPolling();
    this.auth.cancel();
  }
}

/* ------------------------------------------------------------------ */
/*  Mapping                                                            */
/* ------------------------------------------------------------------ */

function mapCurrentlyPlaying(data: CurrentlyPlaying): Track | null {
  const now = Date.now();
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

export { AuthError, RateLimitError, SpotifyApiError };
