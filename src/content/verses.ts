export type Verse = {
  /** `|` separates lines, *asterisks* mark an emphasis word. */
  text: string;
  attribution: 'original';
};

/**
 * Original AFTERGLOW interstitial writing. These are never presented as song
 * lyrics and are not derived from any recording.
 */
export const VERSES: Verse[] = [
  { text: 'Hold the *light*|a little longer', attribution: 'original' },
  { text: 'Some nights|are made of *gold*|and smoke', attribution: 'original' },
  { text: 'Let the room|turn slowly|into *amber*', attribution: 'original' },
  { text: 'Stay|while the world|goes *quiet*', attribution: 'original' },
  { text: 'Everything softens|in the warm *dark*', attribution: 'original' },
  { text: 'The night|keeps its own *time*', attribution: 'original' },
  { text: 'Nothing to do|but *listen*', attribution: 'original' },
  { text: 'We are here|in the *afterglow*', attribution: 'original' },
  { text: 'Let the last light|find you|*slowly*', attribution: 'original' },
  { text: 'A quiet room|a loud *feeling*', attribution: 'original' }
];

export const IDLE_LINES = [
  { text: 'The room is *listening*', attribution: 'original' as const },
  { text: 'Waiting for|the first *note*', attribution: 'original' as const },
  { text: 'Silence|can be *beautiful*', attribution: 'original' as const }
];

export function verseLines(text: string): string[] {
  return text.split('|');
}

/** Splits a line into plain and emphasized segments. */
export function emphasize(line: string): { text: string; emphasis: boolean }[] {
  const parts: { text: string; emphasis: boolean }[] = [];
  let cursor = 0;
  const regex = /\*([^*]+)\*/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(line)) !== null) {
    if (match.index > cursor) parts.push({ text: line.slice(cursor, match.index), emphasis: false });
    parts.push({ text: match[1], emphasis: true });
    cursor = match.index + match[0].length;
  }
  if (cursor < line.length) parts.push({ text: line.slice(cursor), emphasis: false });
  return parts.filter((part) => part.text.length > 0);
}

export function verseForKey(key: number): Verse {
  const index = ((key % VERSES.length) + VERSES.length) % VERSES.length;
  return VERSES[index];
}

export function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
