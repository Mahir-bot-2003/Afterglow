import { app } from 'electron';
import { buildTextDocument } from '../../src/shared/lyrics';
import type { LyricsDocument, Settings, StageRole, StageSnapshot, Track, VisualSettings } from '../../src/shared/schema';
import { StageSnapshotSchema, VisualSettingsSchema } from '../../src/shared/schema';
import type { SettingsStore } from '../settings/store';
import type { SpotifyService } from '../spotify/service';
import { MediaCacheStore } from '../media/cacheStore';
import { lookupCoverArt } from '../media/metadataClients';
import { fetchLrclibLyrics } from '../lyrics/lrclib';
import { toTrackModel, WindowsMediaService, type WindowsMediaTrack } from '../media/windowsMedia';

const DEMO_TRACK: Track = {
  id: 'preview-velvet-hours',
  title: 'Velvet Hours',
  artists: ['Nova Vale'],
  album: 'Night Studies',
  durationMs: 248_000,
  progressMs: 74_000,
  isPlaying: true,
  artworkUrl: null,
  url: null,
  deviceName: null,
  isAd: false,
  isEpisode: false,
  updatedAt: Date.now()
};

/**
 * Central, timestamp-based directorial state shared by every stage window.
 * Windows never keep their own scene clocks; they all derive the scene from
 * the epoch supplied here.
 */
export class StageState {
  private mode: Settings['mode'] = 'cinematic';
  private layout: Settings['displayLayout'] = 'extended';
  private visual: VisualSettings;
  private track: Track | null = null;
  private windowsTrack: Track | null = null;
  private autoLyricsDoc: LyricsDocument | null = null;
  private autoLyricsTrackKey = '';
  private spotifyConnected = false;
  private epoch = Date.now();
  private sceneEpoch = Date.now();
  private readonly demoEnabled = !app.isPackaged && process.env.AFTERGLOW_DEMO === '1';
  private readonly listeners = new Set<() => void>();
  private readonly mediaCache = new MediaCacheStore();
  private readonly windowsMedia = new WindowsMediaService();

  constructor(settingsStore: SettingsStore, private readonly spotify: SpotifyService) {
    const settings = settingsStore.get();
    this.mode = settings.mode;
    this.layout = settings.displayLayout;
    this.visual = VisualSettingsSchema.parse(settings);
    this.spotifyConnected = spotify.isConnected();
    this.track = spotify.getTrack();

    this.windowsMedia.onTrack((media) => void this.handleWindowsMedia(media));
    this.windowsMedia.setEnabled(settings.windowsMediaSync);

    settingsStore.onChange((next) => this.applySettings(next));
    spotify.onTrack((track) => this.setTrack(track));
    spotify.onStatus((status) => this.setConnected(status.state === 'connected'));
  }

  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    for (const listener of this.listeners) listener();
  }

  private applySettings(settings: Settings): void {
    const modeChanged = settings.mode !== this.mode;
    this.mode = settings.mode;
    this.layout = settings.displayLayout;
    this.visual = VisualSettingsSchema.parse(settings);
    this.windowsMedia.setEnabled(settings.windowsMediaSync);
    if (modeChanged) this.sceneEpoch = Date.now();
    this.emit();
  }

  private async handleWindowsMedia(media: WindowsMediaTrack | null): Promise<void> {
    if (!media) {
      if (this.windowsTrack !== null) {
        this.windowsTrack = null;
        this.emit();
      }
      return;
    }
    const baseTrack = toTrackModel(media, null);
    const prevKey = this.windowsTrack?.id;
    this.windowsTrack = baseTrack;
    if (prevKey !== baseTrack.id) {
      this.sceneEpoch = Date.now();
    }
    this.emit();

    const cover = await lookupCoverArt(media.artist, media.title, this.mediaCache);
    if (cover && this.windowsTrack?.id === baseTrack.id) {
      this.windowsTrack = { ...this.windowsTrack, artworkUrl: cover.artworkUrl };
      this.emit();
    }
    void this.resolveAutoLyrics(this.activeTrack());
  }

  private async resolveAutoLyrics(track: Track | null): Promise<void> {
    if (!track || track.isEpisode || track.isAd) return;
    const artist = track.artists[0] ?? '';
    const key = `${artist}::${track.title}`;
    if (this.autoLyricsTrackKey === key) return;
    this.autoLyricsTrackKey = key;

    const result = await fetchLrclibLyrics(artist, track.title, track.album, track.durationMs / 1000, this.mediaCache);
    if (this.autoLyricsTrackKey !== key) return;

    if (result.lines.length > 0 && (result.state === 'Timed' || result.state === 'NotTimed')) {
      this.autoLyricsDoc = {
        name: track.title,
        source: 'imported',
        synced: result.state === 'Timed',
        lines: result.lines.map((l) => ({ startMs: Math.round(l.startSeconds * 1000), endMs: null, text: l.text }))
      };
    } else {
      this.autoLyricsDoc = null;
    }
    this.emit();
  }

  beginSession(): void {
    const now = Date.now();
    this.epoch = now;
    this.sceneEpoch = now;
    this.emit();
  }

  setTrack(track: Track | null): void {
    const previous = this.track;
    this.track = track;
    const changed =
      !previous ||
      !track ||
      previous.id !== track.id ||
      previous.title !== track.title ||
      previous.isEpisode !== track.isEpisode;
    if (changed) this.sceneEpoch = Date.now();
    this.spotifyConnected = this.spotify.isConnected();
    void this.resolveAutoLyrics(this.activeTrack());
    this.emit();
  }

  setConnected(connected: boolean): void {
    if (this.spotifyConnected === connected) {
      this.emit();
      return;
    }
    this.spotifyConnected = connected;
    if (!connected) this.track = this.spotify.getTrack();
    this.emit();
  }

  private activeTrack(): Track | null {
    if (this.track) return this.track;
    if (this.windowsTrack) return this.windowsTrack;
    if (this.demoEnabled) return { ...DEMO_TRACK, updatedAt: Date.now() };
    return null;
  }

  private textDocument(): StageSnapshot['textDoc'] {
    const visual = this.visual;
    if (visual.textSource === 'custom') {
      const doc = buildTextDocument('Your words', visual.customText, 'custom');
      return doc ? { ...doc } : null;
    }
    if (visual.textSource === 'imported') {
      if (!visual.rightsConfirmed) return null;
      const doc = buildTextDocument(visual.importedTextName, visual.importedText, 'imported');
      return doc ? { ...doc } : null;
    }
    return this.autoLyricsDoc;
  }

  snapshot(role: StageRole, displayId: string | null, displayLabel: string | null): StageSnapshot {
    const track = this.activeTrack();
    const snapshot: StageSnapshot = {
      role,
      displayId,
      displayLabel,
      mode: this.mode,
      layout: this.layout,
      epoch: this.epoch,
      sceneEpoch: this.sceneEpoch,
      visual: this.visual,
      track,
      spotifyConnected: this.spotifyConnected,
      demo: this.demoEnabled && track?.id === DEMO_TRACK.id,
      textDoc: this.textDocument()
    };
    return StageSnapshotSchema.parse(snapshot);
  }

  isDemoRunning(): boolean {
    return this.demoEnabled && this.track === null;
  }
}
