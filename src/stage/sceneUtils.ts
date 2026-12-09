import type { StageRole, StageSnapshot } from '../shared/schema';
import { hashString, IDLE_LINES, VERSES, verseLines } from '../content/verses';
import { trackIdentity } from '../shared/scene';

export function effectiveRole(snapshot: StageSnapshot, role: StageRole): StageRole {
  if (snapshot.layout === 'mirrored') return 'primary';
  return role;
}

export function sceneOffset(snapshot: StageSnapshot, role: StageRole): number {
  if (snapshot.layout === 'independent' && role === 'secondary') return 2;
  return 0;
}

export function isExtendedContinuation(snapshot: StageSnapshot, role: StageRole): boolean {
  return snapshot.layout === 'extended' && role === 'secondary';
}

export function verseFor(snapshot: StageSnapshot, unit: number, role: StageRole) {
  const base = hashString(trackIdentity(snapshot.track));
  const index = (base + unit * 3 + (isExtendedContinuation(snapshot, role) ? 1 : 0)) % VERSES.length;
  const verse = VERSES[index];
  const lines = verseLines(verse.text);
  if (isExtendedContinuation(snapshot, role) && lines.length > 1) {
    return { verse, lines: lines.slice(Math.ceil(lines.length / 2)), index, continued: true };
  }
  if (isExtendedContinuation(snapshot, role)) {
    return { verse, lines, index, continued: false };
  }
  return { verse, lines, index, continued: false };
}

export function idleVerseFor(unit: number, role: StageRole) {
  const index = Math.abs(unit + (role === 'secondary' ? 1 : 0)) % IDLE_LINES.length;
  const entry = IDLE_LINES[index];
  return { text: entry.text, lines: verseLines(entry.text), index };
}

export function labelWithIndex(scene: number, label: string): { index: string; label: string } {
  return { index: `0${scene + 1}`, label };
}

export function artistText(artists: string[]): string {
  return artists.length > 0 ? artists.join(' / ') : 'Unknown artist';
}

export function albumText(album: string): string {
  return album && album.length > 0 ? album : 'Single';
}

export function visualSizeClass(text: string): string {
  const length = text.trim().length;
  if (length > 42) return 'type--tiny-title';
  if (length > 28) return 'type--long-title';
  if (length > 16) return 'type--medium-title';
  return 'type--short-title';
}

export function lastWord(text: string): string {
  const pieces = text.trim().split(/\s+/);
  return pieces[pieces.length - 1] ?? text;
}

export function displayRoleLabel(role: StageRole): string {
  if (role === 'secondary') return 'SECONDARY CANVAS';
  if (role === 'preview') return 'PREVIEW';
  return 'PRIMARY CANVAS';
}
