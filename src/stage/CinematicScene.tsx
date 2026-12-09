import { motion } from 'framer-motion';
import type { StageRole, StageSnapshot } from '../shared/schema';
import { formatClock, sceneLabelFor } from '../shared/scene';
import { THEMES } from '../themes/themes';
import { ArtworkFrame } from '../components/Artwork';
import { KineticText, linesFromVerse, splitTitleLines, titleWords } from '../engine/typography/KineticText';
import type { MotionProfile } from '../engine/animation/motion';
import { useNow } from '../hooks/useNow';
import { formatDate } from '../utils/format';
import {
  albumText,
  artistText,
  effectiveRole,
  idleVerseFor,
  isExtendedContinuation,
  lastWord,
  verseFor,
  visualSizeClass
} from './sceneUtils';

type Props = {
  snapshot: StageSnapshot;
  role: StageRole;
  scene: number;
  now: number;
  profile: MotionProfile;
};

export function CinematicScene({ snapshot, role: rawRole, scene, now, profile }: Props) {
  const track = snapshot.track;
  const role = effectiveRole(snapshot, rawRole);
  const continuation = isExtendedContinuation(snapshot, rawRole);
  const theme = THEMES[snapshot.visual.themeId];
  const visual = snapshot.visual;
  const align = visual.textPosition;

  if (!track) {
    return <IdleScene snapshot={snapshot} role={role} scene={scene} now={now} profile={profile} />;
  }

  const sceneInfo = sceneLabelFor(snapshot.mode, scene, track);

  if (sceneInfo.kind === 'title') {
    return (
      <div className={`scene scene--title align-${align}`}>
        <SceneHeading snapshot={snapshot} role={role} scene={scene} label={continuation ? 'NOW PLAYING · CONTINUED' : 'NOW PLAYING'} />
        {role === 'secondary' ? (
          <TitleEcho snapshot={snapshot} profile={profile} />
        ) : (
          <div className="scene__main">
            <div className="title-block">
              <h1 className={`hero hero--title ${visualSizeClass(track.title)}`}>
                <KineticText
                  lines={splitTitleLines(track.title, track.title.length > 34 ? 2 : 3)}
                  style={visual.animationStyle}
                  profile={profile}
                  delay={0.05}
                />
              </h1>
              <motion.div
                className="title-meta"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.55, duration: profile.duration * 0.8, ease: [0.22, 1, 0.36, 1] }}
              >
                <span className="title-meta__artist">{artistText(track.artists)}</span>
                <span className="title-meta__rule" />
                <span className="title-meta__album">{albumText(track.album)}</span>
              </motion.div>
            </div>
            {visual.showArtwork ? (
              <motion.aside
                className="scene__art scene__art--title"
                initial={{ opacity: 0, x: 34, scale: 0.985 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                transition={{ delay: 0.3, duration: profile.duration, ease: [0.22, 1, 0.36, 1] }}
              >
                <ArtworkFrame
                  artworkUrl={track.artworkUrl}
                  seed={track.id}
                  theme={theme}
                  profile={profile}
                  animated={!profile.reduced && !visual.lowPower}
                />
              </motion.aside>
            ) : null}
          </div>
        )}
        <SceneIndex scene={scene} />
      </div>
    );
  }

  if (sceneInfo.kind === 'artist') {
    return (
      <div className={`scene scene--artist align-${align}`}>
        <SceneHeading snapshot={snapshot} role={role} scene={scene} label={role === 'secondary' ? 'THE RECORD' : 'THE ARTIST'} />
        {role === 'secondary' ? (
          <div className="artist-echo">
            <motion.div
              className="artist-echo__album"
              initial={{ opacity: 0, y: 30, filter: 'blur(14px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ duration: profile.duration, ease: [0.22, 1, 0.36, 1] }}
            >
              {albumText(track.album).toUpperCase()}
            </motion.div>
            <div className="artist-echo__lower">
              {visual.showArtwork ? (
                <div className="artist-echo__art">
                  <ArtworkFrame
                    artworkUrl={track.artworkUrl}
                    seed={track.id}
                    theme={theme}
                    profile={profile}
                    animated={!profile.reduced && !visual.lowPower}
                  />
                </div>
              ) : null}
              <div className="artist-echo__meta">
                <span className="eyebrow">RECORDED BY</span>
                <p className="artist-echo__artist">{artistText(track.artists)}</p>
              </div>
            </div>
          </div>
        ) : (
          <div className="scene__main">
            <div className="artist-block">
              <h1 className={`hero hero--artist ${track.artists.join(' ').length > 22 ? 'type--long-name' : ''}`}>
                <KineticText lines={titleWords(artistText(track.artists), true)} style={visual.animationStyle} profile={profile} />
              </h1>
              <motion.div
                className="artist-meta"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5, duration: profile.duration * 0.8 }}
              >
                <span className="artist-meta__label">FROM</span>
                <span className="artist-meta__album">{albumText(track.album)}</span>
                {track.isEpisode ? <span className="artist-meta__type">PODCAST</span> : null}
              </motion.div>
            </div>
            {visual.showArtwork ? (
              <motion.aside
                className="scene__art scene__art--artist"
                initial={{ opacity: 0, x: 40, scale: 0.98 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                transition={{ delay: 0.3, duration: profile.duration, ease: [0.22, 1, 0.36, 1] }}
              >
                <ArtworkFrame
                  artworkUrl={track.artworkUrl}
                  seed={track.id}
                  theme={theme}
                  profile={profile}
                  animated={!profile.reduced && !visual.lowPower}
                />
              </motion.aside>
            ) : null}
          </div>
        )}
        <SceneIndex scene={scene} />
      </div>
    );
  }

  if (sceneInfo.kind === 'verse') {
    const verse = verseFor(snapshot, scene, rawRole);
    return (
      <div className={`scene scene--verse align-${align}`}>
        <SceneHeading
          snapshot={snapshot}
          role={role}
          scene={scene}
          label={verse.continued ? 'AFTERGLOW VERSE · II' : 'AFTERGLOW VERSE · ORIGINAL WRITING'}
        />
        <div className="scene__main verse-main">
          <span className="verse-quote" aria-hidden="true">
            “
          </span>
          <h2 className={`hero hero--verse ${role === 'secondary' ? 'hero--verse-echo' : ''}`}>
            <KineticText
              lines={linesFromVerse(verse.lines)}
              style={visual.animationStyle}
              profile={profile}
              delay={0.08}
            />
          </h2>
          <div className="verse-caption">AN ORIGINAL AFTERGLOW VERSE</div>
        </div>
        <SceneIndex scene={scene} />
      </div>
    );
  }

  if (!snapshot.visual.showClock) {
    const verse = verseFor(snapshot, scene, rawRole);
    return (
      <div className={`scene scene--verse align-${align}`}>
        <SceneHeading snapshot={snapshot} role={role} scene={scene} label="AFTERGLOW VERSE · ORIGINAL WRITING" />
        <div className="scene__main verse-main">
          <span className="verse-quote" aria-hidden="true">“</span>
          <h2 className="hero hero--verse">
            <KineticText lines={linesFromVerse(verse.lines)} style={visual.animationStyle} profile={profile} />
          </h2>
          <div className="verse-caption">AN ORIGINAL AFTERGLOW VERSE</div>
        </div>
        <SceneIndex scene={scene} />
      </div>
    );
  }

  return <ClockScene snapshot={snapshot} role={role} scene={scene} profile={profile} initialNow={now} />;
}

function SceneHeading({
  snapshot,
  role,
  scene,
  label
}: {
  snapshot: StageSnapshot;
  role: StageRole;
  scene: number;
  label: string;
}) {
  return (
    <div className="scene-heading">
      <span className="scene-heading__index">0{scene + 1}</span>
      <span className="scene-heading__rule" />
      <span className={`eyebrow scene-heading__label${role === 'secondary' ? ' scene-heading__label--secondary' : ''}`}>{label}</span>
      {snapshot.demo ? <span className="scene-heading__demo">PREVIEW</span> : null}
    </div>
  );
}

function SceneIndex({ scene }: { scene: number }) {
  return (
    <div className="scene-ghost" aria-hidden="true">
      {String(scene + 1).padStart(2, '0')}
    </div>
  );
}

function TitleEcho({ snapshot, profile }: { snapshot: StageSnapshot; profile: MotionProfile }) {
  const track = snapshot.track;
  if (!track) return null;
  const theme = THEMES[snapshot.visual.themeId];
  const word = lastWord(track.title);
  return (
    <div className="echo">
      <motion.div
        className="echo__word"
        initial={{ opacity: 0, x: 60, filter: 'blur(18px)' }}
        animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
        transition={{ duration: profile.duration * 1.15, ease: [0.22, 1, 0.36, 1] }}
      >
        {word.toUpperCase()}
      </motion.div>
      <motion.div
        className="echo__art"
        initial={{ opacity: 0, y: 40, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ delay: 0.2, duration: profile.duration, ease: [0.22, 1, 0.36, 1] }}
      >
        {snapshot.visual.showArtwork ? (
          <ArtworkFrame
            artworkUrl={track.artworkUrl}
            seed={track.id}
            theme={theme}
            profile={profile}
            animated={!profile.reduced && !snapshot.visual.lowPower}
          />
        ) : (
          <div className="echo__art-fallback" />
        )}
      </motion.div>
      <motion.div
        className="echo__meta"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.45, duration: profile.duration }}
      >
        <span className="eyebrow">NOW PLAYING</span>
        <div className="echo__title">{track.title}</div>
        <div className="echo__artist">{artistText(track.artists)}</div>
      </motion.div>
    </div>
  );
}

