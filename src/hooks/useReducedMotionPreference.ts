import { useReducedMotion } from 'framer-motion';
import { useSettingsStore } from '../stores/settingsStore';

export function useReducedMotionPreference(): boolean {
  const system = useReducedMotion();
  const preference = useSettingsStore((state) => state.settings.reducedMotion);
  if (preference === 'on') return true;
  if (preference === 'off') return false;
  return Boolean(system);
}
