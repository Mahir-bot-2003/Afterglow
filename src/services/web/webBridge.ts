import type { AfterglowBridge } from '../../shared/api';
import { buildTextDocument } from '../../shared/lyrics';
import {
  DEFAULT_SETTINGS,
  SettingsPatchSchema,
  SettingsSchema,
  StageSnapshotSchema,
  VisualSettingsSchema,
  type DisplayInfo,
  type ImportedText,
  type LyricsDocument,
  type Settings,
  type SettingsPatch,
  type StageSnapshot,
  type Track
} from '../../shared/schema';
import { fetchWebLyrics, toWebTrack, type WebSongSearchResult } from './webMedia';
import { WebSpotifyClient } from './webSpotify';

const SETTINGS_KEY = 'afterglow.settings.v1';

class WebBridgeController {
  private settings: Settings;
  private spotify: WebSpotifyClient;
  private spotifyTrack: Track | null = null;
  private manualTrack: Track | null = null;
  private autoLyricsDoc: LyricsDocument | null = null;
  private autoLyricsKey = '';
  private stageOpen = false;
  private epoch = Date.now();
  private sceneEpoch = Date.now();

  private readonly settingsListeners = new Set<(s: Settings) => void>();
  private readonly displayListeners = new Set<(d: DisplayInfo[]) => void>();
  private readonly stageListeners = new Set<(s: StageSnapshot) => void>();
  private readonly stageClosedListeners = new Set<() => void>();
  private readonly fullscreenListeners = new Set<(v: boolean) => void>();

  readonly bridge: AfterglowBridge;

  constructor() {
    this.settings = this.loadSettings();
    this.spotify = new WebSpotifyClient(this.settings.spotifyClientId);

    this.spotify.onTrack((track) => {
      const prevId = this.spotifyTrack?.id;
      this.spotifyTrack = track;
      if (track && track.id !== prevId) {
        this.sceneEpoch = Date.now();
      }
      void this.resolveAutoLyrics(this.activeTrack());
      this.emitStage();
    });

    this.spotify.onStatus(() => {
      this.emitStage();
    });

    void this.spotify.initialize();

    if (typeof window !== 'undefined') {
      window.addEventListener('resize', () => {
        for (const cb of this.displayListeners) cb(this.getDisplays());
      });
      document.addEventListener('fullscreenchange', () => {
        const isFs = Boolean(document.fullscreenElement);
        for (const cb of this.fullscreenListeners) cb(isFs);
      });
    }

    this.bridge = {
      env: { platform: 'web' },
      settings: {
        get: async () => this.settings,
        update: async (patch) => this.updateSettings(patch),
        reset: async () => this.resetSettings(),
        onChanged: (cb) => {
          this.settingsListeners.add(cb);
          return () => this.settingsListeners.delete(cb);
        }
      },
      displays: {
        list: async () => this.getDisplays(),
        onChanged: (cb) => {
          this.displayListeners.add(cb);
          return () => this.displayListeners.delete(cb);
        }
      },
      stage: {
        open: async (options) => {
          if (options) {
            const patch: SettingsPatch = {};
            if (options.mode) patch.mode = options.mode;
            if (options.layout) patch.displayLayout = options.layout;
            if (typeof options.secondary === 'boolean') patch.secondaryEnabled = options.secondary;
            if (Object.keys(patch).length > 0) this.updateSettings(patch);
          }
          this.stageOpen = true;
          this.sceneEpoch = Date.now();
          this.emitStage();
          if (typeof window !== 'undefined') {
            window.location.hash = '#/stage';
            try {
              await document.documentElement.requestFullscreen?.();
            } catch {
              // Fullscreen may be blocked if not triggered by direct gesture
            }
          }
          return { ok: true, windows: 1, error: null };
        },
        close: async () => {
          this.stageOpen = false;
          if (typeof document !== 'undefined' && document.fullscreenElement) {
            try {
              await document.exitFullscreen();
            } catch {
              // ignore
            }
          }
          if (typeof window !== 'undefined' && window.location.hash.startsWith('#/stage')) {
            window.location.hash = '#/';
          }
          for (const cb of this.stageClosedListeners) cb();
        },
        isOpen: async () => this.stageOpen,
        getState: async () => this.snapshot(),
        onState: (cb) => {
          this.stageListeners.add(cb);
          return () => this.stageListeners.delete(cb);
        },
        onClosed: (cb) => {
          this.stageClosedListeners.add(cb);
          return () => this.stageClosedListeners.delete(cb);
        }
      },
      spotify: {
        getStatus: async () => this.spotify.getStatus(),
        connect: async (clientId) => {
          if (clientId !== undefined) {
            this.updateSettings({ spotifyClientId: clientId.trim() });
          }
          return this.spotify.connect(clientId);
        },
        cancelConnect: async () => undefined,
        disconnect: async () => this.spotify.disconnect(),
        refresh: async () => this.spotify.refreshNow(),
        control: async (command) => this.spotify.control(command),
        getDevices: async () => this.spotify.getDevices(),
        onStatus: (cb) => this.spotify.onStatus(cb),
        onTrack: (cb) => this.spotify.onTrack(cb)
      },
      text: {
        importFile: async () => this.importLocalFile()
      },
      app: {
        version: async () => '1.0.0-web',
        openExternal: async (url) => {
          if (typeof window !== 'undefined') {
            window.open(url, '_blank', 'noopener,noreferrer');
          }
        },
        clearLocalData: async () => {
          this.spotify.disconnect();
          this.manualTrack = null;
          this.autoLyricsDoc = null;
          this.autoLyricsKey = '';
          try {
            localStorage.removeItem(SETTINGS_KEY);
          } catch {
            // ignore
          }
          this.resetSettings();
        }
      },
      window: {
        minimize: async () => undefined,
        toggleMaximize: async () => {
          if (typeof document === 'undefined') return false;
          if (document.fullscreenElement) {
            await document.exitFullscreen().catch(() => undefined);
            return false;
          }
          await document.documentElement.requestFullscreen?.().catch(() => undefined);
          return true;
        },
        close: async () => undefined,
        setFullscreen: async (value) => {
          if (typeof document === 'undefined') return;
          if (value && !document.fullscreenElement) {
            await document.documentElement.requestFullscreen?.().catch(() => undefined);
          } else if (!value && document.fullscreenElement) {
            await document.exitFullscreen().catch(() => undefined);
          }
        },
        onFullscreenChanged: (cb) => {
          this.fullscreenListeners.add(cb);
          return () => this.fullscreenListeners.delete(cb);
        }
      }
    };
  }

