import { BrowserWindow, powerSaveBlocker } from 'electron';
import path from 'node:path';
import type { DisplayInfo, Settings, StageOpenOptions, StageOpenResult, StageRole, StageSnapshot } from '../../src/shared/schema';
import { resolveStageDisplays } from '../../src/shared/displays';
import { IPC } from '../../src/shared/channels';
import type { DisplayService } from '../displays/service';
import type { SettingsStore } from '../settings/store';
import type { StageState } from '../stage/state';

type StageWindowInfo = {
  window: BrowserWindow;
  role: StageRole;
  displayId: string;
};

type WindowManagerOptions = {
  preloadPath: string;
  devServerUrl?: string;
  indexHtml: string;
  iconPath: string;
  displayService: DisplayService;
  settingsStore: SettingsStore;
  stageState: StageState;
  testWindowed: boolean;
};

export class WindowManager {
  private dashboard: BrowserWindow | null = null;
  private readonly stageWindows = new Map<number, StageWindowInfo>();
  private readonly closingIds = new Set<number>();
  private stageActive = false;
  private sleepBlockerId: number | null = null;
  private lastDisplaySignature = '';
  private reconcileTimer: NodeJS.Timeout | null = null;

  constructor(private readonly options: WindowManagerOptions) {
    options.displayService.onChange((displays) => {
      this.broadcastDisplays(displays);
      this.reconcile();
    });
    options.settingsStore.onChange((settings) => this.handleSettings(settings));
    options.stageState.onChange(() => this.broadcastStageState());
  }

  /* ---------------------------------------------------------------- */
  /*  Shared window preferences                                        */
  /* ---------------------------------------------------------------- */

  private webPreferences() {
    return {
      preload: this.options.preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: false,
      devTools: !process.env.AFTERGLOW_PROD_DEVTOOLS_DISABLED
    };
  }

  private stageUrl(): { url: string } | { file: string; hash: string } {
    if (this.options.devServerUrl) return { url: `${this.options.devServerUrl}#/stage` };
    return { file: this.options.indexHtml, hash: '/stage' };
  }

  private async loadStage(window: BrowserWindow): Promise<void> {
    const target = this.stageUrl();
    if ('url' in target) await window.loadURL(target.url);
    else await window.loadFile(target.file, { hash: target.hash });
  }

  /* ---------------------------------------------------------------- */
  /*  Dashboard                                                        */
  /* ---------------------------------------------------------------- */

  createDashboard(): BrowserWindow {
    if (this.dashboard && !this.dashboard.isDestroyed()) {
      this.dashboard.show();
      this.dashboard.focus();
      return this.dashboard;
    }

    const window = new BrowserWindow({
      width: 1460,
      height: 940,
      minWidth: 1080,
      minHeight: 720,
      show: false,
      frame: false,
      backgroundColor: '#070403',
      title: 'AFTERGLOW',
      icon: this.options.iconPath,
      autoHideMenuBar: true,
      roundedCorners: true,
      webPreferences: this.webPreferences()
    });

    window.setMenuBarVisibility(false);
    this.dashboard = window;

    if (this.options.devServerUrl) {
      void window.loadURL(`${this.options.devServerUrl}#/`);
    } else {
      void window.loadFile(this.options.indexHtml, { hash: '/' });
    }

    window.once('ready-to-show', () => {
      window.show();
      window.focus();
      this.sendStageStateTo(window);
    });

    window.on('enter-full-screen', () => window.webContents.send(IPC.windowFullscreenChanged, true));
    window.on('leave-full-screen', () => window.webContents.send(IPC.windowFullscreenChanged, false));

    window.on('closed', () => {
      if (this.dashboard === window) this.dashboard = null;
    });

    return window;
  }

  getDashboard(): BrowserWindow | null {
    return this.dashboard && !this.dashboard.isDestroyed() ? this.dashboard : null;
  }

  /* ---------------------------------------------------------------- */
  /*  Stage lifecycle                                                  */
  /* ---------------------------------------------------------------- */

