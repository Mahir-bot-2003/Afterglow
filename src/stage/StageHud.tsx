import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import type { ExperienceMode, StageSnapshot } from '../shared/schema';
import { Icon, type IconName } from '../components/Icon';
import { useNow } from '../hooks/useNow';
import { formatClock } from '../shared/scene';
import { sharedSynchronizer } from '../engine/sync/DisplaySynchronizer';

type Props = {
  snapshot: StageSnapshot;
  visible: boolean;
  scene: number;
  progress: number;
  busy: boolean;
  onExit: () => void;
  onMode: (mode: ExperienceMode) => void;
  onControl: (action: 'play' | 'pause' | 'next' | 'previous') => void;
};

const MODES: { id: ExperienceMode; label: string; icon: IconName }[] = [
  { id: 'cinematic', label: 'Cinematic', icon: 'cinematic' },
  { id: 'lyrics', label: 'Text', icon: 'lyrics' },
  { id: 'ambient', label: 'Ambient', icon: 'ambient' },
  { id: 'artwork', label: 'Artwork', icon: 'artwork' }
];

export function StageHud({ snapshot, visible, scene, progress, busy, onExit, onMode, onControl }: Props) {
  const now = useNow(1000);
  const track = snapshot.track;
  const clock = formatClock(new Date(now), snapshot.visual.clock24h);
  const roleLabel =
    snapshot.role === 'secondary' ? 'SECONDARY CANVAS' : snapshot.role === 'primary' ? 'PRIMARY CANVAS' : 'LIVE PREVIEW';
  const transportEnabled = snapshot.spotifyConnected && !snapshot.demo;
  const [kineticPlaying, setKineticPlaying] = useState(() => sharedSynchronizer.getState().isPlaying);

  useEffect(() => {
    return sharedSynchronizer.subscribe((state) => setKineticPlaying(state.isPlaying));
  }, []);

  const isKinetic = snapshot.mode === 'lyrics';

  return (
    <motion.div
      className={`stage-hud ${visible ? 'stage-hud--visible' : ''}`}
      initial={false}
      animate={{ opacity: visible ? 1 : 0, y: visible ? 0 : 8 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      aria-hidden={!visible}
    >
      <div className="stage-hud__top">
        <div className="stage-hud__identity">
          <span className="stage-hud__brand">AFTERGLOW</span>
          <span className="stage-hud__dot" />
          <span className="stage-hud__role">{roleLabel}</span>
          {snapshot.demo ? <span className="stage-hud__preview">PREVIEW DATA</span> : null}
        </div>
        <div className="stage-hud__meta">
          {snapshot.displayLabel ? <span className="stage-hud__display">{snapshot.displayLabel}</span> : null}
          <span className={`stage-hud__sync ${snapshot.spotifyConnected ? 'is-live' : ''}`}>
            <span className="stage-hud__sync-dot" />
            {snapshot.demo ? 'SAMPLE SESSION' : snapshot.spotifyConnected ? 'SPOTIFY LIVE' : 'OFFLINE'}
          </span>
          <span className="stage-hud__clock">
            {clock.time}
            <span>{clock.seconds}</span>
          </span>
        </div>
      </div>

      <div className="stage-hud__bottom">
        <div className="stage-hud__modes" role="group" aria-label="Experience mode">
          {MODES.map((mode) => (
            <button
              key={mode.id}
              type="button"
              className={`stage-hud__mode ${snapshot.mode === mode.id ? 'is-active' : ''}`}
              onClick={() => onMode(mode.id)}
              aria-pressed={snapshot.mode === mode.id}
              title={`${mode.label} mode`}
            >
              <Icon name={mode.icon} size={15} />
              <span>{mode.label}</span>
            </button>
          ))}
        </div>

        <div className="stage-hud__transport">
          <button
            type="button"
            className="stage-hud__transport-button"
            onClick={() => (isKinetic ? sharedSynchronizer.restart() : onControl('previous'))}
            disabled={!isKinetic && (!transportEnabled || busy)}
            aria-label={isKinetic ? 'Restart kinetic timeline' : 'Previous track'}
          >
            <Icon name="previous" size={15} />
          </button>
          <button
            type="button"
            className="stage-hud__transport-button stage-hud__transport-button--main"
            onClick={() => {
              if (isKinetic) {
                if (kineticPlaying) sharedSynchronizer.pause();
                else sharedSynchronizer.play();
              } else {
                onControl(track?.isPlaying ? 'pause' : 'play');
              }
            }}
            disabled={!isKinetic && (!transportEnabled || busy)}
            aria-label={isKinetic ? (kineticPlaying ? 'Pause' : 'Play') : track?.isPlaying ? 'Pause' : 'Play'}
          >
            <Icon name={isKinetic ? (kineticPlaying ? 'pause' : 'play') : track?.isPlaying ? 'pause' : 'play'} size={16} />
          </button>
          <button
            type="button"
            className="stage-hud__transport-button"
            onClick={() => onControl('next')}
            disabled={!transportEnabled || busy}
            aria-label="Next track"
          >
            <Icon name="next" size={15} />
          </button>
          <div className="stage-hud__track">
            <span className="stage-hud__track-title">{track ? track.title : 'Waiting for music'}</span>
            <span className="stage-hud__track-artist">
              {track ? track.artists.join(' / ') : 'Connect Spotify in the dashboard'}
            </span>
          </div>
        </div>

        <div className="stage-hud__actions">
          <span className="stage-hud__scene">
            {snapshot.mode === 'cinematic'
              ? `SCENE ${String(scene + 1).padStart(2, '0')} / 04`
              : snapshot.mode === 'lyrics'
                ? 'TEXT EXPERIENCE'
                : snapshot.mode === 'ambient'
                  ? 'AMBIENT ROOM'
                  : 'ARTWORK STUDY'}
          </span>
          <button type="button" className="stage-hud__exit" onClick={onExit}>
            <Icon name="close" size={13} />
            <span>Exit</span>
            <kbd>Esc</kbd>
          </button>
        </div>
      </div>

      <div className="stage-hud__progress" aria-hidden="true">
        <span style={{ transform: `scaleX(${Math.min(1, Math.max(0, progress))})` }} />
      </div>

      <div className="stage-hud__hint">Move to reveal controls · Esc to exit</div>
    </motion.div>
  );
}
