import { app, BrowserWindow, dialog, ipcMain, session, type IpcMainInvokeEvent, type OpenDialogOptions } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { z, type ZodTypeAny } from 'zod';
import { IPC } from '../../src/shared/channels';
import {
  ActionResponseSchema,
  PlaybackActionSchema,
  SettingsPatchSchema,
  StageOpenOptionsSchema,
  type ActionResponse
} from '../../src/shared/schema';
import type { DisplayService } from '../displays/service';
import type { SettingsStore } from '../settings/store';
import type { SpotifyService } from '../spotify/service';
import type { TokenStore } from '../spotify/tokenStore';
import type { WindowManager } from '../windows/manager';
import { openAllowedExternal } from '../security/harden';
import { log } from '../logger';

type Deps = {
  settings: SettingsStore;
  spotify: SpotifyService;
  tokenStore: TokenStore;
  displays: DisplayService;
  windows: WindowManager;
};

const ALLOWED_TEXT_EXTENSIONS = new Set(['.txt', '.lrc', '.md']);
const MAX_TEXT_BYTES = 200_000;

export function registerIpc(deps: Deps): void {
  const { settings, spotify, tokenStore, displays, windows } = deps;

  const handle = (
    channel: string,
    schema: ZodTypeAny | null,
    handler: (payload: unknown, event: IpcMainInvokeEvent) => unknown | Promise<unknown>
  ): void => {
    ipcMain.handle(channel, async (event, raw) => {
      if (!windows.isKnownWindow(event.sender.id)) {
        throw new Error('Unauthorized IPC sender.');
      }
      if (event.senderFrame && event.senderFrame !== event.sender.mainFrame) {
        throw new Error('IPC from a subframe is not allowed.');
      }
      const payload = schema ? schema.parse(raw) : undefined;
      return handler(payload, event);
    });
  };

  /* ---------------------------------------------------------------- */
  /*  Settings                                                         */
  /* ---------------------------------------------------------------- */

  handle(IPC.settingsGet, null, () => settings.get());
  handle(IPC.settingsUpdate, SettingsPatchSchema, (patch) => {
    const updated = settings.update(patch);
    return updated;
  });
  handle(IPC.settingsReset, null, () => settings.reset());

  /* ---------------------------------------------------------------- */
  /*  Displays                                                         */
  /* ---------------------------------------------------------------- */

  handle(IPC.displaysList, null, () => displays.list());

  /* ---------------------------------------------------------------- */
  /*  Stage                                                            */
  /* ---------------------------------------------------------------- */

  handle(IPC.stageOpen, StageOpenOptionsSchema, (options) => {
    return windows.openStage((options ?? {}) as z.infer<typeof StageOpenOptionsSchema>);
  });

  handle(IPC.stageClose, null, () => {
    windows.closeStage(true);
  });

  handle(IPC.stageIsOpen, null, () => windows.isStageActive());

  handle(IPC.stageGetState, null, (_payload, event) => {
    return windows.getStageSnapshotForSender(event.sender.id);
  });

  /* ---------------------------------------------------------------- */
  /*  Spotify                                                          */
  /* ---------------------------------------------------------------- */

  handle(IPC.spotifyStatus, null, () => spotify.getStatus());

  handle(IPC.spotifyConnect, z.object({ clientId: z.string().max(128).optional() }).nullish(), async (payload) => {
    const clientIdInput = payload as { clientId?: string } | null | undefined;
    if (clientIdInput?.clientId !== undefined) {
      settings.update({ spotifyClientId: clientIdInput.clientId.trim() });
    }
    return spotify.connect();
  });

  handle(IPC.spotifyConnectCancel, null, () => {
    spotify.cancelConnect();
  });

  handle(IPC.spotifyDisconnect, null, () => spotify.disconnect());

  handle(IPC.spotifyRefresh, null, () => spotify.refreshNow());

  handle(IPC.spotifyControl, PlaybackActionSchema, async (payload): Promise<ActionResponse> => {
    const action = payload as z.infer<typeof PlaybackActionSchema>;
    if (action.action === 'volume' && typeof action.volume !== 'number') {
      return ActionResponseSchema.parse({ ok: false, error: 'No volume value was provided.' });
    }
    return spotify.control(action);
  });

  handle(IPC.spotifyDevices, null, () => spotify.getDevices());

  /* ---------------------------------------------------------------- */
  /*  Local text import                                                */
  /* ---------------------------------------------------------------- */

  handle(IPC.textImport, null, async (_payload, event) => {
    const parent = BrowserWindow.fromWebContents(event.sender) ?? undefined;
    const options: OpenDialogOptions = {
      title: 'Import text you have the rights to display',
      properties: ['openFile'],
      filters: [
        { name: 'Text or LRC', extensions: ['txt', 'lrc', 'md'] },
        { name: 'All files', extensions: ['*'] }
      ]
    };
    const result = parent
      ? await dialog.showOpenDialog(parent, options)
      : await dialog.showOpenDialog(options);
    if (result.canceled || result.filePaths.length === 0) return null;
    const filePath = result.filePaths[0];
    const extension = path.extname(filePath).toLowerCase();
    if (!ALLOWED_TEXT_EXTENSIONS.has(extension)) {
      throw new Error('Only .txt, .lrc and .md files can be imported.');
    }
    const stat = fs.statSync(filePath);
    if (stat.size > MAX_TEXT_BYTES) throw new Error('That file is larger than 200 KB.');
    const raw = fs.readFileSync(filePath);
    if (raw.includes(0)) throw new Error('That file does not look like plain text.');
    return { name: path.basename(filePath), content: raw.toString('utf8') };
  });

  /* ---------------------------------------------------------------- */
  /*  App                                                              */
  /* ---------------------------------------------------------------- */

  handle(IPC.appVersion, null, () => app.getVersion());

  handle(IPC.appOpenExternal, z.string().max(2048), async (payload) => {
    await openAllowedExternal(payload as string);
  });

  handle(IPC.appClearData, null, async () => {
    spotify.disconnect();
    tokenStore.clear();
    settings.reset();
    try {
      await session.defaultSession.clearCache();
      await session.defaultSession.clearStorageData({
        storages: ['localstorage', 'cachestorage', 'indexdb']
      });
    } catch (error) {
      log.warn('Could not clear browser storage', error);
    }
  });

  /* ---------------------------------------------------------------- */
  /*  Window controls                                                  */
  /* ---------------------------------------------------------------- */

  handle(IPC.windowMinimize, null, (_payload, event) => {
    BrowserWindow.fromWebContents(event.sender)?.minimize();
  });

  handle(IPC.windowToggleMaximize, null, (_payload, event) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    if (!window) return false;
    if (window.isMaximized()) window.unmaximize();
    else window.maximize();
    return window.isMaximized();
  });

  handle(IPC.windowClose, null, (_payload, event) => {
    BrowserWindow.fromWebContents(event.sender)?.close();
  });

  handle(IPC.windowSetFullscreen, z.boolean(), (_payload, event) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    window?.setFullScreen(Boolean(_payload));
  });

  log.info('IPC handlers registered');
}
