import type { CSSProperties } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { LyricsDocument, StageRole, StageSnapshot } from '../shared/schema';
import { activeLyricIndex, lyricLineProgress, paginateUnsynchronized } from '../shared/lyrics';
import { KineticText, linesFromVerse } from '../engine/typography/KineticText';
import { useTrackPosition } from '../hooks/useTrackPosition';
import { useNow } from '../hooks/useNow';
import type { MotionProfile } from '../engine/animation/motion';
import { clamp } from '../utils/format';
import { effectiveRole, isExtendedContinuation, verseFor } from './sceneUtils';

type Props = {
  snapshot: StageSnapshot;
  role: StageRole;
  scene: number;
  now: number;
  profile: MotionProfile;
};

export function LyricsExperience({ snapshot, role: rawRole, scene, now, profile }: Props) {
  const role = effectiveRole(snapshot, rawRole);
  const continuation = isExtendedContinuation(snapshot, rawRole);
  const doc = snapshot.textDoc;

  if (!doc) {
    return <VerseFallback snapshot={snapshot} role={role} rawRole={rawRole} scene={scene} profile={profile} />;
  }

  if (doc.synced) {
    return <SyncedLyrics snapshot={snapshot} role={role} doc={doc} continuation={continuation} profile={profile} />;
  }

  return (
    <UnsyncedLyrics
      snapshot={snapshot}
      role={role}
      doc={doc}
      continuation={continuation}
      scene={scene}
      now={now}
      profile={profile}
    />
  );
}

function sourceLabel(doc: LyricsDocument): string {
  if (doc.source === 'custom') return 'YOUR WORDS';
  if (doc.source === 'imported') return 'USER-PROVIDED TEXT';
  return 'AFTERGLOW VERSE';
}

function VerseFallback({
  snapshot,
  role,
  rawRole,
  scene,
  profile
}: {
  snapshot: StageSnapshot;
  role: StageRole;
  rawRole: StageRole;
  scene: number;
  profile: MotionProfile;
}) {
  const verse = verseFor(snapshot, scene, rawRole);
  const visual = snapshot.visual;
  return (
    <div className={`lyrics-scene lyrics-scene--verse align-${visual.textPosition}`}>
      <div className="lyrics-heading">
        <span className="eyebrow">AFTERGLOW VERSE · ORIGINAL WRITING</span>
        <span className="lyrics-heading__line" />
        {snapshot.demo ? <span className="lyrics-heading__tag">PREVIEW</span> : null}
      </div>
      <div className="lyrics-main">
        <span className="lyrics-quote" aria-hidden="true">“</span>
        <h2 className={`lyrics-verse ${role === 'secondary' ? 'lyrics-verse--echo' : ''}`}>
          <KineticText lines={linesFromVerse(verse.lines)} style={visual.animationStyle} profile={profile} />
        </h2>
        <div className="lyrics-caption">AN ORIGINAL AFTERGLOW VERSE · NOT SONG LYRICS</div>
      </div>
      <div className="lyrics-footnote">TEXT EXPERIENCE</div>
    </div>
  );
}

