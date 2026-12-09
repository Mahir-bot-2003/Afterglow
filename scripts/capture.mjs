/**
 * Capture stills of the three surfaces for documentation.
 *
 *   npm run build
 *   node scripts/capture.mjs
 *
 * Runs the packaged renderer through Electron with clearly-labelled sample
 * metadata. Nothing is uploaded; screenshots land in docs/screenshots.
 */
import { _electron as electron } from 'playwright';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const output = path.join(root, 'docs', 'screenshots');
const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'afterglow-capture-'));

fs.mkdirSync(output, { recursive: true });

const app = await electron.launch({
  args: ['.'],
  cwd: root,
  env: {
    ...process.env,
    AFTERGLOW_CAPTURE: '1',
    AFTERGLOW_DEMO: '1',
    AFTERGLOW_WINDOWED: '1',
    AFTERGLOW_USER_DATA: userData
  }
});

const page = await app.firstWindow();
await page.waitForLoadState('domcontentloaded');
await page.evaluate(() => sessionStorage.setItem('afterglow:intro', 'seen'));
await page.reload();
await page.waitForSelector('.dashboard__greeting', { timeout: 20_000 });

await app.evaluate(({ BrowserWindow }) => {
  const dashboard = BrowserWindow.getAllWindows()[0];
  if (dashboard) {
    dashboard.setBounds({ width: 1600, height: 1000 });
    dashboard.center();
  }
});
await page.waitForTimeout(1400);
await page.screenshot({ path: path.join(output, 'dashboard.png') });

await page.locator('.dashboard__header-actions').getByRole('button', { name: 'Settings', exact: true }).click();
await page.waitForSelector('.settings-section');
await page.waitForTimeout(900);
await page.screenshot({ path: path.join(output, 'settings.png') });

await page.getByRole('button', { name: /^Displays/ }).first().click();
await page.waitForTimeout(700);
await page.screenshot({ path: path.join(output, 'settings-displays.png') });

await page.getByRole('button', { name: /^Text/ }).first().click();
await page.waitForTimeout(700);
await page.screenshot({ path: path.join(output, 'settings-text.png') });

await page.getByRole('button', { name: /^Spotify/ }).first().click();
await page.waitForTimeout(700);
await page.screenshot({ path: path.join(output, 'settings-spotify.png') });

await page.getByRole('button', { name: /Back to the room/i }).click();
await page.waitForSelector('.dashboard__greeting');
await page.locator('.dashboard__header-actions .button--primary').click();

let stagePage;
for (let attempt = 0; attempt < 40 && !stagePage; attempt += 1) {
  stagePage = app.windows().find((candidate) => candidate.url().includes('/stage'));
  if (!stagePage) await new Promise((resolve) => setTimeout(resolve, 250));
}
if (!stagePage) throw new Error('Stage window did not open');
await stagePage.waitForSelector('.stage-surface', { timeout: 20_000 });
await stagePage.mouse.move(20, 20);
await stagePage.waitForTimeout(1800);
await stagePage.screenshot({ path: path.join(output, 'stage-cinematic.png') });

for (const [key, name] of [
  ['3', 'stage-ambient'],
  ['4', 'stage-artwork'],
  ['2', 'stage-text']
]) {
  await stagePage.keyboard.press(key);
  await stagePage.waitForTimeout(1800);
  await stagePage.screenshot({ path: path.join(output, `${name}.png`) });
}

await app.close();
fs.rmSync(userData, { recursive: true, force: true });
console.log(`[capture] screenshots written to ${output}`);
