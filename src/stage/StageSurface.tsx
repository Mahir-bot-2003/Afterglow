import { useMemo } from 'react';
import type { StageRole, StageSnapshot } from '../shared/schema';
import { THEMES, themeStyle } from '../themes/themes';
import { Atmosphere } from '../components/Atmosphere';
import { motionProfile } from '../engine/animation/motion';
import { useReducedMotionPreference } from '../hooks/useReducedMotionPreference';
import { useScene } from '../hooks/useScene';
import { CinematicScene } from './CinematicScene';
import { SceneController } from '../engine/typography/SceneController';
import { AmbientExperience } from './AmbientExperience';
import { ArtworkExperience } from './ArtworkExperience';
import { sceneOffset } from './sceneUtils';

type Props = {
  snapshot: StageSnapshot;
  role?: StageRole;
  preview?: boolean;
};

/**
 * The rendered experience. Used fullscreen by stage windows and scaled down
 * inside the dashboard preview via CSS container units.
 */
export function StageSurface({ snapshot, role, preview = false }: Props) {
  const actualRole = role ?? snapshot.role;
  const reducedPreference = useReducedMotionPreference();
  const reduced = reducedPreference || snapshot.visual.reducedMotion === 'on' || snapshot.visual.lowPower;
  const profile = useMemo(() => motionProfile(snapshot.visual, reduced), [snapshot.visual, reduced]);
  const offset = sceneOffset(snapshot, actualRole);
  const { scene, now } = useScene(snapshot.sceneEpoch, offset);
  const theme = THEMES[snapshot.visual.themeId];

  const scale =
    snapshot.visual.typographyScale *
    (actualRole === 'secondary' ? snapshot.visual.textScaleSecondary : snapshot.visual.textScalePrimary);

  const style = {
    ...themeStyle(theme),
    ['--type-scale' as string]: scale.toFixed(3),
    ['--safe' as string]: `${snapshot.visual.safeArea}`
  };

  const shared = { snapshot, role: actualRole, scene, now, profile };

  return (
    <div
      className={`stage-surface ${preview ? 'stage-surface--preview' : ''}`}
      style={style}
      data-mode={snapshot.mode}
      data-layout={snapshot.layout}
      data-role={actualRole}
      data-position={snapshot.visual.textPosition}
      data-reduced={reduced ? 'true' : 'false'}
    >
      {snapshot.mode === 'lyrics' ? (
        <div className="scene-shell" key={`${snapshot.mode}-${snapshot.layout}-${scene}-${actualRole}`} style={{ position: 'absolute', inset: 0, zIndex: 2 }}>
          <SceneController snapshot={snapshot} role={actualRole} />
        </div>
      ) : (
        <>
          <Atmosphere theme={theme} settings={snapshot.visual} className="stage-surface__atmosphere" />
          <div className="stage-surface__frame" aria-hidden="true">
            <span className="stage-surface__corner stage-surface__corner--tl" />
            <span className="stage-surface__corner stage-surface__corner--tr" />
            <span className="stage-surface__corner stage-surface__corner--bl" />
            <span className="stage-surface__corner stage-surface__corner--br" />
          </div>
          <div className={`stage-surface__safe align-${snapshot.visual.textPosition}`}>
            <div className="scene-shell" key={`${snapshot.mode}-${snapshot.layout}-${scene}-${actualRole}`}>
              {snapshot.mode === 'cinematic' ? <CinematicScene {...shared} /> : null}
              {snapshot.mode === 'ambient' ? <AmbientExperience {...shared} /> : null}
              {snapshot.mode === 'artwork' ? <ArtworkExperience {...shared} /> : null}
            </div>
          </div>
        </>
      )}
      <div className="stage-surface__letterbox stage-surface__letterbox--top" aria-hidden="true" />
      <div className="stage-surface__letterbox stage-surface__letterbox--bottom" aria-hidden="true" />
    </div>
  );
}
