import type {
  ActionResponse,
  DeviceInfo,
  DisplayInfo,
  ImportedText,
  PlaybackAction,
  Settings,
  SettingsPatch,
  SpotifyStatus,
  StageOpenOptions,
  StageOpenResult,
  StageSnapshot,
  Track
} from './schema';

export interface AfterglowBridge {
  env: {
    platform: string;
  };
  settings: {
    get(): Promise<Settings>;
    update(patch: SettingsPatch): Promise<Settings>;
    reset(): Promise<Settings>;
    onChanged(cb: (settings: Settings) => void): () => void;
  };
  displays: {
    list(): Promise<DisplayInfo[]>;
    onChanged(cb: (displays: DisplayInfo[]) => void): () => void;
  };
  stage: {
    open(options?: StageOpenOptions): Promise<StageOpenResult>;
    close(): Promise<void>;
    isOpen(): Promise<boolean>;
    getState(): Promise<StageSnapshot | null>;
    onState(cb: (state: StageSnapshot) => void): () => void;
    onClosed(cb: () => void): () => void;
  };
  spotify: {
    getStatus(): Promise<SpotifyStatus>;
    connect(clientId?: string): Promise<SpotifyStatus>;
    cancelConnect(): Promise<void>;
    disconnect(): Promise<SpotifyStatus>;
    refresh(): Promise<SpotifyStatus>;
    control(command: PlaybackAction): Promise<ActionResponse>;
    getDevices(): Promise<DeviceInfo[]>;
    onStatus(cb: (status: SpotifyStatus) => void): () => void;
    onTrack(cb: (track: Track | null) => void): () => void;
  };
  text: {
    importFile(): Promise<ImportedText | null>;
  };
  app: {
    version(): Promise<string>;
    openExternal(url: string): Promise<void>;
    clearLocalData(): Promise<void>;
  };
  window: {
    minimize(): Promise<void>;
    toggleMaximize(): Promise<boolean>;
    close(): Promise<void>;
    setFullscreen(value: boolean): Promise<void>;
    onFullscreenChanged(cb: (value: boolean) => void): () => void;
  };
}

declare global {
  interface Window {
    afterglow?: AfterglowBridge;
  }
}

export {};