  openStage(overrides: StageOpenOptions = {}): StageOpenResult {
    const patch: Record<string, unknown> = {};
    if (overrides.mode) patch.mode = overrides.mode;
    if (overrides.layout) patch.displayLayout = overrides.layout;
    if (typeof overrides.secondary === 'boolean') patch.secondaryEnabled = overrides.secondary;
    if (overrides.primaryDisplayId !== undefined) {
      if (overrides.primaryDisplayId === null) {
        patch.primaryDisplayId = null;
      } else if (this.options.displayService.find(overrides.primaryDisplayId)) {
        patch.primaryDisplayId = overrides.primaryDisplayId;
      }
    }
    if (overrides.secondaryDisplayId !== undefined) {
      if (overrides.secondaryDisplayId === null) {
        patch.secondaryDisplayId = null;
      } else if (this.options.displayService.find(overrides.secondaryDisplayId)) {
        patch.secondaryDisplayId = overrides.secondaryDisplayId;
      }
    }
    if (Object.keys(patch).length > 0) {
      try {
        this.options.settingsStore.update(patch);
      } catch (error) {
        return {
          ok: false,
          windows: 0,
          error: error instanceof Error ? error.message : 'Invalid stage settings.'
        };
      }
    }

    const displays = this.options.displayService.list();
    if (displays.length === 0) {
      return { ok: false, windows: 0, error: 'No displays were detected.' };
    }

    if (!this.stageActive) {
      this.stageActive = true;
      this.options.stageState.beginSession();
    }

    const settings = this.options.settingsStore.get();
    this.lastRoleSettings = `${settings.primaryDisplayId}:${settings.secondaryDisplayId}:${settings.secondaryEnabled}`;
    const created = this.reconcile();
    this.startSleepBlocker();
    this.lastDisplaySignature = this.displaySignature();

    if (created === 0 && this.stageWindows.size === 0) {
      this.stageActive = false;
      return { ok: false, windows: 0, error: 'Could not open a display window.' };
    }

    return { ok: true, windows: this.stageWindows.size, error: null };
  }

  closeStage(focusDashboard = true): void {
    this.stageActive = false;
    this.destroyStageWindows();
    this.stopSleepBlocker();
    const dashboard = this.getDashboard();
    if (dashboard) {
      dashboard.webContents.send(IPC.stageClosed);
      if (focusDashboard) {
        dashboard.show();
        dashboard.focus();
      }
    }
  }

  isStageActive(): boolean {
    return this.stageActive;
  }

  private destroyStageWindows(): void {
    for (const info of [...this.stageWindows.values()]) {
      this.closingIds.add(info.window.id);
      info.window.destroy();
    }
    this.stageWindows.clear();
  }

  private displaySignature(): string {
    return this.options.displayService
      .list()
      .map((display) => `${display.id}:${display.width}x${display.height}:${display.boundsX},${display.boundsY}`)
      .join('|');
  }

  private reconcile(): number {
    if (this.reconcileTimer) {
      clearTimeout(this.reconcileTimer);
      this.reconcileTimer = null;
    }

    const displays = this.options.displayService.list();
    const settings = this.options.settingsStore.get();

    if (!this.stageActive) {
      this.broadcastStageState();
      return 0;
    }

    const resolved = resolveStageDisplays(displays, {
      primaryDisplayId: settings.primaryDisplayId,
      secondaryDisplayId: settings.secondaryDisplayId,
      secondaryEnabled: settings.secondaryEnabled
    });

    const desired = new Map<StageRole, DisplayInfo>();
    if (resolved.primary) desired.set('primary', resolved.primary);
    if (resolved.secondary) desired.set('secondary', resolved.secondary);

    if (!resolved.primary) {
      this.destroyStageWindows();
      this.stopSleepBlocker();
      this.broadcastStageState();
      return 0;
    }

    // Remove windows whose role is no longer wanted or whose display changed.
    for (const [id, info] of [...this.stageWindows.entries()]) {
      const wanted = desired.get(info.role);
      if (!wanted || wanted.id !== info.displayId) {
        this.closingIds.add(id);
        info.window.destroy();
        this.stageWindows.delete(id);
      }
    }

    let created = 0;
    for (const role of ['primary', 'secondary'] as StageRole[]) {
      const display = desired.get(role);
      if (!display) continue;
      const existing = [...this.stageWindows.values()].find((info) => info.role === role);
      if (existing) {
        this.positionStageWindow(existing, display);
        continue;
      }
      this.createStageWindow(role, display);
      created += 1;
    }

    this.startSleepBlocker();
    this.broadcastStageState();
    return created;
  }

