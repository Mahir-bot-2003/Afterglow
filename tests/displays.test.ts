import { describe, expect, it } from 'vitest';
import { displayLabel, resolveStageDisplays, safeAreaPixels } from '../src/shared/displays';
import type { DisplayInfo } from '../src/shared/schema';

const primary: DisplayInfo = {
  id: 'primary',
  label: 'Primary',
  width: 2560,
  height: 1440,
  scaleFactor: 1.5,
  rotation: 0,
  primary: true,
  orientation: 'landscape',
  boundsX: 0,
  boundsY: 0,
  boundsWidth: 1707,
  boundsHeight: 960
};

const portrait: DisplayInfo = {
  id: 'portrait',
  label: 'Portrait',
  width: 1440,
  height: 2560,
  scaleFactor: 1.5,
  rotation: 90,
  primary: false,
  orientation: 'portrait',
  boundsX: 1707,
  boundsY: 0,
  boundsWidth: 960,
  boundsHeight: 1707
};

describe('display resolution', () => {
  it('uses the system primary by default and a distinct companion display', () => {
    const result = resolveStageDisplays([primary, portrait], {});
    expect(result.primary?.id).toBe('primary');
    expect(result.secondary?.id).toBe('portrait');
  });

  it('honours explicit primary and secondary assignments', () => {
    const result = resolveStageDisplays([primary, portrait], {
      primaryDisplayId: 'portrait',
      secondaryDisplayId: 'primary'
    });
    expect(result.primary?.id).toBe('portrait');
    expect(result.secondary?.id).toBe('primary');
  });

  it('never assigns the same display twice', () => {
    const result = resolveStageDisplays([primary, portrait], {
      primaryDisplayId: 'primary',
      secondaryDisplayId: 'primary'
    });
    expect(result.primary?.id).toBe('primary');
    expect(result.secondary?.id).toBe('portrait');
  });

  it('returns no secondary when disabled or when only one display exists', () => {
    expect(resolveStageDisplays([primary, portrait], { secondaryEnabled: false }).secondary).toBeNull();
    expect(resolveStageDisplays([primary], {}).secondary).toBeNull();
  });

  it('falls back safely when explicit ids disappear after unplugging', () => {
    const result = resolveStageDisplays([primary], {
      primaryDisplayId: 'missing',
      secondaryDisplayId: 'missing-too'
    });
    expect(result.primary?.id).toBe('primary');
    expect(result.secondary).toBeNull();
  });

  it('handles no displays', () => {
    expect(resolveStageDisplays([], {})).toEqual({ primary: null, secondary: null });
  });
});

describe('display helpers', () => {
  it('labels displays with resolution and primary status', () => {
    expect(displayLabel(primary, 0)).toContain('2560 × 1440');
    expect(displayLabel(primary, 0)).toContain('PRIMARY');
    expect(displayLabel(portrait, 1)).not.toContain('PRIMARY');
  });

  it('converts calibration percent into pixels and clamps it', () => {
    expect(safeAreaPixels(4, 1920)).toBe(77);
    expect(safeAreaPixels(-10, 1920)).toBe(0);
    expect(safeAreaPixels(99, 1920)).toBe(230);
  });
});
