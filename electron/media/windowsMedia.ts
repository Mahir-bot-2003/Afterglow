import { execFile } from 'node:child_process';
import type { Track } from '../../src/shared/schema';
import { log } from '../logger';

export type WindowsMediaTrack = {
  title: string;
  artist: string;
  album: string;
  positionMs: number;
  durationMs: number;
  isPlaying: boolean;
  sourceApp: string;
};

const PS_SCRIPT = `
Add-Type -AssemblyName System.Runtime.WindowsRuntime | Out-Null
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
Function Await($WinRtTask, $ResultType) {
  $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
  $netTask = $asTask.Invoke($null, @($WinRtTask))
  $netTask.Wait(-1) | Out-Null
  $netTask.Result
}
[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType=WindowsRuntime] | Out-Null
$mgr = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
$session = $mgr.GetCurrentSession()
if ($null -eq $session) { Write-Output "null"; exit 0 }
$props = Await ($session.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
$timeline = $session.GetTimelineProperties()
$info = $session.GetPlaybackInfo()
$out = @{
  title = $props.Title
  artist = $props.Artist
  album = $props.AlbumTitle
  positionMs = [math]::Round($timeline.Position.TotalMilliseconds)
  durationMs = [math]::Round($timeline.EndTime.TotalMilliseconds)
  isPlaying = ($info.PlaybackStatus -eq 'Playing')
  sourceApp = $session.SourceAppUserModelId
}
$out | ConvertTo-Json -Compress
`;

function querySmtcOnce(): Promise<WindowsMediaTrack | null> {
  if (process.platform !== 'win32') return Promise.resolve(null);
  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', PS_SCRIPT],
      { timeout: 3500 },
      (err, stdout) => {
        if (err) {
          resolve(null);
          return;
        }
        const trimmed = stdout.trim();
        if (!trimmed || trimmed === 'null') {
          resolve(null);
          return;
        }
        try {
          const parsed = JSON.parse(trimmed) as Partial<WindowsMediaTrack>;
          if (!parsed.title) {
            resolve(null);
            return;
          }
          resolve({
            title: parsed.title,
            artist: parsed.artist || 'Unknown Artist',
            album: parsed.album || '',
            positionMs: Math.max(0, Number(parsed.positionMs) || 0),
            durationMs: Math.max(1000, Number(parsed.durationMs) || 180_000),
            isPlaying: Boolean(parsed.isPlaying),
            sourceApp: parsed.sourceApp || 'Windows Media'
          });
        } catch {
          resolve(null);
        }
      }
    );
  });
}

export function toTrackModel(media: WindowsMediaTrack, artworkUrl: string | null = null): Track {
  const id = `smtc:${media.artist.toLowerCase()}:${media.title.toLowerCase()}`.replace(/\s+/g, '_');
  return {
    id,
    title: media.title,
    artists: [media.artist],
    album: media.album,
    durationMs: media.durationMs,
    progressMs: media.positionMs,
    isPlaying: media.isPlaying,
    artworkUrl,
    url: null,
    deviceName: media.sourceApp,
    isAd: false,
    isEpisode: false,
    updatedAt: Date.now()
  };
}

/**
 * Queries Windows GlobalSystemMediaTransportControlsSessionManager (no audio capture).
 */
export class WindowsMediaService {
  private timer: NodeJS.Timeout | null = null;
  private enabled = false;
  private current: WindowsMediaTrack | null = null;
  private readonly listeners = new Set<(media: WindowsMediaTrack | null) => void>();

  onTrack(listener: (media: WindowsMediaTrack | null) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(media: WindowsMediaTrack | null): void {
    for (const listener of this.listeners) listener(media);
  }

  setEnabled(enabled: boolean): void {
    if (this.enabled === enabled) return;
    this.enabled = enabled;
    if (enabled) this.start();
    else this.stop();
  }

  start(): void {
    if (this.timer || process.platform !== 'win32') return;
    log.info('Windows SMTC media detection started');
    void this.poll();
    this.timer = setInterval(() => void this.poll(), 2500);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.current !== null) {
      this.current = null;
      this.emit(null);
    }
  }

  private async poll(): Promise<void> {
    if (!this.enabled) return;
    const next = await querySmtcOnce();
    const prev = this.current;
    const changed =
      prev?.title !== next?.title ||
      prev?.artist !== next?.artist ||
      prev?.isPlaying !== next?.isPlaying ||
      Math.abs((prev?.positionMs ?? 0) - (next?.positionMs ?? 0)) > 2000;

    if (changed) {
      this.current = next;
      this.emit(next);
    }
  }

  getCurrent(): WindowsMediaTrack | null {
    return this.current;
  }
}
