import { motion, type Variants } from 'framer-motion';
import type { AnimationStyle } from '../../shared/schema';
import type { MotionProfile } from '../animation/motion';

export type KineticWord = {
  text: string;
  emphasis?: boolean;
};

type Props = {
  lines: KineticWord[][];
  style: AnimationStyle;
  profile: MotionProfile;
  className?: string;
  delay?: number;
  as?: 'span' | 'div';
};

function variantsFor(style: AnimationStyle, profile: MotionProfile): Variants {
  if (style === 'blur') {
    return {
      hidden: {
        opacity: 0,
        y: profile.distance,
        filter: `blur(${profile.blur}px)`,
        scale: 1.015
      },
      visible: {
        opacity: 1,
        y: 0,
        filter: 'blur(0px)',
        scale: 1,
        transition: { duration: profile.duration, ease: [0.22, 1, 0.36, 1] }
      }
    };
  }
  if (style === 'rise') {
    return {
      hidden: { opacity: 0, y: profile.distance * 1.3 },
      visible: {
        opacity: 1,
        y: 0,
        transition: { duration: profile.duration * 0.9, ease: [0.22, 1, 0.36, 1] }
      }
    };
  }
  if (style === 'scale') {
    return {
      hidden: { opacity: 0, scale: 0.82, filter: `blur(${profile.blur * 0.4}px)` },
      visible: {
        opacity: 1,
        scale: 1,
        filter: 'blur(0px)',
        transition: { duration: profile.duration, ease: [0.16, 1, 0.3, 1] }
      }
    };
  }
  if (style === 'tracking') {
    return {
      hidden: { opacity: 0, letterSpacing: '0.22em', filter: `blur(${profile.blur * 0.5}px)` },
      visible: {
        opacity: 1,
        letterSpacing: '0em',
        filter: 'blur(0px)',
        transition: { duration: profile.duration * 1.25, ease: [0.22, 1, 0.36, 1] }
      }
    };
  }
  return {
    hidden: { opacity: 0, clipPath: 'inset(0 0 112% 0)', y: profile.distance * 0.5 },
    visible: {
      opacity: 1,
      clipPath: 'inset(0 0 0% 0)',
      y: 0,
      transition: { duration: profile.duration, ease: [0.22, 1, 0.36, 1] }
    }
  };
}

/** Word-by-word kinetic typography with emphasis tokens. */
export function KineticText({ lines, style, profile, className, delay = 0, as = 'span' }: Props) {
  const variants = variantsFor(style, profile);
  const Element = as === 'div' ? motion.div : motion.span;
  let wordIndex = 0;
  const plain = lines.map((line) => line.map((word) => word.text).join(' ')).join(' ');

  return (
    <Element className={`kinetic ${className ?? ''}`} aria-label={plain}>
      <span className="sr-only">{plain}</span>
      {lines.map((line, lineIndex) => (
        <span className="kinetic__line" key={`${lineIndex}-${line.map((word) => word.text).join('-')}`} aria-hidden="true">
          {line.map((word, index) => {
            const currentIndex = wordIndex;
            wordIndex += 1;
            return (
              <motion.span
                key={`${index}-${word.text}`}
                className={`kinetic__word${word.emphasis ? ' kinetic__word--emphasis' : ''}`}
                variants={variants}
                initial="hidden"
                animate="visible"
                transition={{
                  delay: delay + currentIndex * profile.stagger
                }}
              >
                {word.text}
                {index < line.length - 1 ? '\u00A0' : ''}
              </motion.span>
            );
          })}
        </span>
      ))}
    </Element>
  );
}

/** Turns `Hold the *light*` into typed words. */
export function wordsFromLine(line: string): KineticWord[] {
  const words: KineticWord[] = [];
  let emphasis = false;
  let buffer = '';
  const push = () => {
    if (!buffer) return;
    for (const piece of buffer.split(/\s+/)) {
      if (piece) words.push({ text: piece, emphasis });
    }
    buffer = '';
  };
  for (const character of line) {
    if (character === '*') {
      push();
      emphasis = !emphasis;
    } else {
      buffer += character;
    }
  }
  push();
  return words;
}

export function linesFromVerse(lines: string[]): KineticWord[][] {
  return lines.map((line) => wordsFromLine(line));
}

export function titleWords(title: string, emphasizeLast = true): KineticWord[][] {
  const clean = title.replace(/[*]/g, '').trim();
  const pieces = clean.split(/\s+/).filter(Boolean);
  if (pieces.length === 0) return [[{ text: 'UNTITLED' }]];
  return [
    pieces.map((word, index) => ({
      text: word,
      emphasis: emphasizeLast && pieces.length > 1 && index === pieces.length - 1
    }))
  ];
}

export function splitTitleLines(title: string, maxWordsPerLine = 3): KineticWord[][] {
  const clean = title.replace(/[*]/g, '').trim();
  const pieces = clean.split(/\s+/).filter(Boolean);
  if (pieces.length === 0) return [[{ text: 'UNTITLED' }]];
  const lines: KineticWord[][] = [];
  for (let index = 0; index < pieces.length; index += maxWordsPerLine) {
    lines.push(
      pieces.slice(index, index + maxWordsPerLine).map((word, wordIndex, arr) => ({
        text: word,
        emphasis: index + wordIndex === pieces.length - 1 && pieces.length > 1 && arr.length > 0
      }))
    );
  }
  return lines;
}