  private positionStageWindow(info: StageWindowInfo, display: DisplayInfo): void {
    if (info.window.isDestroyed()) return;
    if (this.options.testWindowed) {
      const width = Math.min(1600, Math.max(900, display.boundsWidth - 80));
      const height = Math.round(width * 0.5625);
      info.window.setBounds({
        x: display.boundsX + Math.round((display.boundsWidth - width) / 2),
        y: display.boundsY + Math.round((display.boundsHeight - height) / 2),
        width,
        height
      });
    } else {
      info.window.setBounds({
        x: display.boundsX,
        y: display.boundsY,
        width: display.boundsWidth,
        height: display.boundsHeight
      });
      if (!info.window.isFullScreen()) info.window.setFullScreen(true);
    }
  }

  private createStageWindow(role: StageRole, display: DisplayInfo): void {
    const window = new BrowserWindow({
      x: display.boundsX,
      y: display.boundsY,
      width: display.boundsWidth,
      height: display.boundsHeight,
      show: false,
      frame: false,
      fullscreen: false,
      backgroundColor: '#050302',
      title: `AFTERGLOW — ${role === 'primary' ? 'Primary' : 'Secondary'}`,
      icon: this.options.iconPath,
      autoHideMenuBar: true,
      hasShadow: false,
      skipTaskbar: this.options.testWindowed,
      enableLargerThanScreen: true,
      webPreferences: { ...this.webPreferences(), backgroundThrottling: false }
    });

    window.setMenu(null);
    window.setMenuBarVisibility(false);
    window.setFullScreenable(true);

    const info: StageWindowInfo = { window, role, displayId: display.id };
    this.stageWindows.set(window.id, info);

    void this.loadStage(window).catch((error) => {
      console.error('[stage] failed to load stage window', error);
    });

    window.webContents.on('did-finish-load', () => {
      this.sendStageStateTo(window);
    });

    window.once('ready-to-show', () => {
      this.positionStageWindow(info, display);
      if (!this.options.testWindowed) {
        window.setFullScreen(true);
      }
      window.show();
      if (role === 'primary') window.focus();
    });

    window.on('closed', () => {
      this.stageWindows.delete(window.id);
      const intentional = this.closingIds.delete(window.id);
      if (!intentional) {
        // The viewer closed a display window directly (Alt+F4 and similar).
        this.stageActive = false;
        this.destroyStageWindows();
        this.stopSleepBlocker();
        const dashboard = this.getDashboard();
        if (dashboard) {
          dashboard.webContents.send(IPC.stageClosed);
          dashboard.show();
          dashboard.focus();
        }
      }
    });
  }

  private handleSettings(settings: Settings): void {
    const signature = this.displaySignature();
    const roleSettings = `${settings.primaryDisplayId}:${settings.secondaryDisplayId}:${settings.secondaryEnabled}`;
    if (this.stageActive && (signature !== this.lastDisplaySignature || roleSettings !== this.lastRoleSettings)) {
      this.lastDisplaySignature = signature;
      this.lastRoleSettings = roleSettings;
      this.reconcile();
    }
    this.broadcastStageState();
  }

  private lastRoleSettings = '';

  /* ---------------------------------------------------------------- */
  /*  State fan-out                                                    */
  /* ---------------------------------------------------------------- */

