import { useEffect, useMemo, useState } from 'react';
import type { LyricStyle, StageRole, StageSnapshot, Track } from '../../shared/schema';
import type { Theme } from '../../themes/themes';
import { computeLyricSyncFrame } from './LyricSyncEngine';

type Props = {
  snapshot: StageSnapshot;
  theme: Theme;
  style: LyricStyle;
  role: StageRole;
};

/**
 * 60fps interpolated playback position using requestAnimationFrame.
 */
function useSmoothTrackPosition(track: Track | null): number {
  const [pos, setPos] = useState(() => track?.progressMs ?? 0);

  useEffect(() => {
    if (!track) {
      setPos(0);
      return;
    }
    if (!track.isPlaying) {
      setPos(track.progressMs);
      return;
    }

    let rafId = 0;
    const tick = () => {
      const elapsed = Math.max(0, Date.now() - track.updatedAt);
      setPos(Math.min(track.durationMs, track.progressMs + elapsed));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [track?.id, track?.isPlaying, track?.progressMs, track?.updatedAt, track?.durationMs]);

  return pos;
}

/**
 * 60fps Multi-style synced lyrics renderer supporting 10 typography modes:
 * Minimal, Glow, Aura, BeatPulse, Karaoke, Vinyl, GradientText,
 * WordConnect (single-word 1-to-1), TypewriterBlur, and SplitDuet.
 */
export function SyncedLyricsRenderer({ snapshot, theme, style, role }: Props) {
  const doc = snapshot.textDoc;
  const track = snapshot.track;
  const positionMs = useSmoothTrackPosition(track);

  const lines = doc?.lines ?? [];
  const sync = useMemo(() => computeLyricSyncFrame(lines, positionMs), [lines, positionMs]);

  if (!doc || lines.length === 0) {
    return null;
  }

  const activeIdx = Math.max(0, sync.activeIndex);
  const activeLine = lines[activeIdx];
  const visibleStart = Math.max(0, activeIdx - 2);
  const visibleEnd = Math.min(lines.length, activeIdx + 3);
  const visibleLines = lines.slice(visibleStart, visibleEnd);

  const pulseScale = style === 'beat-pulse' ? 1 + Math.sin(sync.beatProgress * Math.PI) * 0.045 : 1;
  const align = snapshot.visual.textPosition;
  const textAlign = align === 'center' ? 'center' : align === 'right' ? 'right' : 'left';
  const alignItems = align === 'center' ? 'center' : align === 'right' ? 'flex-end' : 'flex-start';

  // Single-word 1-to-1 connecting mode
  const activeWords = activeLine.text.split(/\s+/).filter(Boolean);
  const wordIdx = Math.min(activeWords.length - 1, Math.floor(sync.positionInLine * activeWords.length));
  const wordProgress = (sync.positionInLine * activeWords.length) % 1;
  const prevWord = wordIdx > 0 ? activeWords[wordIdx - 1] : '';
  const currentWord = activeWords[wordIdx] ?? '';
  const nextWord = wordIdx < activeWords.length - 1 ? activeWords[wordIdx + 1] : '';

  return (
    <div
      className={`synced-lyrics synced-lyrics--${style} synced-lyrics--${role}`}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: style === 'word-connect' || style === 'focus-sweep' || style === 'horizon-slide' || style === 'prism-bloom' ? 'center' : alignItems,
        padding: '7cqh 7cqw',
        gap: '2.2cqh',
        textAlign: style === 'word-connect' || style === 'focus-sweep' || style === 'horizon-slide' || style === 'prism-bloom' ? 'center' : textAlign,
        zIndex: 5,
        overflow: 'hidden'
      }}
    >
      {/* Minimal aesthetic track header */}
      {track && snapshot.visual.showTrackInfo ? (
        <div
          style={{
            position: 'absolute',
            top: '4.5cqh',
            left: '6cqw',
            right: '6cqw',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            opacity: 0.72,
            pointerEvents: 'none'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.4cqw' }}>
            {track.artworkUrl ? (
              <img
                src={track.artworkUrl}
                alt=""
                style={{
                  width: '4.2cqmin',
                  height: '4.2cqmin',
                  borderRadius: '6px',
                  objectFit: 'cover',
                  boxShadow: `0 4px 16px ${theme.deep}`
                }}
              />
            ) : null}
            <div style={{ textAlign: 'left' }}>
              <div
                style={{
                  fontFamily: "'Sora', system-ui, sans-serif",
                  fontSize: 'clamp(11px, 1.8cqmin, 18px)',
                  fontWeight: 700,
                  color: theme.ink
                }}
              >
                {track.title}
              </div>
              <div
                style={{
                  fontFamily: "'Sora', system-ui, sans-serif",
                  fontSize: 'clamp(10px, 1.4cqmin, 14px)',
                  color: theme.muted
                }}
              >
                {track.artists.join(', ')}
              </div>
            </div>
          </div>
          <div
            style={{
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: 'clamp(9px, 1.3cqmin, 13px)',
              letterSpacing: '0.16em',
              color: theme.accent
            }}
          >
            {style.toUpperCase()}
          </div>
        </div>
      ) : null}

      {/* Vinyl disc visual behind text */}
      {style === 'vinyl' ? (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            right: role === 'secondary' ? '10cqw' : '8cqw',
            top: '50%',
            width: '46cqmin',
            height: '46cqmin',
            marginTop: '-23cqmin',
            borderRadius: '50%',
            background: track?.artworkUrl
              ? `radial-gradient(circle, ${theme.background} 14%, transparent 15%), url(${track.artworkUrl}) center/cover`
              : `radial-gradient(circle, ${theme.background} 14%, ${theme.deep} 15%, ${theme.background} 34%, ${theme.accent2}44 65%, ${theme.background} 100%)`,
            border: `2px solid ${theme.accent}44`,
            boxShadow: `0 0 64px ${theme.accent2}38`,
            opacity: 0.36,
            transform: `rotate(${((positionMs / 1000) * 20) % 360}deg)`,
            willChange: 'transform',
            pointerEvents: 'none'
          }}
        />
      ) : null}

      {/* Aura diffuse halo behind active line */}
      {style === 'aura' ? (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            width: '74cqw',
            height: '30cqh',
            transform: 'translate(-50%, -50%)',
            background: `radial-gradient(ellipse at center, ${theme.accent}55 0%, ${theme.accent2}24 45%, transparent 75%)`,
            filter: 'blur(38px)',
            pointerEvents: 'none'
          }}
        />
      ) : null}

      {/* MODE 11-13: Reference-inspired Motion Graphics (Focus Sweep, Horizon Slide, Prism Bloom) */}
      {style === 'focus-sweep' || style === 'horizon-slide' || style === 'prism-bloom' ? (
        <div
          style={{
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            width: '100%',
            maxWidth: '82cqw',
            gap: '2cqh'
          }}
        >
          {/* Subtle centered ambient glow behind the phrase */}
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              width: '76cqw',
              height: '32cqh',
              transform: 'translate(-50%, -50%)',
              background: `radial-gradient(ellipse at center, ${theme.accent2}33 0%, ${theme.accent}18 45%, transparent 72%)`,
              filter: 'blur(42px)',
              pointerEvents: 'none'
            }}
          />

          <div
            style={{
              position: 'relative',
              fontFamily: "'Sora', 'Inter', system-ui, sans-serif",
              fontSize: 'clamp(26px, 6.4cqmin, 68px)',
              fontWeight: 700,
              lineHeight: 1.15,
              letterSpacing: style === 'horizon-slide' ? `${Math.max(-0.025, 0.06 * (1 - Math.min(1, sync.positionInLine * 3))).toFixed(4)}em` : '-0.025em',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              gap: '0.26em'
            }}
          >
            {activeWords.map((word, wIdx) => {
              const staggerSpan = 0.42;
              const wordStart = (wIdx / Math.max(1, activeWords.length)) * staggerSpan;
              const wordLocal = Math.max(0, Math.min(1, (sync.positionInLine - wordStart) / 0.28));
              const eased = 1 - Math.pow(1 - wordLocal, 3);

              const blurPx =
                style === 'focus-sweep'
                  ? (1 - eased) * 24
                  : style === 'prism-bloom'
                    ? (1 - eased) * 18
                    : (1 - eased) * 14;
              const scaleVal = style === 'prism-bloom' ? 0.84 + eased * 0.16 : 0.92 + eased * 0.08;
              const translateX = style === 'horizon-slide' ? (1 - eased) * -28 : 0;
              const translateY = style === 'prism-bloom' ? (1 - eased) * 14 : 0;

              // Multi-stop gradient color interpolation per word position
              const ratio = activeWords.length > 1 ? wIdx / (activeWords.length - 1) : 0.5;
              const gradientColor =
                ratio < 0.35
                  ? theme.accent
                  : ratio < 0.7
                    ? theme.highlight
                    : theme.accent2;

              return (
                <span
                  key={`${activeIdx}-${wIdx}-${word}`}
                  style={{
                    display: 'inline-block',
                    color: gradientColor,
                    opacity: Math.max(0.02, eased),
                    filter: blurPx > 0.2 ? `blur(${blurPx.toFixed(1)}px)` : 'none',
                    transform: `translate3d(${translateX.toFixed(1)}px, ${translateY.toFixed(1)}px, 0) scale(${scaleVal.toFixed(4)})`,
                    textShadow:
                      style === 'prism-bloom'
                        ? `0 0 ${Math.round(28 * eased)}px ${gradientColor}66`
                        : `0 6px 28px ${theme.deep}`,
                    willChange: 'transform, opacity, filter'
                  }}
                >
                  {word}
                </span>
              );
            })}
          </div>
        </div>
      ) : style === 'word-connect' ? (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '2.8cqh',
            width: '100%'
          }}
        >
          <div
            style={{
              fontFamily: "'Sora', system-ui, sans-serif",
              fontSize: 'clamp(16px, 3.8cqmin, 42px)',
              fontWeight: 500,
              color: theme.muted,
              opacity: prevWord ? 0.38 : 0,
              filter: 'blur(1.2px)',
              transform: 'translateY(-1cqh)',
              transition: 'opacity 0.22s ease'
            }}
          >
            {prevWord || '\u00A0'}
          </div>

          <div
            style={{
              fontFamily: "'Sora', system-ui, sans-serif",
              fontSize: 'clamp(36px, 14cqmin, 140px)',
              fontWeight: 800,
              letterSpacing: '-0.03em',
              lineHeight: 0.96,
              color: theme.ink,
              textShadow: `0 10px 44px ${theme.deep}, 0 0 28px ${theme.accent}44`,
              transform: `scale(${(0.9 + Math.min(1, wordProgress * 3.2) * 0.12).toFixed(4)})`,
              filter: `blur(${Math.max(0, (1 - wordProgress * 5) * 6).toFixed(1)}px)`,
              willChange: 'transform, filter'
            }}
          >
            {currentWord}
          </div>

          <div
            style={{
              width: `${Math.min(100, Math.max(12, wordProgress * 100)).toFixed(1)}%`,
              maxWidth: '28cqw',
              height: '2px',
              background: `linear-gradient(90deg, transparent, ${theme.accent}, transparent)`,
              opacity: 0.75
            }}
          />

          <div
            style={{
              fontFamily: "'Sora', system-ui, sans-serif",
              fontSize: 'clamp(14px, 3.2cqmin, 34px)',
              fontWeight: 600,
              color: theme.muted,
              opacity: nextWord ? 0.45 : 0,
              filter: 'blur(0.8px)'
            }}
          >
            {nextWord || '\u00A0'}
          </div>
        </div>
      ) : (
        /* Multi-line synced styles (Minimal, Glow, Aura, BeatPulse, Karaoke, Vinyl, GradientText, TypewriterBlur, SplitDuet) */
        visibleLines.map((line, offset) => {
          const idx = visibleStart + offset;
          const isActive = idx === activeIdx;
          const isPast = idx < activeIdx;
          const words = line.text.split(/\s+/).filter(Boolean);

          const baseStyle: React.CSSProperties = {
            fontFamily: "'Sora', 'Inter', system-ui, sans-serif",
            fontSize: isActive ? 'clamp(20px, 5.4cqmin, 58px)' : 'clamp(14px, 3.2cqmin, 34px)',
            fontWeight: isActive ? 800 : 600,
            lineHeight: 1.18,
            letterSpacing: isActive ? '-0.02em' : '0em',
            color: isActive ? theme.ink : theme.muted,
            opacity: isActive ? 1 : isPast ? 0.28 : 0.48,
            filter: isActive ? 'none' : 'blur(0.75px)',
            transform: isActive ? `scale(${pulseScale.toFixed(4)})` : 'scale(0.98)',
            willChange: 'transform, opacity, filter',
            transition: 'opacity 0.3s ease, filter 0.3s ease',
            textShadow:
              isActive && style === 'glow'
                ? `0 0 24px ${theme.accent}, 0 0 52px ${theme.accent2}`
                : isActive
                  ? `0 8px 32px ${theme.deep}`
                  : 'none',
            maxWidth: '84cqw'
          };

          if (isActive && style === 'gradient-text') {
            return (
              <div
                key={`${idx}-${line.startMs ?? idx}`}
                style={{
                  ...baseStyle,
                  backgroundImage: `linear-gradient(90deg, ${theme.highlight}, ${theme.accent}, ${theme.ink})`,
                  backgroundSize: '200% 100%',
                  backgroundPosition: `${(sync.positionInLine * 100).toFixed(1)}% 0%`,
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent'
                }}
              >
                {line.text}
              </div>
            );
          }

          if (isActive && (style === 'karaoke' || style === 'typewriter-blur')) {
            const activeWordFloat = sync.positionInLine * words.length;
            return (
              <div key={`${idx}-${line.startMs ?? idx}`} style={baseStyle}>
                {words.map((word, wIdx) => {
                  const revealed = wIdx <= Math.floor(activeWordFloat);
                  const blurAmt = style === 'typewriter-blur' && !revealed ? 6 : 0;
                  return (
                    <span
                      key={`${wIdx}-${word}`}
                      style={{
                        display: 'inline-block',
                        color: revealed ? theme.highlight : `${theme.ink}55`,
                        filter: blurAmt ? `blur(${blurAmt}px)` : 'none',
                        transform: revealed ? 'translateY(0)' : 'translateY(4px)',
                        textShadow: revealed ? `0 0 18px ${theme.accent}88` : 'none',
                        transition: 'color 0.14s ease, filter 0.2s ease, transform 0.2s ease'
                      }}
                    >
                      {word}
                      {wIdx < words.length - 1 ? '\u00A0' : ''}
                    </span>
                  );
                })}
              </div>
            );
          }

          if (isActive && style === 'split-duet' && words.length > 1) {
            const lead = words.slice(0, -1).join(' ');
            const hero = words[words.length - 1];
            return (
              <div key={`${idx}-${line.startMs ?? idx}`} style={{ ...baseStyle, display: 'flex', flexDirection: 'column', gap: '0.4cqh' }}>
                <span
                  style={{
                    fontFamily: "'Instrument Serif', Georgia, serif",
                    fontStyle: 'italic',
                    fontWeight: 400,
                    fontSize: '0.68em',
                    color: theme.highlight,
                    opacity: 0.9
                  }}
                >
                  {lead}
                </span>
                <span style={{ fontSize: '1.18em', fontWeight: 800, letterSpacing: '-0.03em' }}>{hero}</span>
              </div>
            );
          }

          return (
            <div key={`${idx}-${line.startMs ?? idx}`} style={baseStyle}>
              {line.text}
            </div>
          );
        })
      )}

      {/* 60fps Bottom Lyric Progress Bar */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: '6cqw',
          right: '6cqw',
          bottom: '3.6cqh',
          height: '2px',
          background: `${theme.muted}22`,
          borderRadius: '2px',
          overflow: 'hidden'
        }}
      >
        <div
          style={{
            width: `${(sync.positionInLine * 100).toFixed(2)}%`,
            height: '100%',
            background: `linear-gradient(90deg, ${theme.accent2}, ${theme.accent}, ${theme.highlight})`,
            boxShadow: `0 0 12px ${theme.accent}`,
            willChange: 'width'
          }}
        />
      </div>
    </div>
  );
}