  private loadSettings(): Settings {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return DEFAULT_SETTINGS;
      return SettingsSchema.parse(JSON.parse(raw));
    } catch {
      return DEFAULT_SETTINGS;
    }
  }

  private saveSettings(): void {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      // ignore
    }
  }

  private updateSettings(patch: SettingsPatch): Settings {
    const parsedPatch = SettingsPatchSchema.parse(patch);
    const modeChanged = parsedPatch.mode && parsedPatch.mode !== this.settings.mode;
    this.settings = SettingsSchema.parse({ ...this.settings, ...parsedPatch });
    this.saveSettings();
    if (typeof parsedPatch.spotifyClientId === 'string') {
      this.spotify.setClientId(parsedPatch.spotifyClientId);
    }
    if (modeChanged) this.sceneEpoch = Date.now();
    for (const cb of this.settingsListeners) cb(this.settings);
    this.emitStage();
    return this.settings;
  }

  private resetSettings(): Settings {
    this.settings = DEFAULT_SETTINGS;
    this.saveSettings();
    this.spotify.setClientId(this.settings.spotifyClientId);
    for (const cb of this.settingsListeners) cb(this.settings);
    this.emitStage();
    return this.settings;
  }

  private getDisplays(): DisplayInfo[] {
    const w = typeof window !== 'undefined' ? window.innerWidth : 1920;
    const h = typeof window !== 'undefined' ? window.innerHeight : 1080;
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    return [
      {
        id: 'web-viewport',
        label: 'Browser Viewport',
        width: w,
        height: h,
        scaleFactor: dpr,
        rotation: 0,
        primary: true,
        orientation: h > w ? 'portrait' : 'landscape',
        boundsX: 0,
        boundsY: 0,
        boundsWidth: w,
        boundsHeight: h
      }
    ];
  }

  private activeTrack(): Track | null {
    return this.spotifyTrack ?? this.manualTrack;
  }

  private async resolveAutoLyrics(track: Track | null): Promise<void> {
    if (!track || track.isAd || track.isEpisode) return;
    const artist = track.artists[0] ?? '';
    const key = `${artist}::${track.title}`;
    if (this.autoLyricsKey === key) return;
    this.autoLyricsKey = key;

    const doc = await fetchWebLyrics(artist, track.title, track.album, track.durationMs / 1000);
    if (this.autoLyricsKey !== key) return;
    this.autoLyricsDoc = doc;
    this.emitStage();
  }

  async selectManualSong(song: WebSongSearchResult): Promise<void> {
    this.manualTrack = toWebTrack(song, true, 0);
    this.sceneEpoch = Date.now();
    this.autoLyricsKey = '';
    this.autoLyricsDoc = null;
    this.emitStage();
    await this.resolveAutoLyrics(this.manualTrack);
  }

  toggleManualPlayback(): void {
    if (!this.manualTrack) return;
    const now = Date.now();
    if (this.manualTrack.isPlaying) {
      const elapsed = Math.max(0, now - this.manualTrack.updatedAt);
      this.manualTrack = {
        ...this.manualTrack,
        isPlaying: false,
        progressMs: Math.min(this.manualTrack.durationMs, this.manualTrack.progressMs + elapsed),
        updatedAt: now
      };
    } else {
      this.manualTrack = {
        ...this.manualTrack,
        isPlaying: true,
        updatedAt: now
      };
    }
    this.emitStage();
  }

  restartManualPlayback(): void {
    if (!this.manualTrack) return;
    this.manualTrack = {
      ...this.manualTrack,
      isPlaying: true,
      progressMs: 0,
      updatedAt: Date.now()
    };
    this.emitStage();
  }

  clearManualSong(): void {
    this.manualTrack = null;
    this.autoLyricsKey = '';
    this.autoLyricsDoc = null;
    this.emitStage();
  }

  private textDocument(): StageSnapshot['textDoc'] {
    if (this.settings.textSource === 'custom') {
      const doc = buildTextDocument('Your words', this.settings.customText, 'custom');
      return doc ? { ...doc } : null;
    }
    if (this.settings.textSource === 'imported') {
      if (!this.settings.rightsConfirmed) return null;
      const doc = buildTextDocument(this.settings.importedTextName, this.settings.importedText, 'imported');
      return doc ? { ...doc } : null;
    }
    return this.autoLyricsDoc;
  }

  snapshot(): StageSnapshot {
    const visual = VisualSettingsSchema.parse(this.settings);
    return StageSnapshotSchema.parse({
      role: 'preview',
      displayId: 'web-viewport',
      displayLabel: 'Browser Viewport',
      mode: this.settings.mode,
      layout: this.settings.displayLayout,
      epoch: this.epoch,
      sceneEpoch: this.sceneEpoch,
      visual,
      track: this.activeTrack(),
      spotifyConnected: this.spotify.getStatus().state === 'connected',
      demo: false,
      textDoc: this.textDocument()
    });
  }

  private emitStage(): void {
    const snap = this.snapshot();
    for (const cb of this.stageListeners) cb(snap);
  }

  private importLocalFile(): Promise<ImportedText | null> {
    return new Promise((resolve, reject) => {
      if (typeof document === 'undefined') {
        resolve(null);
        return;
      }
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.txt,.lrc,.md';
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) {
          resolve(null);
          return;
        }
        if (file.size > 200_000) {
          reject(new Error('That file is larger than 200 KB.'));
          return;
        }
        const content = await file.text();
        resolve({ name: file.name, content });
      };
      input.click();
    });
  }
}

let singleton: WebBridgeController | null = null;

export function getWebController(): WebBridgeController {
  if (!singleton) singleton = new WebBridgeController();
  return singleton;
}
