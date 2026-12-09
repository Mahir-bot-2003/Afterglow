export type TimelineSyncState = {
  isPlaying: boolean;
  startedAt: number;
  pausedAt: number;
  speed: number;
  revision: number;
};

const CHANNEL_NAME = 'afterglow-kinetic-timeline-sync';

const DEFAULT_STATE: TimelineSyncState = {
  isPlaying: true,
  startedAt: Date.now(),
  pausedAt: 0,
  speed: 1,
  revision: 0
};

/**
 * Deterministic timeline synchronizer across Electron BrowserWindows using BroadcastChannel.
 * Avoids independent timers drifting out of sync.
 */
export class DisplaySynchronizer {
  private channel: BroadcastChannel | null = null;
  private state: TimelineSyncState = { ...DEFAULT_STATE, startedAt: Date.now() };
  private listeners = new Set<(state: TimelineSyncState) => void>();

  constructor() {
    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(CHANNEL_NAME);
      this.channel.onmessage = (event: MessageEvent<TimelineSyncState>) => {
        if (event.data && typeof event.data.revision === 'number') {
          this.state = event.data;
          this.emit();
        }
      };
    }
  }

  getState(): TimelineSyncState {
    return this.state;
  }

  subscribe(listener: (state: TimelineSyncState) => void): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private broadcast(next: TimelineSyncState) {
    this.state = next;
    this.channel?.postMessage(next);
    this.emit();
  }

  private emit() {
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  play() {
    if (this.state.isPlaying) return;
    const now = Date.now();
    const next: TimelineSyncState = {
      ...this.state,
      isPlaying: true,
      startedAt: now - this.state.pausedAt / Math.max(0.1, this.state.speed),
      revision: this.state.revision + 1
    };
    this.broadcast(next);
  }

  pause() {
    if (!this.state.isPlaying) return;
    const now = Date.now();
    const elapsed = (now - this.state.startedAt) * this.state.speed;
    const next: TimelineSyncState = {
      ...this.state,
      isPlaying: false,
      pausedAt: elapsed,
      revision: this.state.revision + 1
    };
    this.broadcast(next);
  }

  restart() {
    const next: TimelineSyncState = {
      ...this.state,
      isPlaying: true,
      startedAt: Date.now(),
      pausedAt: 0,
      revision: this.state.revision + 1
    };
    this.broadcast(next);
  }

  seek(timeMs: number) {
    const clamped = Math.max(0, timeMs);
    const now = Date.now();
    const next: TimelineSyncState = {
      ...this.state,
      startedAt: now - clamped / Math.max(0.1, this.state.speed),
      pausedAt: clamped,
      revision: this.state.revision + 1
    };
    this.broadcast(next);
  }

  setSpeed(speed: number) {
    const clampedSpeed = Math.min(2, Math.max(0.5, speed));
    const now = Date.now();
    const currentPos = this.state.isPlaying
      ? (now - this.state.startedAt) * this.state.speed
      : this.state.pausedAt;
    const next: TimelineSyncState = {
      ...this.state,
      speed: clampedSpeed,
      startedAt: now - currentPos / clampedSpeed,
      pausedAt: currentPos,
      revision: this.state.revision + 1
    };
    this.broadcast(next);
  }

  destroy() {
    this.channel?.close();
    this.channel = null;
    this.listeners.clear();
  }
}

export const sharedSynchronizer = new DisplaySynchronizer();
