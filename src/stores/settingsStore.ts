import { create } from 'zustand';
import { DEFAULT_SETTINGS, type Settings, type SettingsPatch } from '../shared/schema';
import { getBridge } from '../services/bridge';
import { toastError } from './toastStore';

type SettingsState = {
  settings: Settings;
  ready: boolean;
  initialize: () => Promise<void>;
  update: (patch: SettingsPatch) => Promise<void>;
  reset: () => Promise<void>;
};

let initialized = false;
let requestSequence = 0;
let appliedSequence = 0;

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: DEFAULT_SETTINGS,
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
      const settings = await bridge.settings.get();
      set({ settings, ready: true });
      bridge.settings.onChanged((next) => set({ settings: next }));
    } catch (error) {
      set({ ready: true });
      toastError('Settings could not be loaded', error instanceof Error ? error.message : undefined);
    }
  },

  update: async (patch) => {
    const bridge = getBridge();
    const previous = get().settings;
    const optimistic = { ...previous, ...patch } as Settings;
    const sequence = ++requestSequence;
    set({ settings: optimistic });

    if (!bridge) {
      appliedSequence = sequence;
      return;
    }

    try {
      const updated = await bridge.settings.update(patch);
      if (sequence >= appliedSequence) {
        appliedSequence = sequence;
        set({ settings: updated });
      }
    } catch (error) {
      if (sequence >= appliedSequence) {
        appliedSequence = sequence;
        set({ settings: previous });
        toastError('Setting was not saved', error instanceof Error ? error.message : 'Please try again.');
      }
    }
  },

  reset: async () => {
    const bridge = getBridge();
    if (!bridge) {
      set({ settings: DEFAULT_SETTINGS });
      return;
    }
    try {
      const settings = await bridge.settings.reset();
      set({ settings });
    } catch (error) {
      toastError('Settings could not be reset', error instanceof Error ? error.message : undefined);
    }
  }
}));
