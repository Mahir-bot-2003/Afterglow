import { create } from 'zustand';
import { DEFAULT_SETTINGS, redirectUri, type DeviceInfo, type PlaybackAction, type SpotifyStatus } from '../shared/schema';
import { getBridge } from '../services/bridge';
import { toastError } from './toastStore';

type SpotifyState = {
  status: SpotifyStatus;
  devices: DeviceInfo[];
  busy: boolean;
  actionBusy: PlaybackAction['action'] | null;
  initialize: () => Promise<void>;
  connect: (clientId?: string) => Promise<void>;
  cancelConnect: () => Promise<void>;
  disconnect: () => Promise<void>;
  refresh: () => Promise<void>;
  control: (action: PlaybackAction) => Promise<boolean>;
  loadDevices: () => Promise<void>;
};

const initialStatus: SpotifyStatus = {
  state: 'disconnected',
  accountName: null,
  product: null,
  error: null,
  secureStorage: false,
  configured: false,
  redirectUri: redirectUri(DEFAULT_SETTINGS.spotifyRedirectPort),
  lastSyncAt: null,
  rateLimitedUntil: null
};

let initialized = false;

export const useSpotifyStore = create<SpotifyState>((set, get) => ({
  status: initialStatus,
  devices: [],
  busy: false,
  actionBusy: null,

  initialize: async () => {
    if (initialized) return;
    initialized = true;
    const bridge = getBridge();
    if (!bridge) return;
    try {
      const status = await bridge.spotify.getStatus();
      set({ status });
      bridge.spotify.onStatus((next) => set({ status: next }));
    } catch (error) {
      toastError('Spotify status is unavailable', error instanceof Error ? error.message : undefined);
    }
  },

  connect: async (clientId) => {
    const bridge = getBridge();
    if (!bridge) return;
    set({ busy: true });
    try {
      const status = await bridge.spotify.connect(clientId?.trim() || undefined);
      set({ status });
      if (status.state === 'connected') {
        void get().loadDevices();
      } else if (status.error) {
        toastError('Spotify connection failed', status.error);
      }
    } catch (error) {
      toastError('Spotify connection failed', error instanceof Error ? error.message : undefined);
    } finally {
      set({ busy: false });
    }
  },

  cancelConnect: async () => {
    await getBridge()?.spotify.cancelConnect();
  },

  disconnect: async () => {
    const bridge = getBridge();
    if (!bridge) return;
    try {
      const status = await bridge.spotify.disconnect();
      set({ status, devices: [] });
    } catch (error) {
      toastError('Spotify could not be disconnected', error instanceof Error ? error.message : undefined);
    }
  },

  refresh: async () => {
    const bridge = getBridge();
    if (!bridge) return;
    try {
      const status = await bridge.spotify.refresh();
      set({ status });
    } catch (error) {
      toastError('Spotify could not be refreshed', error instanceof Error ? error.message : undefined);
    }
  },

  control: async (action) => {
    const bridge = getBridge();
    if (!bridge) return false;
    if (get().status.state !== 'connected') {
      toastError('Spotify is not connected', 'Connect your account in Settings to control playback.');
      return false;
    }
    set({ actionBusy: action.action });
    try {
      const response = await bridge.spotify.control(action);
      if (!response.ok) {
        toastError('Playback control unavailable', response.error ?? undefined);
        return false;
      }
      return true;
    } catch (error) {
      toastError('Playback control failed', error instanceof Error ? error.message : undefined);
      return false;
    } finally {
      set({ actionBusy: null });
    }
  },

  loadDevices: async () => {
    const bridge = getBridge();
    if (!bridge) return;
    try {
      set({ devices: await bridge.spotify.getDevices() });
    } catch {
      /* device discovery is best-effort */
    }
  }
}));
