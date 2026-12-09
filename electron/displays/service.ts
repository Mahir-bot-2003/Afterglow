import { screen, type Display } from 'electron';
import type { DisplayInfo } from '../../src/shared/schema';
import { displayLabel as makeLabel } from '../../src/shared/displays';

/**
 * Thin Electron adapter around the screen API. All layout decisions live in
 * src/shared/displays.ts so they remain testable.
 */
export class DisplayService {
  private readonly listeners = new Set<(displays: DisplayInfo[]) => void>();
  private debounce: NodeJS.Timeout | null = null;

  constructor() {
    const notify = () => this.scheduleNotify();
    screen.on('display-added', notify);
    screen.on('display-removed', notify);
    screen.on('display-metrics-changed', notify);
  }

  private scheduleNotify(): void {
    if (this.debounce) clearTimeout(this.debounce);
    this.debounce = setTimeout(() => {
      const displays = this.list();
      for (const listener of this.listeners) listener(displays);
    }, 350);
  }

  onChange(listener: (displays: DisplayInfo[]) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  raw(): Display[] {
    return screen.getAllDisplays();
  }

  primaryRaw(): Display {
    return screen.getPrimaryDisplay();
  }

  list(): DisplayInfo[] {
    const primaryId = String(screen.getPrimaryDisplay().id);
    return screen.getAllDisplays().map((display, index) => this.mapDisplay(display, index, primaryId));
  }

  private mapDisplay(display: Display, index: number, primaryId: string): DisplayInfo {
    const width = Math.round(display.bounds.width * display.scaleFactor);
    const height = Math.round(display.bounds.height * display.scaleFactor);
    const info: DisplayInfo = {
      id: String(display.id),
      label: '',
      width,
      height,
      scaleFactor: display.scaleFactor,
      rotation: display.rotation,
      primary: String(display.id) === primaryId,
      orientation: display.bounds.width >= display.bounds.height ? 'landscape' : 'portrait',
      boundsX: display.bounds.x,
      boundsY: display.bounds.y,
      boundsWidth: display.bounds.width,
      boundsHeight: display.bounds.height
    };
    info.label = makeLabel(info, index);
    return info;
  }

  find(id: string | null | undefined): DisplayInfo | null {
    if (!id) return null;
    return this.list().find((display) => display.id === id) ?? null;
  }

  labelFor(id: string | null): string {
    const displays = this.list();
    const index = displays.findIndex((display) => display.id === id);
    return index >= 0 ? `Display ${index + 1}` : 'Display';
  }

  dispose(): void {
    if (this.debounce) clearTimeout(this.debounce);
    this.listeners.clear();
  }
}
