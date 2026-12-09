/**
 * Smoke-test the packaged Windows build without Spotify.
 *
 *   npm run dist:win
 *   node scripts/smoke-packaged.mjs
 *
 * Launches release/win-unpacked/AFTERGLOW.exe with an isolated profile, checks
 * that the dashboard renders, then exits. It does not contact Spotify.
 */
import { _electron as electron } from 'playwright';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const executablePath = path.join(root, 'release', 'win-unpacked', 'AFTERGLOW.exe');

if (!fs.existsSync(executablePath)) {
  console.error(`[smoke] missing ${executablePath} — run "npm run dist:win" first.`);
  process.exit(1);
}

const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'afterglow-smoke-'));
const app = await electron.launch({
  executablePath,
  args: [],
  env: {
    ...process.env,
    AFTERGLOW_CAPTURE: '1',
    AFTERGLOW_WINDOWED: '1',
    AFTERGLOW_USER_DATA: userData
  }
});

try {
  const page = await app.firstWindow();
  await page.waitForSelector('.dashboard__greeting', { timeout: 30_000 });
  const title = await page.title();
  const track = await page.locator('.now-panel__title').innerText();
  console.log(`[smoke] packaged window "${title}" rendered; now panel: "${track}"`);
} finally {
  await app.close().catch(() => undefined);
  fs.rmSync(userData, { recursive: true, force: true });
}
