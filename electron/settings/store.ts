import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_SETTINGS, SettingsPatchSchema, SettingsSchema, type Settings } from '../../src/shared/schema';

/**
 * Validated, atomically-written local settings. Lives in the main process; the
 * renderer can only read and patch through the narrow IPC bridge.
 */
export class SettingsStore {
  private settings: Settings;
  private readonly file: string;
  private saveTimer: NodeJS.Timeout | null = null;
  private readonly listeners = new Set<(settings: Settings) => void>();

  constructor() {
    this.file = path.join(app.getPath('userData'), 'settings.json');
    this.settings = this.load();
  }

  private load(): Settings {
    try {
      if (!fs.existsSync(this.file)) return { ...DEFAULT_SETTINGS };
      const parsed = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      const result = SettingsSchema.safeParse(parsed);
      if (result.success) return result.data;
      console.warn('[settings] invalid settings file, using defaults');
      return { ...DEFAULT_SETTINGS };
    } catch (error) {
      console.warn('[settings] could not read settings', error);
      return { ...DEFAULT_SETTINGS };
    }
  }

  get(): Settings {
    return this.settings;
  }

  update(patch: unknown): Settings {
    const validPatch = SettingsPatchSchema.parse(patch);
    const next = SettingsSchema.parse({ ...this.settings, ...validPatch });
    this.settings = next;
    this.scheduleSave();
    for (const listener of this.listeners) listener(next);
    return next;
  }

  reset(): Settings {
    this.settings = { ...DEFAULT_SETTINGS };
    this.scheduleSave();
    for (const listener of this.listeners) listener(this.settings);
    return this.settings;
  }

  onChange(listener: (settings: Settings) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private scheduleSave(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.flush(), 250);
  }

  flush(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      const tmp = `${this.file}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.settings, null, 2), 'utf8');
      fs.renameSync(tmp, this.file);
    } catch (error) {
      console.error('[settings] failed to persist settings', error);
    }
  }
}
