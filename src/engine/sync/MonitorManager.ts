export type MonitorDisplayShape = {
  bounds: { width: number; height: number };
  scaleFactor?: number;
};

export type MonitorOrientation = 'portrait' | 'landscape';

export function getMonitorOrientation(display?: MonitorDisplayShape | null): MonitorOrientation {
  if (!display) {
    if (typeof window !== 'undefined') {
      return window.innerHeight > window.innerWidth ? 'portrait' : 'landscape';
    }
    return 'landscape';
  }
  return display.bounds.height > display.bounds.width ? 'portrait' : 'landscape';
}

export function getMonitorScaleFactor(display?: MonitorDisplayShape | null): number {
  if (!display) {
    return typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  }
  return display.scaleFactor || 1;
}
