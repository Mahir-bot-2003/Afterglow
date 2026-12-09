import { create } from 'zustand';
import type { DisplayInfo } from '../shared/schema';
import { getBridge } from '../services/bridge';
import { toastError } from './toastStore';

type DisplaysState = {
  displays: DisplayInfo[];
  ready: boolean;
  initialize: () => Promise<void>;
  refresh: () => Promise<void>;
};

let initialized = false;

export const useDisplaysStore = create<DisplaysState>((set) => ({
  displays: [],
  ready: false,

  initialize: async () => {
    if (initialized) return;
    initialized = true;
    const bridge = getBridge();
    if (!bridge) {
      set({ ready: true });
      return;
    }
    try {
      const displays = await bridge.displays.list();
      set({ displays, ready: true });
      bridge.displays.onChanged((next) => set({ displays: next }));
    } catch (error) {
      set({ ready: true });
      toastError('Displays could not be detected', error instanceof Error ? error.message : undefined);
    }
  },

  refresh: async () => {
    const bridge = getBridge();
    if (!bridge) return;
    try {
      set({ displays: await bridge.displays.list() });
    } catch {
      /* display detection is best-effort */
    }
  }
}));