function ClockScene({
  snapshot,
  role,
  scene,
  profile,
  initialNow
}: {
  snapshot: StageSnapshot;
  role: StageRole;
  scene: number;
  profile: MotionProfile;
  initialNow: number;
}) {
  const now = useNow(1000) || initialNow;
  const date = new Date(now);
  const { time, seconds } = formatClock(date, snapshot.visual.clock24h);
  const track = snapshot.track;
  const theme = THEMES[snapshot.visual.themeId];

  if (role === 'secondary') {
    return (
      <div className="scene scene--clock scene--clock-echo">
        <SceneHeading snapshot={snapshot} role={role} scene={scene} label="SECONDS" />
        <div className="clock-echo">
          <motion.div
            className="clock-echo__seconds"
            initial={{ opacity: 0, scale: 0.94, filter: 'blur(18px)' }}
            animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
            transition={{ duration: profile.duration, ease: [0.22, 1, 0.36, 1] }}
          >
            {seconds}
          </motion.div>
          <div className="clock-echo__date">{formatDate(date)}</div>
          <div className="clock-echo__phrase serif">the night keeps its own time</div>
          {snapshot.visual.showArtwork && track ? (
            <div className="clock-echo__art">
              <ArtworkFrame
                artworkUrl={track.artworkUrl}
                seed={track.id}
                theme={theme}
                profile={profile}
                animated={!profile.reduced && !snapshot.visual.lowPower}
              />
            </div>
          ) : null}
        </div>
        <SceneIndex scene={scene} />
      </div>
    );
  }

  return (
    <div className="scene scene--clock">
      <SceneHeading snapshot={snapshot} role={role} scene={scene} label="LOCAL TIME" />
      <div className="clock-main">
        <motion.div
          className="clock-hero"
          initial={{ opacity: 0, y: 24, filter: 'blur(16px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: profile.duration * 1.1, ease: [0.22, 1, 0.36, 1] }}
        >
          <span className="clock-hero__time">{time}</span>
          <span className="clock-hero__seconds">{seconds}</span>
        </motion.div>
        <motion.div
          className="clock-sub"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35, duration: profile.duration }}
        >
          <span className="clock-sub__date">{formatDate(date)}</span>
          <span className="clock-sub__line" />
          {track ? (
            <span className="clock-sub__track">
              {track.title} <span>— {artistText(track.artists)}</span>
            </span>
          ) : (
            <span className="clock-sub__track">The room is still</span>
          )}
        </motion.div>
      </div>
      {snapshot.visual.showArtwork && track ? (
        <motion.aside
          className="clock-art"
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2, duration: profile.duration }}
        >
          <ArtworkFrame
            artworkUrl={track.artworkUrl}
            seed={track.id}
            theme={theme}
            profile={profile}
            animated={!profile.reduced && !snapshot.visual.lowPower}
          />
        </motion.aside>
      ) : null}
      <SceneIndex scene={scene} />
    </div>
  );
}

