import { test, expect, _electron as electron, type ElectronApplication, type Page } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(__dirname, '..', '..');

let app: ElectronApplication;
let page: Page;
let userData: string;

async function skipIntro(target: Page): Promise<void> {
  await target.evaluate(() => sessionStorage.setItem('afterglow:intro', 'seen'));
  await target.reload();
  await target.waitForSelector('.dashboard__greeting', { timeout: 20_000 });
}

function modeCard(target: Page, label: string) {
  return target.locator('.mode-card').filter({ has: target.locator('.mode-card__name', { hasText: label }) });
}

test.beforeAll(async () => {
  userData = fs.mkdtempSync(path.join(os.tmpdir(), 'afterglow-e2e-'));
  app = await electron.launch({
    args: ['.'],
    cwd: root,
    env: {
      ...process.env,
      AFTERGLOW_E2E: '1',
      AFTERGLOW_DEMO: '1',
      AFTERGLOW_WINDOWED: '1',
      AFTERGLOW_USER_DATA: userData
    }
  });
  page = await app.firstWindow();
  await page.waitForLoadState('domcontentloaded');
  await skipIntro(page);
});

test.afterAll(async () => {
  await app?.close().catch(() => undefined);
  if (userData) fs.rmSync(userData, { recursive: true, force: true });
});

test('dashboard presents the room and sample metadata', async () => {
  await expect(page.locator('.dashboard__greeting')).toBeVisible();
  await expect(page.locator('.now-panel__title')).toHaveText('Velvet Hours');
  await expect(page.locator('.now-panel__artist')).toHaveText('Nova Vale');
  await expect(page.getByText('PREVIEW DATA', { exact: true })).toBeVisible();
  await expect(page.locator('.preview-stage .stage-surface')).toBeVisible();
  await expect(page.getByText(/No audio capture/i)).toBeVisible();
});

test('modes, themes and motion can be changed from the dashboard', async () => {
  await modeCard(page, 'Ambient').click();
  await expect(modeCard(page, 'Ambient')).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: 'Use Midnight theme' }).click();
  await expect(page.locator('.room-panel .chip')).toHaveText('Midnight');

  await page.getByRole('button', { name: 'Still', exact: true }).click();
  await expect(page.locator('.room-block__value')).toHaveText('Still');

  await modeCard(page, 'Cinematic').click();
});

test('settings routes expose every section', async () => {
  await page.locator('.dashboard__header-actions').getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page).toHaveURL(/\/settings\?section=appearance/);
  await expect(page.locator('.settings__nav-item.is-active .settings__nav-label')).toHaveText('Appearance');

  for (const section of ['Atmosphere', 'Typography', 'Displays', 'Spotify', 'Text', 'About']) {
    await page.getByRole('button', { name: new RegExp(`^${section}`) }).first().click();
    await expect(page.locator('.settings__nav-item.is-active .settings__nav-label')).toHaveText(section);
    if (section === 'Spotify') {
      await expect(page.getByText('http://127.0.0.1:8888/callback')).toBeVisible();
    }
  }

  await page.getByRole('button', { name: /Back to the room/i }).click();
  await expect(page.locator('.dashboard__greeting')).toBeVisible();
});

test('stage opens as a separate window and closes with Escape', async () => {
  await page.locator('.dashboard__header-actions .button--primary').click();

  let stagePage: Page | undefined;
  await expect
    .poll(
      async () => {
        const windows = app.windows();
        stagePage = windows.find((candidate) => candidate.url().includes('/stage'));
        return Boolean(stagePage);
      },
      { timeout: 20_000 }
    )
    .toBe(true);

  if (!stagePage) throw new Error('Stage window did not open');
  await stagePage.waitForSelector('.stage-surface', { timeout: 20_000 });
  await expect(stagePage.locator('.stage-hud')).toBeAttached();
  await expect(page.getByText('DISPLAYS LIVE')).toBeVisible();

  await stagePage.keyboard.press('Escape').catch(() => undefined);
  await expect.poll(() => app.windows().some((candidate) => candidate.url().includes('/stage'))).toBe(false);
  await expect(page.getByText('STANDBY', { exact: true })).toBeVisible();
});
