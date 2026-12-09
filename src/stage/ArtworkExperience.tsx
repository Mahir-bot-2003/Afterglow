import type { StageRole, StageSnapshot } from '../shared/schema';
import { THEMES } from '../themes/themes';
import { ArtworkFrame, OriginalArtwork } from '../components/Artwork';
import { ProgressLine } from '../components/ProgressLine';
import { SpotifyAttribution } from '../components/SpotifyAttribution';
import { useArtworkPalette } from '../hooks/useArtworkPalette';
import { useTrackPosition } from '../hooks/useTrackPosition';
import { useNow } from '../hooks/useNow';
import { formatClock } from '../shared/scene';
import { formatDate, formatMinutes } from '../utils/format';
import type { MotionProfile } from '../engine/animation/motion';
import { albumText, artistText, effectiveRole, isExtendedContinuation, visualSizeClass } from './sceneUtils';

type Props = {
  snapshot: StageSnapshot;
  role: StageRole;
  scene: number;
  now: number;
  profile: MotionProfile;
};

export function ArtworkExperience({ snapshot, role: rawRole, profile }: Props) {
  const role = effectiveRole(snapshot, rawRole);
  const continuation = isExtendedContinuation(snapshot, rawRole);
  const theme = THEMES[snapshot.visual.themeId];
  const visual = snapshot.visual;
  const track = snapshot.track;
  const palette = useArtworkPalette(track?.artworkUrl ?? null);
  const position = useTrackPosition(track);
  const tick = useNow(1000);
  const clock = formatClock(new Date(tick), visual.clock24h);
  const glow = palette.colors[0] ?? theme.accent;
  const glow2 = palette.colors[1] ?? theme.accent2;

  const style = {
    ['--art-glow' as string]: glow,
    ['--art-glow-2' as string]: glow2
  };

  if (!track) {
    return (
      <div className="artwork-scene artwork-scene--empty" style={style}>
        <div className="artwork-tint" />
        <div className="artwork-empty__art">
          <OriginalArtwork seed="artwork-idle" theme={theme} animated={!profile.reduced} variant="wide" />
        </div>
        <div className="artwork-empty__content">
          <span className="eyebrow">ARTWORK MODE</span>
          <h2 className="artwork-empty__title serif">The room is waiting.</h2>
          <p className="artwork-empty__hint">Connect Spotify in the dashboard, or let the abstract study breathe.</p>
          {visual.showClock ? (
            <div className="artwork-empty__clock">
              {clock.time}
              <span>{clock.seconds}</span>
            </div>
          ) : null}
          <div className="artwork-empty__date">{formatDate(new Date(tick))}</div>
        </div>
        <div className="artwork-empty__mark">AFTERGLOW · ORIGINAL STUDY</div>
      </div>
    );
  }

  if (role === 'secondary' && continuation) {
    return (
      <div className="artwork-scene artwork-scene--echo" style={style}>
        <div className="artwork-tint" />
        <div className="artwork-echo__art">
          <ArtworkFrame
            artworkUrl={track.artworkUrl}
            seed={track.id}
            theme={theme}
            profile={profile}
            animated={!profile.reduced && !visual.lowPower}
            alt={`${track.album} album artwork`}
          />
        </div>
        <div className="artwork-echo__overlay">
          <span className="eyebrow">{track.isAd ? 'ADVERTISEMENT' : track.isEpisode ? 'FROM THE EPISODE' : 'FROM THE ALBUM'}</span>
          <h2 className="artwork-echo__album">{albumText(track.album).toUpperCase()}</h2>
          <div className="artwork-echo__artist serif">{artistText(track.artists)}</div>
          <div className="artwork-echo__bottom">
            <ProgressLine progress={position} duration={track.durationMs} />
            {!snapshot.demo ? <SpotifyAttribution url={track.url} compact /> : null}
          </div>
        </div>
        {visual.showClock ? (
          <div className="artwork-echo__clock">
            {clock.time}
            <span>{clock.seconds}</span>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="artwork-scene artwork-scene--primary" style={style}>
      <div className="artwork-tint" />
      <div className="artwork-primary__main">
        <div className="artwork-primary__cover-wrap">
          <div className="artwork-primary__cover">
            <ArtworkFrame
              artworkUrl={track.artworkUrl}
              seed={track.id}
              theme={theme}
              profile={profile}
              animated={!profile.reduced && !visual.lowPower}
              alt={`${track.album} album artwork`}
            />
          </div>
          <div className="artwork-primary__reflection" aria-hidden="true">
            <OriginalArtwork seed={`${track.id}-reflection`} theme={theme} animated={false} />
          </div>
        </div>
        <div className="artwork-primary__info">
          <span className="eyebrow artwork-primary__eyebrow">
            {track.isAd ? 'ADVERTISEMENT' : track.isEpisode ? 'NOW PLAYING · EPISODE' : 'NOW PLAYING'}
          </span>
          <h1 className={`artwork-title ${visualSizeClass(track.title)}`}>{track.title}</h1>
          <div className="artwork-artist serif">{artistText(track.artists)}</div>
          <div className="artwork-album-line">
            <span className="artwork-album-line__rule" />
            <span>{albumText(track.album)}</span>
            {track.durationMs > 0 ? <span className="artwork-album-line__duration">{formatMinutes(track.durationMs)}</span> : null}
          </div>
          <div className="artwork-progress">
            <ProgressLine progress={position} duration={track.durationMs} showTime />
          </div>
          <div className="artwork-primary__footer">
            {!snapshot.demo ? <SpotifyAttribution url={track.url} /> : <span className="eyebrow">PREVIEW METADATA</span>}
            {visual.showClock ? <span className="artwork-clock">{clock.time}</span> : null}
          </div>
          {visual.showTrackInfo ? (
            <div className="artwork-device">
              {snapshot.demo
                ? 'SAMPLE SESSION · NOT SPOTIFY'
                : track.deviceName
                  ? `PLAYING ON ${track.deviceName.toUpperCase()}`
                  : 'PLAYING ON SPOTIFY'}
            </div>
          ) : null}
        </div>
      </div>
      <div className="artwork-primary__date">{formatDate(new Date(tick))}</div>
      <div className="artwork-primary__index">{String(track.title.length).padStart(2, '0')} · AFTERGLOW</div>
    </div>
  );
}