  private sendStageStateTo(window: BrowserWindow): void {
    if (window.isDestroyed()) return;
    const entry = this.findStageEntry(window);
    let snapshot: StageSnapshot;
    if (entry) {
      snapshot = this.options.stageState.snapshot(
        entry.role,
        entry.displayId,
        this.options.displayService.labelFor(entry.displayId)
      );
    } else {
      snapshot = this.options.stageState.snapshot('preview', null, null);
    }
    try {
      window.webContents.send(IPC.stageState, snapshot);
    } catch {
      /* window may be closing */
    }
  }

  broadcastStageState(): void {
    for (const info of this.stageWindows.values()) {
      this.sendStageStateTo(info.window);
    }
    const dashboard = this.getDashboard();
    if (dashboard) this.sendStageStateTo(dashboard);
  }

  broadcastSettings(settings: Settings): void {
    for (const info of this.stageWindows.values()) {
      if (!info.window.isDestroyed()) info.window.webContents.send(IPC.settingsChanged, settings);
    }
    const dashboard = this.getDashboard();
    if (dashboard) dashboard.webContents.send(IPC.settingsChanged, settings);
  }

  broadcastDisplays(displays: DisplayInfo[]): void {
    const dashboard = this.getDashboard();
    if (dashboard) dashboard.webContents.send(IPC.displaysChanged, displays);
  }

  broadcastSpotifyStatus(status: unknown): void {
    const dashboard = this.getDashboard();
    if (dashboard) dashboard.webContents.send(IPC.spotifyStatusChanged, status);
  }

  broadcastTrack(track: unknown): void {
    const dashboard = this.getDashboard();
    if (dashboard) dashboard.webContents.send(IPC.spotifyTrackChanged, track);
  }

  getStageSnapshotForSender(webContentsId: number): StageSnapshot | null {
    const stage = [...this.stageWindows.values()].find((info) => info.window.webContents.id === webContentsId);
    if (stage) {
      return this.options.stageState.snapshot(
        stage.role,
        stage.displayId,
        this.options.displayService.labelFor(stage.displayId)
      );
    }
    const dashboard = this.getDashboard();
    if (dashboard && dashboard.webContents.id === webContentsId) {
      return this.options.stageState.snapshot('preview', null, null);
    }
    return null;
  }

  findStageEntry(window: BrowserWindow): StageWindowInfo | undefined {
    return this.stageWindows.get(window.id);
  }

  isStageWindow(webContentsId: number): boolean {
    return [...this.stageWindows.values()].some((info) => info.window.webContents.id === webContentsId);
  }

  isKnownWindow(webContentsId: number): boolean {
    const dashboard = this.getDashboard();
    if (dashboard && dashboard.webContents.id === webContentsId) return true;
    return this.isStageWindow(webContentsId);
  }

  /* ---------------------------------------------------------------- */
  /*  Sleep prevention                                                 */
  /* ---------------------------------------------------------------- */

  private startSleepBlocker(): void {
    if (this.sleepBlockerId !== null && powerSaveBlocker.isStarted(this.sleepBlockerId)) return;
    this.sleepBlockerId = powerSaveBlocker.start('prevent-display-sleep');
  }

  private stopSleepBlocker(): void {
    if (this.sleepBlockerId !== null && powerSaveBlocker.isStarted(this.sleepBlockerId)) {
      powerSaveBlocker.stop(this.sleepBlockerId);
    }
    this.sleepBlockerId = null;
  }

  /* ---------------------------------------------------------------- */
  /*  Misc                                                             */
  /* ---------------------------------------------------------------- */

  iconPath(): string {
    return this.options.iconPath;
  }

  preloadPath(): string {
    return path.normalize(this.options.preloadPath);
  }

  dispose(): void {
    if (this.reconcileTimer) clearTimeout(this.reconcileTimer);
    this.stopSleepBlocker();
    this.destroyStageWindows();
    if (this.dashboard && !this.dashboard.isDestroyed()) this.dashboard.destroy();
    this.dashboard = null;
  }
}
