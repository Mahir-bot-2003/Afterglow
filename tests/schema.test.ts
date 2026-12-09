import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  SettingsPatchSchema,
  SettingsSchema,
  StageSnapshotSchema,
  TrackSchema,
  VisualSettingsSchema,
  redirectUri
} from '../src/shared/schema';

describe('settings schema', () => {
  it('provides complete, validated defaults', () => {
    expect(DEFAULT_SETTINGS.version).toBe(1);
    expect(DEFAULT_SETTINGS.themeId).toBe('ember');
    expect(DEFAULT_SETTINGS.mode).toBe('cinematic');
    expect(DEFAULT_SETTINGS.displayLayout).toBe('extended');
    expect(DEFAULT_SETTINGS.reducedMotion).toBe('system');
    expect(DEFAULT_SETTINGS.rightsConfirmed).toBe(false);
  });

  it('rejects invalid enum values and out-of-range numbers', () => {
    expect(SettingsSchema.safeParse({ mode: 'karaoke' }).success).toBe(false);
    expect(SettingsSchema.safeParse({ backgroundIntensity: 2 }).success).toBe(false);
    expect(SettingsSchema.safeParse({ animationSpeed: 0.1 }).success).toBe(false);
    expect(SettingsSchema.safeParse({ spotifyRedirectPort: 80 }).success).toBe(false);
  });

  it('accepts a partial patch without filling unrelated defaults', () => {
    const patch = SettingsPatchSchema.parse({ themeId: 'midnight' });
    expect(patch).toEqual({ themeId: 'midnight' });
  });

  it('keeps only known keys and clamps nothing silently', () => {
    const parsed = SettingsSchema.parse({ themeId: 'violet', unknownKey: 'ignored' });
    expect(parsed.themeId).toBe('violet');
    expect('unknownKey' in parsed).toBe(false);
  });

  it('derives a stage visual subset from full settings', () => {
    const visual = VisualSettingsSchema.parse({ ...DEFAULT_SETTINGS, mode: 'ambient' });
    expect(visual.mode).toBe('ambient');
    expect('spotifyClientId' in visual).toBe(false);
  });
});

describe('transport schemas', () => {
  it('validates Spotify tracks', () => {
    const track = TrackSchema.parse({
      id: 'id',
      title: 'Title',
      artists: ['Artist'],
      album: 'Album',
      durationMs: 1000,
      progressMs: 0,
      isPlaying: false,
      artworkUrl: null,
      url: null,
      deviceName: null,
      updatedAt: 1
    });
    expect(track.isAd).toBe(false);
    expect(track.isEpisode).toBe(false);
  });

  it('validates stage snapshots including a null track', () => {
    const snapshot = StageSnapshotSchema.parse({
      role: 'primary',
      displayId: null,
      displayLabel: null,
      mode: 'cinematic',
      layout: 'mirrored',
      epoch: 1,
      sceneEpoch: 2,
      visual: VisualSettingsSchema.parse(DEFAULT_SETTINGS),
      track: null,
      spotifyConnected: false,
      demo: false,
      textDoc: null
    });
    expect(snapshot.role).toBe('primary');
    expect(snapshot.track).toBeNull();
  });
});

describe('redirect uri', () => {
  it('uses the loopback IP form Spotify requires', () => {
    expect(redirectUri()).toBe('http://127.0.0.1:8888/callback');
    expect(redirectUri(9123)).toBe('http://127.0.0.1:9123/callback');
  });
});
