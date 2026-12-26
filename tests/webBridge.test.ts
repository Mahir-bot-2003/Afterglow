import { describe, expect, it } from 'vitest';
import { getBridge, isDesktop } from '../src/services/bridge';
import { getWebController } from '../src/services/web/webBridge';

describe('Web Bridge & Deployment Readiness', () => {
  it('falls back to the browser bridge when window.afterglow is absent', async () => {
    expect(isDesktop()).toBe(false);
    const bridge = getBridge();
    expect(bridge).not.toBeNull();
    expect(bridge?.env.platform).toBe('web');

    const settings = await bridge!.settings.get();
    expect(settings.themeId).toBeDefined();

    const updated = await bridge!.settings.update({ themeId: 'aurora' });
    expect(updated.themeId).toBe('aurora');
  });

  it('produces a valid StageSnapshot and supports manual song clock', async () => {
    const controller = getWebController();
    await controller.selectManualSong({
      id: 'itunes:123',
      title: 'Blinding Lights',
      artist: 'The Weeknd',
      album: 'After Hours',
      durationMs: 200_000,
      artworkUrl: null
    });

    const snap = controller.snapshot();
    expect(snap.track?.title).toBe('Blinding Lights');
    expect(snap.track?.isPlaying).toBe(true);

    controller.toggleManualPlayback();
    expect(controller.snapshot().track?.isPlaying).toBe(false);

    controller.restartManualPlayback();
    expect(controller.snapshot().track?.isPlaying).toBe(true);
    expect(controller.snapshot().track?.progressMs).toBe(0);

    controller.clearManualSong();
  });
});
