import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';

let stream: fs.WriteStream | null = null;

function ensureStream(): fs.WriteStream | null {
  if (stream) return stream;
  try {
    const dir = path.join(app.getPath('userData'), 'logs');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, 'afterglow.log');
    if (fs.existsSync(file) && fs.statSync(file).size > 1_500_000) {
      fs.renameSync(file, `${file}.1`);
    }
    stream = fs.createWriteStream(file, { flags: 'a' });
    return stream;
  } catch {
    return null;
  }
}

function write(level: 'info' | 'warn' | 'error', message: string, detail?: unknown): void {
  const line = `[${new Date().toISOString()}] ${level.toUpperCase()} ${message}${
    detail ? ` ${detail instanceof Error ? detail.message : typeof detail === 'string' ? detail : ''}` : ''
  }\n`;
  if (process.env.NODE_ENV !== 'production') {
    console[level === 'info' ? 'log' : level](message, detail ?? '');
  }
  const output = ensureStream();
  output?.write(line);
}

export const log = {
  info: (message: string, detail?: unknown) => write('info', message, detail),
  warn: (message: string, detail?: unknown) => write('warn', message, detail),
  error: (message: string, detail?: unknown) => write('error', message, detail)
};
