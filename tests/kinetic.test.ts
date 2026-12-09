import { describe, expect, it } from 'vitest';
import { ANIMATION_PRESETS, type AnimationPresetId } from '../src/engine/animation/AnimationPresets';
import { buildTimelineFromText, evaluateSegmentAtTime } from '../src/engine/timeline/TextTimeline';
import { computeLightOrbs } from '../src/engine/atmosphere/LightingEngine';
import { DisplaySynchronizer } from '../src/engine/sync/DisplaySynchronizer';
import { THEMES } from '../src/themes/themes';

describe('Kinetic Typography Engine', () => {
  it('builds overlapping segments with varied emphasis from text', () => {
    const { segments, totalDuration } = buildTimelineFromText('His yeah\nfeel the afterglow');
    expect(segments.length).toBe(5);
    expect(totalDuration).toBeGreaterThan(3000);
    expect(segments.some((s) => s.emphasis === 'hero')).toBe(true);
    expect(segments.some((s) => s.emphasis === 'context')).toBe(true);
  });

  it('evaluates all 6 animation presets deterministically', () => {
    const presets = Object.keys(ANIMATION_PRESETS) as AnimationPresetId[];
    for (const preset of presets) {
      const cfg = ANIMATION_PRESETS[preset];
      const seg = {
        id: `test-${preset}`,
        text: 'yeah',
        startTime: 0,
        duration: 2000,
        position: { x: 0, y: 0 },
        fontSize: 16,
        fontWeight: 800,
        preset,
        entryDuration: cfg.entryDuration,
        exitDuration: cfg.exitDuration,
        blurAmount: cfg.blurAmount,
        scaleRange: cfg.scaleRange,
        opacityRange: cfg.opacityRange,
        emphasis: 'hero' as const
      };

      const startEval = evaluateSegmentAtTime(seg, 10, false);
      const midEval = evaluateSegmentAtTime(seg, 1000, false);
      const afterEval = evaluateSegmentAtTime(seg, 2500, false);

      expect(startEval.active).toBe(true);
      expect(midEval.active).toBe(true);
      expect(midEval.blur).toBeLessThan(0.01);
      expect(afterEval.active).toBe(false);
    }
  });

  it('computes warm light orbs for the cinematic background', () => {
    const orbs = computeLightOrbs(THEMES.ember, 1.5, {
      glowIntensity: 0.7,
      backgroundIntensity: 0.8,
      blur: 0.5,
      speed: 1,
      reducedMotion: false,
      lowPower: false
    });
    expect(orbs).toHaveLength(3);
    expect(orbs[0].alpha).toBeGreaterThan(0);
  });

  it('synchronizes timeline play, pause, seek, and restart', () => {
    const sync = new DisplaySynchronizer();
    sync.pause();
    expect(sync.getState().isPlaying).toBe(false);
    sync.seek(1200);
    expect(sync.getState().pausedAt).toBe(1200);
    sync.play();
    expect(sync.getState().isPlaying).toBe(true);
    sync.restart();
    expect(sync.getState().pausedAt).toBe(0);
    sync.destroy();
  });
});
