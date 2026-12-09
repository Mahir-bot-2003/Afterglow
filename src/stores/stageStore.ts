import { create } from 'zustand';
import type { StageOpenOptions, StageSnapshot } from '../shared/schema';
import { getBridge } from '../services/bridge';
import { toastError, toastSuccess } from './toastStore';

type StageState = {
  snapshot: StageSnapshot | null;
  open: boolean;
  initialized: boolean;
  initialize: () => Promise<void>;
  launch: (options?: StageOpenOptions) => Promise<void>;
  close: () => Promise<void>;
};

let initialized = false;

export const useStageStore = create<StageState>((set) => ({
  snapshot: null,
  open: false,
  initialized: false,

  initialize: async () => {
    if (initialized) return;
    initialized = true;
    const bridge = getBridge();
    if (!bridge) {
      set({ initialized: true });
      return;
    }
    try {
      const [snapshot, open] = await Promise.all([bridge.stage.getState(), bridge.stage.isOpen()]);
      set({ snapshot, open, initialized: true });
      bridge.stage.onState((next) => set({ snapshot: next }));
      bridge.stage.onClosed(() => set({ open: false }));
    } catch (error) {
      set({ initialized: true });
      toastError('Display state is unavailable', error instanceof Error ? error.message : undefined);
    }
  },

  launch: async (options) => {
    const bridge = getBridge();
    if (!bridge) {
      toastError('Display windows need the desktop app', 'Run AFTERGLOW in Electron to open fullscreen canvases.');
      return;
    }
    try {
      const result = await bridge.stage.open(options);
      if (!result.ok) {
        toastError('Display could not open', result.error ?? undefined);
        return;
      }
      set({ open: true });
      toastSuccess(
        result.windows > 1 ? 'Display composition live' : 'Display live',
        result.windows > 1 ? 'Press Esc on either display to exit.' : 'Press Esc to exit fullscreen.'
      );
    } catch (error) {
      toastError('Display could not open', error instanceof Error ? error.message : undefined);
    }
  },

  close: async () => {
    const bridge = getBridge();
    if (!bridge) return;
    try {
      await bridge.stage.close();
      set({ open: false });
    } catch (error) {
      toastError('Display could not close', error instanceof Error ? error.message : undefined);
    }
  }
}));
