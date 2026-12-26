import type { AfterglowBridge } from '../shared/api';
import { getWebController } from './web/webBridge';

export function getBridge(): AfterglowBridge | null {
  if (typeof window === 'undefined') return null;
  if (window.afterglow) return window.afterglow;
  return getWebController().bridge;
}

export function isDesktop(): boolean {
  return typeof window !== 'undefined' && Boolean(window.afterglow);
}