function SyncedLyrics({
  snapshot,
  role,
  doc,
  continuation,
  profile
}: {
  snapshot: StageSnapshot;
  role: StageRole;
  doc: LyricsDocument;
  continuation: boolean;
  profile: MotionProfile;
}) {
  const position = useTrackPosition(snapshot.track);
  const active = Math.max(0, activeLyricIndex(doc, position));
  const total = doc.lines.length;
  const start = clamp(active - 1, 0, Math.max(0, total - 5));
  const visible = doc.lines.slice(start, start + 5);
  const activeLine = doc.lines[active];
  const nextLine = doc.lines[active + 1];
  const progress = activeLine ? lyricLineProgress(doc, active, position) : 0;

  if (role === 'secondary' && continuation) {
    return (
      <div className="lyrics-scene lyrics-scene--echo">
        <div className="lyrics-heading">
          <span className="eyebrow">LYRIC ECHO · {sourceLabel(doc)}</span>
          <span className="lyrics-heading__line" />
          <span className="lyrics-heading__count">
            {String(active + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
          </span>
        </div>
        <div className="lyrics-echo-main">
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={`${active}-${activeLine?.text ?? ''}`}
              className="lyrics-echo__line"
              initial={{ opacity: 0, y: 22, filter: 'blur(12px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -18, filter: 'blur(10px)' }}
              transition={{ duration: profile.reduced ? 0.2 : 0.8, ease: [0.22, 1, 0.36, 1] }}
            >
              {activeLine?.text ?? '—'}
            </motion.p>
          </AnimatePresence>
          <motion.p
            className="lyrics-echo__next"
            key={nextLine?.text ?? 'next'}
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.55 }}
            transition={{ delay: 0.3, duration: 0.7 }}
          >
            {nextLine?.text ?? ''}
          </motion.p>
        </div>
        <div className="lyrics-progress">
          <span style={{ width: `${progress * 100}%` }} />
        </div>
        <div className="lyrics-footnote">{doc.name.toUpperCase()}</div>
      </div>
    );
  }

  return (
    <div className={`lyrics-scene lyrics-scene--synced align-${snapshot.visual.textPosition}`}>
      <div className="lyrics-heading">
        <span className="eyebrow">LYRICS · {sourceLabel(doc)}</span>
        <span className="lyrics-heading__line" />
        <span className="lyrics-heading__count">
          {String(active + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
        </span>
      </div>
      <div className="lyrics-main lyrics-main--synced">
        <AnimatePresence initial={false}>
          {visible.map((line, index) => {
            const absolute = start + index;
            const isActive = absolute === active;
            const isPast = absolute < active;
            const lineProgress = isActive ? progress : 0;
            return (
              <motion.div
                key={`${absolute}-${line.text}`}
                className={`lyric-line ${isActive ? 'lyric-line--active' : ''} ${isPast ? 'lyric-line--past' : ''}`}
                initial={{ opacity: 0, y: 18, filter: 'blur(8px)' }}
                animate={{
                  opacity: isActive ? 1 : isPast ? 0.22 : 0.38,
                  y: 0,
                  filter: isActive ? 'blur(0px)' : 'blur(3px)',
                  scale: isActive ? 1 : 0.92
                }}
                exit={{ opacity: 0, filter: 'blur(8px)' }}
                transition={{ duration: profile.reduced ? 0.18 : 0.65, ease: [0.22, 1, 0.36, 1] }}
              >
                <span
                  className="lyric-line__text"
                  style={isActive ? ({ ['--lyric-fill' as string]: `${lineProgress * 100}%` } as CSSProperties) : undefined}
                >
                  {line.text}
                </span>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
      <div className="lyrics-progress">
        <span style={{ width: `${progress * 100}%` }} />
      </div>
      <div className="lyrics-footnote">
        <span>{doc.name.toUpperCase()}</span>
        <span>USER-PROVIDED · DISPLAY RIGHTS CONFIRMED</span>
      </div>
    </div>
  );
}

function UnsyncedLyrics({
  snapshot,
  role,
  doc,
  continuation,
  scene,
  now,
  profile
}: {
  snapshot: StageSnapshot;
  role: StageRole;
  doc: LyricsDocument;
  continuation: boolean;
  scene: number;
  now: number;
  profile: MotionProfile;
}) {
  const tick = useNow(500);
  const pages = paginateUnsynchronized(doc.lines, 3);
  const pageDuration = 9000;
  const elapsed = Math.max(0, tick - snapshot.sceneEpoch);
  const basePage = Math.floor(elapsed / pageDuration);
  const pageIndex = (basePage + (continuation ? 1 : 0) + (role === 'secondary' && !continuation ? 1 : 0)) % pages.length;
  const page = pages[pageIndex];
  const lines = page.map((line) => line.text);

  return (
    <div className={`lyrics-scene lyrics-scene--unsynced align-${snapshot.visual.textPosition}`}>
      <div className="lyrics-heading">
        <span className="eyebrow">{sourceLabel(doc)} · {doc.name.toUpperCase()}</span>
        <span className="lyrics-heading__line" />
        <span className="lyrics-heading__count">
          {String(pageIndex + 1).padStart(2, '0')} / {String(pages.length).padStart(2, '0')}
        </span>
      </div>
      <div className="lyrics-main">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${pageIndex}-${lines.join('-')}`}
            className="unsynced-page"
            initial={{ opacity: 0, y: 26, filter: 'blur(10px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -20, filter: 'blur(8px)' }}
            transition={{ duration: profile.reduced ? 0.2 : 0.9, ease: [0.22, 1, 0.36, 1] }}
          >
            <h2 className={`unsynced-lines ${role === 'secondary' ? 'unsynced-lines--echo' : ''}`}>
              {lines.map((line, index) => (
                <span className="unsynced-line" key={`${index}-${line}`}>
                  {line}
                </span>
              ))}
            </h2>
          </motion.div>
        </AnimatePresence>
        <div className="lyrics-caption">
          {doc.source === 'custom' ? 'WRITTEN BY YOU' : `USER-PROVIDED TEXT${doc.synced ? '' : ' · UNSYNCHRONIZED'}`}
        </div>
      </div>
      <div className="lyrics-page-pips" aria-hidden="true">
        {pages.slice(0, 12).map((_, index) => (
          <span key={index} className={index === pageIndex ? 'is-current' : ''} />
        ))}
      </div>
      <div className="lyrics-footnote">
        <span>TEXT EXPERIENCE</span>
        <span>SCENE {String(scene + 1).padStart(2, '0')} · {new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
      </div>
    </div>
  );
}
