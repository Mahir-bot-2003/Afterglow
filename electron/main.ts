import { app, dialog, powerMonitor, session } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import { SettingsStore } from './settings/store';
import { TokenStore } from './spotify/tokenStore';
import { SpotifyService } from './spotify/service';
import { DisplayService } from './displays/service';
import { StageState } from './stage/state';
import { WindowManager } from './windows/manager';
import { registerIpc } from './ipc/register';
import { hardenSession, hardenWebContents } from './security/harden';
import { log } from './logger';

app.setName('AFTERGLOW');
app.setAppUserModelId('com.afterglow.app');

const isCapture = Boolean(process.env.AFTERGLOW_CAPTURE || process.env.AFTERGLOW_E2E);
const isPackaged = app.isPackaged;
const devServerUrl =
  !isPackaged && process.env.VITE_DEV_SERVER_URL && /^https?:\/\/(127\.0\.0\.1|localhost):\d+/.test(process.env.VITE_DEV_SERVER_URL)
    ? process.env.VITE_DEV_SERVER_URL.replace(/\/$/, '')
    : undefined;

if (process.env.AFTERGLOW_USER_DATA) {
  app.setPath('userData', path.resolve(process.env.AFTERGLOW_USER_DATA));
}

let mainWindowManager: WindowManager | null = null;
let settingsStore: SettingsStore | null = null;
let spotifyService: SpotifyService | null = null;
let displayService: DisplayService | null = null;
let quitting = false;

const singleInstance = !isCapture ? app.requestSingleInstanceLock() : true;
if (!singleInstance) {
  app.quit();
} else {
  app.on('second-instance', () => {
    mainWindowManager?.createDashboard();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });

  app.on('before-quit', () => {
    quitting = true;
    try {
      spotifyService?.shutdown();
      settingsStore?.flush();
      mainWindowManager?.dispose();
    } catch (error) {
      log.warn('Error during shutdown', error);
    }
  });

  app.on('render-process-gone', (_event, _contents, details) => {
    log.error('Renderer process ended', details.reason);
  });

  app.on('child-process-gone', (_event, details) => {
    log.error('Child process ended', details.reason);
  });

  process.on('unhandledRejection', (reason) => {
    log.error('Unhandled rejection', reason);
  });

  app
    .whenReady()
    .then(bootstrap)
    .catch((error) => {
      log.error('Startup failed', error);
      dialog.showErrorBox(
        'AFTERGLOW could not start',
        error instanceof Error ? error.message : 'An unexpected startup error occurred.'
      );
      app.quit();
    });
}

async function bootstrap(): Promise<void> {
  log.info('Starting AFTERGLOW', `packaged=${isPackaged} devServer=${devServerUrl ? 'yes' : 'no'}`);

  settingsStore = new SettingsStore();
  const tokenStore = new TokenStore();
  spotifyService = new SpotifyService(settingsStore, tokenStore);
  displayService = new DisplayService();
  const stageState = new StageState(settingsStore, spotifyService);

  app.on('web-contents-created', (_event, contents) => {
    hardenWebContents(contents);
  });

  hardenSession(session.defaultSession, devServerUrl);
  session.defaultSession.setSpellCheckerEnabled(false);

  const iconCandidates = isPackaged
    ? [path.join(process.resourcesPath, 'icon.ico'), path.join(process.resourcesPath, 'icon.png')]
    : [path.join(app.getAppPath(), 'build', 'icon.ico'), path.join(app.getAppPath(), 'build', 'icon.png')];
  const iconPath = iconCandidates.find((candidate) => fs.existsSync(candidate)) ?? iconCandidates[0];
  const windowManager = new WindowManager({
    preloadPath: path.join(__dirname, 'preload.cjs'),
    devServerUrl,
    indexHtml: path.join(app.getAppPath(), 'dist', 'index.html'),
    iconPath,
    displayService,
    settingsStore,
    stageState,
    testWindowed: process.env.AFTERGLOW_WINDOWED === '1'
  });
  mainWindowManager = windowManager;

  registerIpc({
    settings: settingsStore,
    spotify: spotifyService,
    tokenStore,
    displays: displayService,
    windows: windowManager
  });

  /* Fan-out of settings, Spotify and display state. */
  settingsStore.onChange((settings) => {
    windowManager.broadcastSettings(settings);
    spotifyService?.handleSettingsChanged();
    applyStartupPreference(settings.launchAtStartup);
  });

  spotifyService.onStatus((status) => {
    windowManager.broadcastSpotifyStatus(status);
  });

  spotifyService.onTrack((track) => {
    windowManager.broadcastTrack(track);
  });

  applyStartupPreference(settingsStore.get().launchAtStartup);
  windowManager.createDashboard();

  powerMonitor.on('suspend', () => {
    log.info('System suspended');
    spotifyService?.suspend();
  });

  powerMonitor.on('resume', () => {
    log.info('System resumed');
    void spotifyService?.resume();
  });

  app.on('activate', () => {
    mainWindowManager?.createDashboard();
  });

  try {
    await spotifyService.initialize();
  } catch (error) {
    log.warn('Spotify initialization failed', error);
  }

  if (!isPackaged && process.env.AFTERGLOW_AUTO_STAGE === '1') {
    setTimeout(() => {
      if (!quitting) mainWindowManager?.openStage();
    }, 900);
  }
}

function applyStartupPreference(enabled: boolean): void {
  if (!app.isPackaged) return;
  try {
    app.setLoginItemSettings({
      openAtLogin: enabled,
      path: process.execPath,
      args: ['--autostart']
    });
  } catch (error) {
    log.warn('Could not update startup preference', error);
  }
}
