import type { AfterglowBridge } from '../shared/api';

export function getBridge(): AfterglowBridge | null {
  return window.afterglow ?? null;
}

export function isDesktop(): boolean {
  return Boolean(window.afterglow);
}
