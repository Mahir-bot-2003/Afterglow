import {
  SPOTIFY_API_BASE,
  SPOTIFY_CLIENT_ID_RE,
  SPOTIFY_SCOPES,
  SPOTIFY_TOKEN_ENDPOINT,
  buildAuthorizeUrl,
  mapCurrentlyPlaying,
  mapDevices,
  parseRetryAfter,
  playbackRequestFor,
  type SpotifyCurrentlyPlaying,
  type SpotifyDevicesPayload,
  type SpotifyTokenPayload
} from '../../shared/spotify';
import {
  SpotifyStatusSchema,
  type ActionResponse,
  type DeviceInfo,
  type PlaybackAction,
  type SpotifyStatus,
  type Track
} from '../../shared/schema';

const TOKENS_KEY = 'afterglow.spotify.tokens.v1';
const PKCE_KEY = 'afterglow.spotify.pkce.v1';

type StoredTokens = {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  scope: string;
  clientId: string;
};

type PendingPkce = {
  verifier: string;
  state: string;
  clientId: string;
  redirectUri: string;
};

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function randomBase64Url(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return base64UrlEncode(bytes);
}

async function sha256Base64Url(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const hash = await crypto.subtle.digest('SHA-256', encoded);
  return base64UrlEncode(new Uint8Array(hash));
}

export function webRedirectUri(): string {
  if (typeof window === 'undefined') return 'http://127.0.0.1:5173/';
  return `${window.location.origin}/`;
}

export class WebSpotifyClient {
  private tokens: StoredTokens | null = null;
  private status: SpotifyStatus;
  private track: Track | null = null;
  private pollTimer: number | null = null;
  private accountName: string | null = null;
  private product: string | null = null;
  private clientId = '';
  private readonly statusListeners = new Set<(status: SpotifyStatus) => void>();
  private readonly trackListeners = new Set<(track: Track | null) => void>();

  constructor(initialClientId = '') {
    this.clientId = initialClientId.trim();
    this.status = this.composeStatus({ state: 'disconnected' });
  }

  setClientId(clientId: string): void {
    const trimmed = clientId.trim();
    if (this.clientId === trimmed) return;
    this.clientId = trimmed;
    if (this.tokens && trimmed && this.tokens.clientId !== trimmed) {
      this.disconnect();
      return;
    }
    this.updateStatus({});
  }

  onStatus(cb: (status: SpotifyStatus) => void): () => void {
    this.statusListeners.add(cb);
    return () => this.statusListeners.delete(cb);
  }

  onTrack(cb: (track: Track | null) => void): () => void {
    this.trackListeners.add(cb);
    return () => this.trackListeners.delete(cb);
  }

  getStatus(): SpotifyStatus {
    return this.status;
  }

  getTrack(): Track | null {
    return this.track;
  }

  private composeStatus(patch: Partial<SpotifyStatus>): SpotifyStatus {
    return SpotifyStatusSchema.parse({
      redirectUri: webRedirectUri(),
      configured: SPOTIFY_CLIENT_ID_RE.test(this.clientId),
      secureStorage: false,
      state: 'disconnected',
      accountName: this.accountName,
      product: this.product,
      error: null,
      lastSyncAt: null,
      rateLimitedUntil: null,
      ...patch
    });
  }

  private updateStatus(patch: Partial<SpotifyStatus>): void {
    this.status = this.composeStatus({ ...this.status, ...patch });
    for (const cb of this.statusListeners) cb(this.status);
  }

  private emitTrack(): void {
    for (const cb of this.trackListeners) cb(this.track);
  }

