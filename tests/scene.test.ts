import { describe, expect, it } from 'vitest';
import {
  SCENE_COUNT,
  SCENE_LENGTH_MS,
  sceneIndexAt,
  sceneLabelFor,
  sceneProgressAt,
  trackIdentity
} from '../src/shared/scene';
import type { Track } from '../src/shared/schema';

const track: Track = {
  id: 'track-1',
  title: 'Velvet Hours',
  artists: ['Nova Vale'],
  album: 'Night Studies',
  durationMs: 240_000,
  progressMs: 0,
  isPlaying: true,
  artworkUrl: null,
  url: null,
  deviceName: null,
  isAd: false,
  isEpisode: false,
  updatedAt: 0
};

describe('scene clock', () => {
  const epoch = 1_000_000;

  it('derives the same scene from a shared timestamp', () => {
    expect(sceneIndexAt(epoch, epoch + 500)).toBe(0);
    expect(sceneIndexAt(epoch, epoch + SCENE_LENGTH_MS + 500)).toBe(1);
    expect(sceneIndexAt(epoch, epoch + SCENE_LENGTH_MS * SCENE_COUNT + 5)).toBe(0);
  });

  it('supports staggered scenes for independent displays', () => {
    expect(sceneIndexAt(epoch, epoch + 2_000, 2)).toBe(2);
    expect(sceneIndexAt(epoch, epoch + SCENE_LENGTH_MS * 3, 2)).toBe(1);
    expect(sceneIndexAt(epoch, epoch + 2_000, -3)).toBe(SCENE_COUNT - 3);
  });

  it('never returns a negative scene for clocks before the epoch', () => {
    expect(sceneIndexAt(epoch + 5_000, epoch, 0)).toBe(0);
    expect(sceneIndexAt(epoch + 5_000, epoch - 1_000, -1)).toBe(SCENE_COUNT - 1);
  });

  it('reports normalized progress inside a scene', () => {
    expect(sceneProgressAt(epoch, epoch)).toBe(0);
    expect(sceneProgressAt(epoch, epoch + SCENE_LENGTH_MS / 2)).toBeCloseTo(0.5, 6);
    expect(sceneProgressAt(epoch, epoch + SCENE_LENGTH_MS * 2.25)).toBeCloseTo(0.25, 6);
    expect(sceneProgressAt(epoch, epoch - 100)).toBe(0);
  });

  it('describes scenes for connected and idle playback', () => {
    expect(sceneLabelFor('cinematic', 0, track).kind).toBe('title');
    expect(sceneLabelFor('cinematic', 1, track).kind).toBe('artist');
    expect(sceneLabelFor('cinematic', 2, track).kind).toBe('verse');
    expect(sceneLabelFor('cinematic', 3, track).kind).toBe('clock');
    expect(sceneLabelFor('lyrics', 2, track).kind).toBe('verse');
    expect(sceneLabelFor('cinematic', 0, null).kind).toBe('clock');
    expect(sceneLabelFor('cinematic', 2, null).kind).toBe('verse');
  });

  it('resets identity when the item type changes', () => {
    expect(trackIdentity(track)).toBe('track-1:track');
    expect(trackIdentity({ ...track, isEpisode: true })).toBe('track-1:episode');
    expect(trackIdentity(null)).toBe('none');
  });
});
