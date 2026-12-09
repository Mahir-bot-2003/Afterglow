import { useCallback, useEffect } from 'react';
import { useStageStore } from '../stores/stageStore';
import { useSpotifyStore } from '../stores/spotifyStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useStageHud } from '../hooks/useStageHud';
import { useNow } from '../hooks/useNow';
import { sceneIndexAt, sceneProgressAt } from '../shared/scene';
import type { ExperienceMode } from '../shared/schema';
import { getBridge } from '../services/bridge';
import { StageSurface } from './StageSurface';
import { StageHud } from './StageHud';
import { Icon } from '../components/Icon';
import { sceneOffset } from './sceneUtils';

const MODE_KEYS: Record<string, ExperienceMode> = {
  '1': 'cinematic',
  '2': 'lyrics',
  '3': 'ambient',
  '4': 'artwork'
};

export function StagePage() {
  const snapshot = useStageStore((state) => state.snapshot);
  const initialize = useStageStore((state) => state.initialize);
  const actionBusy = useSpotifyStore((state) => state.actionBusy);
  const { visible } = useStageHud(Boolean(snapshot));
  const now = useNow(750);
  const bridge = getBridge();

  useEffect(() => {
    void initialize();
  }, [initialize]);

  const exit = useCallback(() => {
    void getBridge()?.stage.close();
  }, []);

  const control = useCallback((action: 'play' | 'pause' | 'next' | 'previous') => {
    void useSpotifyStore.getState().control({ action });
  }, []);

  const switchMode = useCallback((mode: ExperienceMode) => {
    void useSettingsStore.getState().update({ mode });
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        exit();
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const mode = MODE_KEYS[event.key];
      if (mode) {
        event.preventDefault();
        switchMode(mode);
        return;
      }
      if (event.key === ' ') {
        event.preventDefault();
        const track = useStageStore.getState().snapshot?.track;
        control(track?.isPlaying ? 'pause' : 'play');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [exit, switchMode, control]);

  useEffect(() => {
    if (!bridge) return;
    return bridge.window.onFullscreenChanged(() => {
      /* stage windows reconcile fullscreen on the main process */
    });
  }, [bridge]);

  if (!snapshot) {
    return (
      <div className="stage-boot">
        <div className="stage-boot__mark">
          <Icon name="sparkle" size={20} />
          <span>AFTERGLOW</span>
        </div>
        <p>Preparing the room…</p>
      </div>
    );
  }

  const scene = sceneIndexAt(snapshot.sceneEpoch, now, sceneOffset(snapshot, snapshot.role));
  const progress = sceneProgressAt(snapshot.sceneEpoch, now);

  return (
    <div
      className={`stage-page ${visible ? 'stage-page--awake' : 'stage-page--idle'}`}
      onDoubleClick={exit}
    >
      <StageSurface snapshot={snapshot} />
      <StageHud
        snapshot={snapshot}
        visible={visible}
        scene={scene}
        progress={progress}
        busy={Boolean(actionBusy)}
        onExit={exit}
        onMode={switchMode}
        onControl={control}
      />
      <div className="stage-vignette" aria-hidden="true" />
    </div>
  );
}
