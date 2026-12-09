import { app, safeStorage } from 'electron';
import fs from 'node:fs';
import path from 'node:path';

export type StoredTokens = {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  scope: string;
  clientId: string;
};

/**
 * Tokens are encrypted with the Windows DPAPI through Electron safeStorage.
 * If OS encryption is unavailable the session is kept in memory only and the
 * UI is told that persistence is disabled.
 */
export class TokenStore {
  private readonly file: string;
  private memory: StoredTokens | null = null;
  readonly encryptionAvailable: boolean;

  constructor() {
    this.file = path.join(app.getPath('userData'), 'spotify-tokens.bin');
    this.encryptionAvailable = safeStorage.isEncryptionAvailable();
  }

  load(): StoredTokens | null {
    if (this.memory) return this.memory;
    if (!this.encryptionAvailable || !fs.existsSync(this.file)) return null;
    try {
      const encrypted = fs.readFileSync(this.file);
      const json = safeStorage.decryptString(encrypted);
      const parsed = JSON.parse(json) as StoredTokens;
      if (!parsed.accessToken || !parsed.refreshToken || typeof parsed.expiresAt !== 'number') return null;
      this.memory = parsed;
      return parsed;
    } catch {
      console.warn('[tokens] could not decrypt stored session');
      return null;
    }
  }

  save(tokens: StoredTokens): void {
    this.memory = tokens;
    if (!this.encryptionAvailable) return;
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      const encrypted = safeStorage.encryptString(JSON.stringify(tokens));
      const tmp = `${this.file}.tmp`;
      fs.writeFileSync(tmp, encrypted);
      fs.renameSync(tmp, this.file);
    } catch (error) {
      console.error('[tokens] failed to persist encrypted session', error);
    }
  }

  clear(): void {
    this.memory = null;
    try {
      if (fs.existsSync(this.file)) fs.rmSync(this.file, { force: true });
    } catch (error) {
      console.warn('[tokens] failed to remove token file', error);
    }
  }
}
