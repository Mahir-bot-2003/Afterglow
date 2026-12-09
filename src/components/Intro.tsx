import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useSettingsStore } from '../stores/settingsStore';
import { useReducedMotionPreference } from '../hooks/useReducedMotionPreference';

const WORD = 'AFTERGLOW';

export function Intro() {
  const settings = useSettingsStore((state) => state.settings);
  const ready = useSettingsStore((state) => state.ready);
  const reduced = useReducedMotionPreference();
  const [visible, setVisible] = useState(true);
  const [started, setStarted] = useState(false);

  const alreadySeen = useMemo(() => {
    try {
      return sessionStorage.getItem('afterglow:intro') === 'seen';
    } catch {
      return false;
    }
  }, []);

  const finish = useCallback(() => {
    setVisible(false);
    try {
      sessionStorage.setItem('afterglow:intro', 'seen');
    } catch {
      /* session storage is optional */
    }
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (!settings.introEnabled || alreadySeen) {
      setVisible(false);
      return;
    }
    setStarted(true);
    const timer = window.setTimeout(finish, reduced ? 2100 : 4400);
    return () => window.clearTimeout(timer);
  }, [ready, settings.introEnabled, alreadySeen, reduced, finish]);

  if (!ready) return <div className="intro intro--waiting" aria-hidden="true" />;
  if (!settings.introEnabled || alreadySeen) return null;

  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          className="intro"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0.35 : 1.25, ease: [0.4, 0, 0.2, 1] }}
          onPointerDown={finish}
          role="presentation"
        >
          <motion.div
            className="intro__glow"
            initial={{ opacity: 0, scale: 0.55 }}
            animate={started ? { opacity: 1, scale: 1.08 } : {}}
            transition={{ duration: reduced ? 0.5 : 2.6, ease: [0.22, 1, 0.36, 1] }}
          />
          <div className="intro__content">
            <motion.div
              className="intro__word"
              initial="hidden"
              animate={started ? 'visible' : 'hidden'}
              variants={{
                hidden: {},
                visible: { transition: { staggerChildren: reduced ? 0.01 : 0.085, delayChildren: reduced ? 0.1 : 0.7 } }
              }}
              aria-label="AFTERGLOW"
            >
              {WORD.split('').map((letter, index) => (
                <motion.span
                  key={`${letter}-${index}`}
                  className="intro__letter"
                  variants={{
                    hidden: { opacity: 0, filter: 'blur(18px)', y: 14 },
                    visible: { opacity: 1, filter: 'blur(0px)', y: 0 }
                  }}
                  transition={{ duration: reduced ? 0.2 : 1.15, ease: [0.22, 1, 0.36, 1] }}
                >
                  {letter}
                </motion.span>
              ))}
            </motion.div>
            <motion.p
              className="intro__tagline"
              initial={{ opacity: 0, y: 8 }}
              animate={started ? { opacity: 1, y: 0 } : {}}
              transition={{ delay: reduced ? 0.2 : 1.9, duration: reduced ? 0.2 : 1.1, ease: [0.22, 1, 0.36, 1] }}
            >
              Feel the music. See the moment.
            </motion.p>
          </div>
          <div className="intro__footer">
            <span className="intro__hint">Press anywhere to enter</span>
            <div className="intro__progress">
              <motion.span
                initial={{ scaleX: 0 }}
                animate={started ? { scaleX: 1 } : {}}
                transition={{ duration: reduced ? 1.4 : 3.4, ease: [0.4, 0, 0.2, 1] }}
              />
            </div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
