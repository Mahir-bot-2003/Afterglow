import type { DisplayInfo, Settings } from './schema';

/**
 * Pure display resolution, kept free of Electron so it can be unit tested.
 * Chooses a primary monitor and an optional distinct companion monitor.
 */
export function resolveStageDisplays(
  displays: DisplayInfo[],
  options: {
    primaryDisplayId?: string | null;
    secondaryDisplayId?: string | null;
    secondaryEnabled?: boolean;
  }
): { primary: DisplayInfo | null; secondary: DisplayInfo | null } {
  if (displays.length === 0) return { primary: null, secondary: null };

  const systemPrimary = displays.find((display) => display.primary) ?? displays[0];
  const requestedPrimary = options.primaryDisplayId
    ? displays.find((display) => display.id === options.primaryDisplayId)
    : undefined;
  const primary = requestedPrimary ?? systemPrimary;

  if (options.secondaryEnabled === false || displays.length < 2) {
    return { primary, secondary: null };
  }

  const requestedSecondary = options.secondaryDisplayId
    ? displays.find((display) => display.id === options.secondaryDisplayId && display.id !== primary.id)
    : undefined;
  const secondary = requestedSecondary ?? displays.find((display) => display.id !== primary.id) ?? null;

  return { primary, secondary };
}

export function displayLabel(display: DisplayInfo, index: number): string {
  const role = display.primary ? ' · PRIMARY' : '';
  return `Display ${index + 1} · ${display.width} × ${display.height}${role}`;
}

export function displaysFromSettings(settings: Settings): {
  primaryDisplayId: string | null;
  secondaryDisplayId: string | null;
  secondaryEnabled: boolean;
} {
  return {
    primaryDisplayId: settings.primaryDisplayId,
    secondaryDisplayId: settings.secondaryDisplayId,
    secondaryEnabled: settings.secondaryEnabled
  };
}

/** Safe-area inset in CSS pixels for a given calibration percentage. */
export function safeAreaPixels(percent: number, viewportWidth: number): number {
  const normalized = Math.min(12, Math.max(0, percent)) / 100;
  return Math.round(viewportWidth * normalized);
}