  private loadTokens(): StoredTokens | null {
    try {
      const raw = localStorage.getItem(TOKENS_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as StoredTokens;
    } catch {
      return null;
    }
  }

  private saveTokens(tokens: StoredTokens | null): void {
    try {
      if (!tokens) localStorage.removeItem(TOKENS_KEY);
      else localStorage.setItem(TOKENS_KEY, JSON.stringify(tokens));
    } catch {
      // ignore storage quota errors
    }
  }

  async initialize(): Promise<void> {
    // Check if returning from Spotify OAuth redirect (?code=...&state=...)
    const url = new URL(window.location.href);
    const code = url.searchParams.get('code');
    const state = url.searchParams.get('state');
    const oauthError = url.searchParams.get('error');

    if (code || oauthError) {
      url.searchParams.delete('code');
      url.searchParams.delete('state');
      url.searchParams.delete('error');
      window.history.replaceState({}, document.title, url.pathname + url.hash);

      const rawPending = sessionStorage.getItem(PKCE_KEY);
      sessionStorage.removeItem(PKCE_KEY);

      if (oauthError) {
        this.updateStatus({ state: 'error', error: `Spotify authorization declined (${oauthError}).` });
        return;
      }

      if (code && state && rawPending) {
        try {
          const pending = JSON.parse(rawPending) as PendingPkce;
          if (pending.state !== state) {
            this.updateStatus({ state: 'error', error: 'Spotify OAuth state mismatch.' });
            return;
          }
          await this.exchangeCode(code, pending);
          return;
        } catch (err) {
          this.updateStatus({
            state: 'error',
            error: err instanceof Error ? err.message : 'Spotify token exchange failed.'
          });
          return;
        }
      }
    }

    this.tokens = this.loadTokens();
    if (!this.tokens) {
      this.updateStatus({ state: 'disconnected' });
      return;
    }
    this.updateStatus({ state: 'connected', error: null });
    try {
      await this.loadAccount();
      await this.refreshNow();
    } catch {
      this.scheduleNext(10_000);
    }
  }

  private async exchangeCode(code: string, pending: PendingPkce): Promise<void> {
    const res = await fetch(SPOTIFY_TOKEN_ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: pending.clientId,
        grant_type: 'authorization_code',
        code,
        redirect_uri: pending.redirectUri,
        code_verifier: pending.verifier
      })
    });
    const payload = (await res.json()) as SpotifyTokenPayload;
    if (!res.ok || !payload.access_token) {
      throw new Error(payload.error_description || payload.error || 'Token exchange failed.');
    }
    this.tokens = {
      accessToken: payload.access_token,
      refreshToken: payload.refresh_token ?? '',
      expiresAt: Date.now() + Math.max(60, (payload.expires_in ?? 3600) - 60) * 1000,
      scope: payload.scope ?? SPOTIFY_SCOPES.join(' '),
      clientId: pending.clientId
    };
    this.saveTokens(this.tokens);
    this.updateStatus({ state: 'connected', error: null });
    await this.loadAccount();
    await this.refreshNow();
  }

  async connect(clientIdOverride?: string): Promise<SpotifyStatus> {
    const cid = (clientIdOverride ?? this.clientId).trim();
    if (!SPOTIFY_CLIENT_ID_RE.test(cid)) {
      this.updateStatus({
        state: 'error',
        error: 'Add a valid Spotify Client ID in Settings before connecting.'
      });
      return this.status;
    }
    this.clientId = cid;

    const verifier = randomBase64Url(48);
    const challenge = await sha256Base64Url(verifier);
    const state = randomBase64Url(24);
    const redirect = webRedirectUri();

    const pending: PendingPkce = {
      verifier,
      state,
      clientId: cid,
      redirectUri: redirect
    };
    sessionStorage.setItem(PKCE_KEY, JSON.stringify(pending));
    this.updateStatus({ state: 'connecting', error: null });

    window.location.assign(
      buildAuthorizeUrl({
        clientId: cid,
        redirectUri: redirect,
        state,
        codeChallenge: challenge
      })
    );
    return this.status;
  }

  disconnect(): SpotifyStatus {
    if (this.pollTimer) {
      window.clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }
    this.tokens = null;
    this.track = null;
    this.accountName = null;
    this.product = null;
    this.saveTokens(null);
    this.updateStatus({
      state: 'disconnected',
      accountName: null,
      product: null,
      error: null,
      lastSyncAt: null,
      rateLimitedUntil: null
    });
    this.emitTrack();
    return this.status;
  }

  private async ensureAccessToken(forceRefresh = false): Promise<string> {
    if (!this.tokens) throw new Error('Spotify is not connected.');
    if (!forceRefresh && this.tokens.expiresAt > Date.now() + 20_000) {
      return this.tokens.accessToken;
    }
    if (!this.tokens.refreshToken) {
      this.disconnect();
      throw new Error('Spotify session expired. Reconnect to continue.');
    }

    const res = await fetch(SPOTIFY_TOKEN_ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: this.tokens.refreshToken,
        client_id: this.tokens.clientId
      })
    });
    const payload = (await res.json()) as SpotifyTokenPayload;
    if (!res.ok || !payload.access_token) {
      this.disconnect();
      throw new Error('Spotify session expired. Reconnect to continue.');
    }

    this.tokens = {
      accessToken: payload.access_token,
      refreshToken: payload.refresh_token ?? this.tokens.refreshToken,
      expiresAt: Date.now() + Math.max(60, (payload.expires_in ?? 3600) - 60) * 1000,
      scope: payload.scope ?? this.tokens.scope,
      clientId: this.tokens.clientId
    };
    this.saveTokens(this.tokens);
    return this.tokens.accessToken;
  }

  private async request(path: string, init: RequestInit = {}, allowRetry = true): Promise<Response> {
    const token = await this.ensureAccessToken();
    const res = await fetch(`${SPOTIFY_API_BASE}${path}`, {
      ...init,
      headers: {
        ...(init.body ? { 'content-type': 'application/json' } : {}),
        ...(init.headers ?? {}),
        Authorization: `Bearer ${token}`
      }
    });

    if (res.status === 401 && allowRetry) {
      await this.ensureAccessToken(true);
      return this.request(path, init, false);
    }

    if (res.status === 429) {
      const waitMs = parseRetryAfter(res.headers.get('retry-after'));
      this.updateStatus({
        state: 'connected',
        rateLimitedUntil: Date.now() + waitMs,
        error: 'Spotify rate limit reached. Resuming shortly.'
      });
      this.scheduleNext(waitMs + 1000);
      throw new Error('Spotify rate limit reached.');
    }

    return res;
  }

  private async loadAccount(): Promise<void> {
    const res = await this.request('/me');
    if (!res.ok) return;
    const data = (await res.json()) as { display_name?: string | null; product?: string };
    this.accountName = data.display_name ?? 'Spotify account';
    this.product = data.product ?? null;
    this.updateStatus({ accountName: this.accountName, product: this.product });
  }

  private scheduleNext(delayMs: number): void {
    if (!this.tokens) return;
    if (this.pollTimer) window.clearTimeout(this.pollTimer);
    this.pollTimer = window.setTimeout(() => void this.refreshNow(), delayMs);
  }

  async refreshNow(): Promise<SpotifyStatus> {
    if (!this.tokens) return this.status;
    try {
      const res = await this.request('/me/player?additional_types=track,episode');
      if (res.status === 204) {
        this.track = null;
      } else if (res.ok) {
        const data = (await res.json()) as SpotifyCurrentlyPlaying;
        this.track = mapCurrentlyPlaying(data);
      }
      this.updateStatus({ state: 'connected', error: null, lastSyncAt: Date.now(), rateLimitedUntil: null });
      this.emitTrack();
      this.scheduleNext(this.track?.isPlaying ? 5000 : 12_000);
    } catch (err) {
      this.updateStatus({
        state: this.tokens ? 'connected' : 'error',
        error: err instanceof Error ? err.message : 'Spotify is unavailable.'
      });
      this.scheduleNext(15_000);
    }
    return this.status;
  }

  async control(command: PlaybackAction): Promise<ActionResponse> {
    if (!this.tokens) return { ok: false, error: 'Connect Spotify to use playback controls.' };
    try {
      const req = playbackRequestFor(command.action, command.volume);
      const res = await this.request(req.path, { method: req.method, ...(req.body ? { body: req.body } : {}) });
      if (!res.ok && res.status !== 204) {
        if (res.status === 403) {
          return { ok: false, error: 'Spotify Premium is required for playback control.' };
        }
        if (res.status === 404) {
          return { ok: false, error: 'No active Spotify device. Open Spotify on a device first.' };
        }
        return { ok: false, error: `Spotify error (${res.status}).` };
      }
      this.scheduleNext(600);
      return { ok: true, error: null };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Playback control failed.' };
    }
  }

  async getDevices(): Promise<DeviceInfo[]> {
    if (!this.tokens) return [];
    try {
      const res = await this.request('/me/player/devices');
      if (!res.ok) return [];
      const data = (await res.json()) as SpotifyDevicesPayload;
      return mapDevices(data);
    } catch {
      return [];
    }
  }
}
