import { contextBridge, ipcRenderer } from 'electron';
import { IPC } from '../src/shared/channels';
import type { AfterglowBridge } from '../src/shared/api';
import type {
  DeviceInfo,
  DisplayInfo,
  ImportedText,
  PlaybackAction,
  Settings,
  SettingsPatch,
  SpotifyStatus,
  StageOpenOptions,
  StageSnapshot,
  Track
} from '../src/shared/schema';

function subscribe<T>(channel: string, callback: (value: T) => void): () => void {
  const listener = (_event: Electron.IpcRendererEvent, value: T) => callback(value);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

const bridge: AfterglowBridge = {
  env: {
    platform: process.platform
  },
  settings: {
    get: () => ipcRenderer.invoke(IPC.settingsGet) as Promise<Settings>,
    update: (patch: SettingsPatch) => ipcRenderer.invoke(IPC.settingsUpdate, patch) as Promise<Settings>,
    reset: () => ipcRenderer.invoke(IPC.settingsReset) as Promise<Settings>,
    onChanged: (callback) => subscribe<Settings>(IPC.settingsChanged, callback)
  },
  displays: {
    list: () => ipcRenderer.invoke(IPC.displaysList) as Promise<DisplayInfo[]>,
    onChanged: (callback) => subscribe<DisplayInfo[]>(IPC.displaysChanged, callback)
  },
  stage: {
    open: (options?: StageOpenOptions) => ipcRenderer.invoke(IPC.stageOpen, options ?? {}),
    close: () => ipcRenderer.invoke(IPC.stageClose) as Promise<void>,
    isOpen: () => ipcRenderer.invoke(IPC.stageIsOpen) as Promise<boolean>,
    getState: () => ipcRenderer.invoke(IPC.stageGetState) as Promise<StageSnapshot | null>,
    onState: (callback) => subscribe<StageSnapshot>(IPC.stageState, callback),
    onClosed: (callback) => subscribe<void>(IPC.stageClosed, callback)
  },
  spotify: {
    getStatus: () => ipcRenderer.invoke(IPC.spotifyStatus) as Promise<SpotifyStatus>,
    connect: (clientId?: string) =>
      ipcRenderer.invoke(IPC.spotifyConnect, clientId !== undefined ? { clientId } : {}) as Promise<SpotifyStatus>,
    cancelConnect: () => ipcRenderer.invoke(IPC.spotifyConnectCancel) as Promise<void>,
    disconnect: () => ipcRenderer.invoke(IPC.spotifyDisconnect) as Promise<SpotifyStatus>,
    refresh: () => ipcRenderer.invoke(IPC.spotifyRefresh) as Promise<SpotifyStatus>,
    control: (command: PlaybackAction) => ipcRenderer.invoke(IPC.spotifyControl, command),
    getDevices: () => ipcRenderer.invoke(IPC.spotifyDevices) as Promise<DeviceInfo[]>,
    onStatus: (callback) => subscribe<SpotifyStatus>(IPC.spotifyStatusChanged, callback),
    onTrack: (callback) => subscribe<Track | null>(IPC.spotifyTrackChanged, callback)
  },
  text: {
    importFile: () => ipcRenderer.invoke(IPC.textImport) as Promise<ImportedText | null>
  },
  app: {
    version: () => ipcRenderer.invoke(IPC.appVersion) as Promise<string>,
    openExternal: (url: string) => ipcRenderer.invoke(IPC.appOpenExternal, url) as Promise<void>,
    clearLocalData: () => ipcRenderer.invoke(IPC.appClearData) as Promise<void>
  },
  window: {
    minimize: () => ipcRenderer.invoke(IPC.windowMinimize) as Promise<void>,
    toggleMaximize: () => ipcRenderer.invoke(IPC.windowToggleMaximize) as Promise<boolean>,
    close: () => ipcRenderer.invoke(IPC.windowClose) as Promise<void>,
    setFullscreen: (value: boolean) => ipcRenderer.invoke(IPC.windowSetFullscreen, value) as Promise<void>,
    onFullscreenChanged: (callback) => subscribe<boolean>(IPC.windowFullscreenChanged, callback)
  }
};

contextBridge.exposeInMainWorld('afterglow', bridge);