function IdleScene({
  snapshot,
  role,
  scene,
  profile
}: {
  snapshot: StageSnapshot;
  role: StageRole;
  scene: number;
  now: number;
  profile: MotionProfile;
}) {
  const now = useNow(1000);
  const date = new Date(now);
  const { time, seconds } = formatClock(date, snapshot.visual.clock24h);
  const theme = THEMES[snapshot.visual.themeId];
  const verse = idleVerseFor(scene, role);

  if (scene === 1 || scene === 3) {
    return (
      <div className={`scene scene--verse scene--idle-verse align-${snapshot.visual.textPosition}`}>
        <SceneHeading snapshot={snapshot} role={role} scene={scene} label="AFTERGLOW VERSE · ORIGINAL" />
        <div className="scene__main verse-main">
          <span className="verse-quote" aria-hidden="true">“</span>
          <h2 className="hero hero--verse">
            <KineticText lines={linesFromVerse(verse.lines)} style={snapshot.visual.animationStyle} profile={profile} />
          </h2>
          <div className="verse-caption">THE ROOM IS LISTENING</div>
        </div>
        {scene === 3 ? <div className="idle-clock-mini">{time}</div> : null}
        <SceneIndex scene={scene} />
      </div>
    );
  }

  if (scene === 2) {
    return (
      <div className="scene scene--brand">
        <div className="brand-scene">
          <motion.div
            className="brand-scene__mark"
            initial={{ opacity: 0, letterSpacing: '0.3em', filter: 'blur(16px)' }}
            animate={{ opacity: 1, letterSpacing: '0.02em', filter: 'blur(0px)' }}
            transition={{ duration: profile.duration * 1.4, ease: [0.22, 1, 0.36, 1] }}
          >
            AFTERGLOW
          </motion.div>
          <motion.div
            className="brand-scene__tagline serif"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: profile.duration }}
          >
            Feel the music. See the moment.
          </motion.div>
          <motion.div
            className="brand-scene__note"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.8, duration: profile.duration }}
          >
            CONNECT SPOTIFY IN THE DASHBOARD TO BEGIN
          </motion.div>
        </div>
        <SceneIndex scene={scene} />
      </div>
    );
  }

  if (role === 'secondary') {
    return (
      <div className="scene scene--idle-echo">
        <SceneHeading snapshot={snapshot} role={role} scene={scene} label="AFTERGLOW" />
        <div className="idle-echo">
          <div className="idle-echo__word">LISTEN</div>
          <div className="idle-echo__art">
            <ArtworkFrame artworkUrl={null} seed="afterglow-idle" theme={theme} profile={profile} animated={!profile.reduced} />
          </div>
          <div className="idle-echo__hint">
            <span className="eyebrow">WAITING FOR MUSIC</span>
            <p className="serif">Connect Spotify to fill the room.</p>
          </div>
        </div>
        <SceneIndex scene={scene} />
      </div>
    );
  }

  return (
    <div className="scene scene--idle-clock">
      <SceneHeading snapshot={snapshot} role={role} scene={scene} label="AFTERGLOW" />
      <div className="idle-clock">
        <div className="idle-clock__time">
          {time}
          <span>{seconds}</span>
        </div>
        <div className="idle-clock__date">{formatDate(date)}</div>
        <div className="idle-clock__line" />
        <h2 className="idle-clock__phrase serif">The room is listening.</h2>
        <p className="idle-clock__hint">Connect Spotify in the dashboard to begin.</p>
      </div>
      <div className="idle-art">
        <ArtworkFrame artworkUrl={null} seed="afterglow-idle" theme={theme} profile={profile} animated={!profile.reduced} />
      </div>
      <SceneIndex scene={scene} />
    </div>
  );
}
