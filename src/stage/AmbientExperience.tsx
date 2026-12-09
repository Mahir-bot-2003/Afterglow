import { AnimatePresence, motion } from 'framer-motion';
import type { StageRole, StageSnapshot } from '../shared/schema';
import { THEMES } from '../themes/themes';
import { ArtworkFrame } from '../components/Artwork';
import { Clock } from '../components/Clock';
import { SpotifyAttribution } from '../components/SpotifyAttribution';
import { useNow } from '../hooks/useNow';
import { formatDate } from '../utils/format';
import type { MotionProfile } from '../engine/animation/motion';
import { artistText, effectiveRole, isExtendedContinuation, verseFor } from './sceneUtils';

type Props = {
  snapshot: StageSnapshot;
  role: StageRole;
  scene: number;
  now: number;
  profile: MotionProfile;
};

export function AmbientExperience({ snapshot, role: rawRole, scene, profile }: Props) {
  const role = effectiveRole(snapshot, rawRole);
  const continuation = isExtendedContinuation(snapshot, rawRole);
  const tick = useNow(1000);
  const visual = snapshot.visual;
  const theme = THEMES[visual.themeId];
  const track = snapshot.track;
  const verse = verseFor(snapshot, scene + (role === 'secondary' ? 1 : 0), rawRole);
  const phrase = verse.lines.map((line) => line.replace(/\*/g, '')).join(' ');
  const date = new Date(tick);

  if (role === 'secondary' && continuation) {
    return (
      <div className="ambient ambient--echo">
        {visual.showArtwork && track ? (
          <div className="ambient-echo__art">
            <ArtworkFrame
              artworkUrl={track.artworkUrl}
              seed={track.id}
              theme={theme}
              profile={profile}
              animated={!profile.reduced && !visual.lowPower}
            />
            <div className="ambient-echo__art-fade" />
          </div>
        ) : (
          <div className="ambient-echo__art ambient-echo__art--original">
            <ArtworkFrame artworkUrl={null} seed="ambient-echo" theme={theme} profile={profile} animated={!profile.reduced} />
            <div className="ambient-echo__art-fade" />
          </div>
        )}
        <div className="ambient-echo__content">
          <span className="eyebrow ambient-echo__label">AMBIENT · LOCAL TIME</span>
          <Clock now={tick} use24h={visual.clock24h} variant="ambient" />
          <div className="ambient-echo__date">{formatDate(date)}</div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={`${verse.index}-echo`}
              className="ambient-echo__phrase serif"
              initial={{ opacity: 0, y: 12, filter: 'blur(8px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -8, filter: 'blur(6px)' }}
              transition={{ duration: profile.reduced ? 0.2 : 1.4, ease: [0.22, 1, 0.36, 1] }}
            >
              {phrase}
            </motion.p>
          </AnimatePresence>
          {visual.showTrackInfo ? (
            <div className="ambient-echo__track">
              {track ? (
                <>
                  <span className="eyebrow">{track.isAd ? 'ADVERTISEMENT' : 'NOW PLAYING'}</span>
                  <span className="ambient-echo__track-title">{track.title}</span>
                  <span className="ambient-echo__track-artist">{artistText(track.artists)}</span>
                  {!snapshot.demo ? <SpotifyAttribution url={track.url} compact /> : null}
                </>
              ) : (
                <span className="ambient-echo__track-title">Waiting for music</span>
              )}
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="ambient ambient--primary">
      <div className="ambient__topline">
        <span className="eyebrow">AMBIENT ROOM</span>
        <span className="eyebrow ambient__topline-right">{formatDate(date)}</span>
      </div>
      <div className="ambient__center">
        <div className="ambient__clock-wrap">
          <Clock now={tick} use24h={visual.clock24h} variant="ambient" />
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={`${verse.index}-ambient`}
            className="ambient__phrase serif"
            initial={{ opacity: 0, y: 14, filter: 'blur(10px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -10, filter: 'blur(8px)' }}
            transition={{ duration: profile.reduced ? 0.2 : 1.5, ease: [0.22, 1, 0.36, 1] }}
          >
            {phrase}
          </motion.p>
        </AnimatePresence>
        <div className="ambient__hairline" />
      </div>
      <div className="ambient__bottom">
        {visual.showTrackInfo ? (
          <div className="ambient__track">
            {visual.showArtwork && track ? (
              <div className="ambient__thumb">
                <ArtworkFrame
                  artworkUrl={track.artworkUrl}
                  seed={track.id}
                  theme={theme}
                  profile={profile}
                  animated={!profile.reduced && !visual.lowPower}
                />
              </div>
            ) : null}
            <div className="ambient__track-meta">
              <span className="eyebrow">{track ? (track.isAd ? 'ADVERTISEMENT' : track.isPlaying ? 'NOW PLAYING' : 'PAUSED') : 'WAITING FOR MUSIC'}</span>
              <div className="ambient__track-title">
                {track ? track.title : 'The room is listening'}
              </div>
              <div className="ambient__track-artist">
                {track ? artistText(track.artists) : 'Connect Spotify in the dashboard'}
              </div>
            </div>
            {track && !snapshot.demo ? <SpotifyAttribution url={track.url} compact /> : null}
          </div>
        ) : null}
        {visual.showArtwork && track ? (
          <div className="ambient__art">
            <ArtworkFrame
              artworkUrl={track.artworkUrl}
              seed={track.id}
              theme={theme}
              profile={profile}
              animated={!profile.reduced && !visual.lowPower}
            />
          </div>
        ) : null}
      </div>
      <div className="ambient__signature">A F T E R G L O W</div>
      <div className="ambient__glow" aria-hidden="true" />
    </div>
  );
}
