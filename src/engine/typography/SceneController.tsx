import { useEffect, useMemo, useState } from 'react';
import type { StageRole, StageSnapshot } from '../../shared/schema';
import { THEMES, type Theme } from '../../themes/themes';
import { useReducedMotionPreference } from '../../hooks/useReducedMotionPreference';
import { useArtworkPalette } from '../../hooks/useArtworkPalette';
import { buildTimelineFromText } from '../timeline/TextTimeline';
import { AmbientBackground } from '../atmosphere/AmbientBackground';
import { TypographyEngine } from './TypographyEngine';
import { SyncedLyricsRenderer } from '../lyrics/SyncedLyricsRenderer';
import { sharedSynchronizer, type TimelineSyncState } from '../sync/DisplaySynchronizer';

type Props = {
  snapshot: StageSnapshot;
  role: StageRole;
};

/**
 * Coordinates the AmbientBackground, TypographyEngine, Editorial Lyric Flow,
 * and DisplaySynchronizer into a unified cinematic kinetic typography scene.
 */
export function SceneController({ snapshot, role }: Props) {
  const visual = snapshot.visual;
  const baseTheme = THEMES[visual.themeId] ?? THEMES.ember;
  const artworkUrl = snapshot.track?.artworkUrl ?? null;
  const palette = useArtworkPalette(visual.adaptiveTheme ? artworkUrl : null);

  const theme: Theme = useMemo(() => {
    if (!visual.adaptiveTheme || palette.colors.length === 0) return baseTheme;
    const [c0, c1 = c0, c2 = c0] = palette.colors;
    return {
      ...baseTheme,
      accent: c0,
      accent2: c1,
      highlight: c2,
      atmosphere: [c0, c1, baseTheme.deep, c2, baseTheme.background]
    };
  }, [baseTheme, visual.adaptiveTheme, palette.colors]);
  const reducedPref = useReducedMotionPreference();
  const reducedMotion = reducedPref || visual.reducedMotion === 'on';

  const [syncState, setSyncState] = useState<TimelineSyncState>(() => sharedSynchronizer.getState());
  const [activeLineIdx, setActiveLineIdx] = useState(0);

  useEffect(() => {
    return sharedSynchronizer.subscribe(setSyncState);
  }, []);

  useEffect(() => {
    sharedSynchronizer.setSpeed(visual.animationSpeed);
  }, [visual.animationSpeed]);

  const sourceLines = useMemo(() => {
    if (snapshot.textDoc && snapshot.textDoc.lines.length > 0) {
      return snapshot.textDoc.lines.map((l) => l.text).filter(Boolean);
    }
    const fallback = [
      'His yeah',
      'feel the afterglow',
      'slowly into focus',
      'burn in the dark',
      'every word remains'
    ];
    if (snapshot.track?.title) {
      return [snapshot.track.title, snapshot.track.artists.join(' '), ...fallback].filter(Boolean);
    }
    return fallback;
  }, [snapshot.textDoc, snapshot.track]);

  const sourceText = useMemo(() => sourceLines.join('\n'), [sourceLines]);
  const timeline = useMemo(() => buildTimelineFromText(sourceText), [sourceText]);

  // Track which line is currently active so the editorial lyric strip stays in sync
  useEffect(() => {
    if (sourceLines.length === 0) return;
    let rafId = 0;

    const tick = () => {
      const now = Date.now();
      const rawElapsed = syncState.isPlaying ? (now - syncState.startedAt) * syncState.speed : syncState.pausedAt;
      const timeMs =
        timeline.totalDuration > 0
          ? ((rawElapsed % timeline.totalDuration) + timeline.totalDuration) % timeline.totalDuration
          : 0;
      const ratio = timeline.totalDuration > 0 ? timeMs / timeline.totalDuration : 0;
      const nextIdx = Math.min(sourceLines.length - 1, Math.floor(ratio * sourceLines.length));
      setActiveLineIdx((prev) => (prev === nextIdx ? prev : nextIdx));
      if (syncState.isPlaying) {
        rafId = requestAnimationFrame(tick);
      }
    };

    tick();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [sourceLines.length, syncState.isPlaying, syncState.startedAt, syncState.pausedAt, syncState.speed, timeline.totalDuration]);

  const roleScale = role === 'secondary' ? visual.textScaleSecondary : visual.textScalePrimary;
  const textScale = visual.typographyScale * roleScale;

  const prevLine = activeLineIdx > 0 ? sourceLines[activeLineIdx - 1] : '';
  const currentLine = sourceLines[activeLineIdx] ?? '';
  const nextLine = activeLineIdx < sourceLines.length - 1 ? sourceLines[activeLineIdx + 1] : '';

  const isSyncedLyrics = Boolean(snapshot.textDoc?.synced && snapshot.textDoc.lines.length > 0);

  return (
    <div
      className="scene-controller"
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        background: theme.background || '#030202'
      }}
    >
      <AmbientBackground theme={theme} settings={visual} reducedMotion={reducedMotion} />

      {/* Cinematic Album Cover Backdrop behind the lyrics */}
      {artworkUrl && visual.showArtwork ? (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: '-6%',
            backgroundImage: `url(${artworkUrl})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            filter: `blur(${Math.round(28 + visual.blur * 30)}px) saturate(1.25) brightness(0.42)`,
            opacity: 0.58,
            transform: 'scale(1.08)',
            transition: 'background-image 0.8s ease, opacity 0.8s ease',
            pointerEvents: 'none',
            zIndex: 1
          }}
        />
      ) : null}

      {/* Contrast vignette over cover backdrop so lyrics stay razor-sharp */}
      {artworkUrl && visual.showArtwork ? (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            background: 'radial-gradient(circle at 50% 48%, rgba(0,0,0,0.22) 20%, rgba(0,0,0,0.72) 100%)',
            pointerEvents: 'none',
            zIndex: 2
          }}
        />
      ) : null}

      {isSyncedLyrics ? (
        <SyncedLyricsRenderer snapshot={snapshot} theme={theme} style={visual.lyricStyle} role={role} />
      ) : (
        <>
          {/* Hero Kinetic Typography Layer */}
          <div style={{ position: 'absolute', inset: '0 0 24% 0' }}>
            <TypographyEngine
              segments={timeline.segments}
              totalDuration={timeline.totalDuration}
              role={role}
              isPlaying={syncState.isPlaying}
              startedAt={syncState.startedAt}
              pausedAt={syncState.pausedAt}
              speed={syncState.speed}
              textScale={textScale}
              blurMultiplier={0.5 + visual.blur}
              reducedMotion={reducedMotion}
              loop
            />
          </div>

          {/* Cinematic Editorial Lyric Context Strip */}
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: '6cqw',
              right: '6cqw',
              bottom: '5.5cqh',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.1cqh',
              alignItems: visual.textPosition === 'center' ? 'center' : visual.textPosition === 'right' ? 'flex-end' : 'flex-start',
              textAlign: visual.textPosition,
              pointerEvents: 'none',
              zIndex: 4
            }}
          >
            {prevLine ? (
              <div
                style={{
                  fontFamily: "'Sora', 'Inter', system-ui, sans-serif",
                  fontSize: 'clamp(12px, 2.3cqmin, 24px)',
                  fontWeight: 600,
                  color: theme.muted,
                  opacity: 0.36,
                  filter: 'blur(0.6px)',
                  transition: 'all 0.5s ease'
                }}
              >
                {prevLine}
              </div>
            ) : null}

            {currentLine ? (
              <div
                style={{
                  fontFamily: "'Sora', 'Inter', system-ui, sans-serif",
                  fontSize: 'clamp(15px, 3.2cqmin, 34px)',
                  fontWeight: 700,
                  color: theme.ink,
                  textDecoration: 'underline',
                  textDecorationColor: theme.accent,
                  textUnderlineOffset: '0.22em',
                  textDecorationThickness: '2px',
                  textShadow: `0 4px 24px ${theme.deep}`,
                  transition: 'all 0.45s ease'
                }}
              >
                {currentLine}
              </div>
            ) : null}

            {nextLine ? (
              <div
                style={{
                  fontFamily: "'Sora', 'Inter', system-ui, sans-serif",
                  fontSize: 'clamp(12px, 2.3cqmin, 24px)',
                  fontWeight: 600,
                  color: theme.muted,
                  opacity: 0.5,
                  transition: 'all 0.5s ease'
                }}
              >
                {nextLine}
              </div>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}
