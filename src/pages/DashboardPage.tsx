import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSettingsStore } from '../stores/settingsStore';
import { useSpotifyStore } from '../stores/spotifyStore';
import { useStageStore } from '../stores/stageStore';
import { useDisplaysStore } from '../stores/displaysStore';
import { THEMES, THEME_LIST, themeStyle } from '../themes/themes';
import { formatDate, formatMinutes } from '../utils/format';
import { formatClock } from '../shared/scene';
import { useNow } from '../hooks/useNow';
import { useTrackPosition } from '../hooks/useTrackPosition';
import { Icon, type IconName } from '../components/Icon';
import { ArtworkFrame, OriginalArtwork } from '../components/Artwork';
import { ProgressLine } from '../components/ProgressLine';
import { SpotifyAttribution } from '../components/SpotifyAttribution';
import { StageSurface } from '../stage/StageSurface';
import { isDesktop } from '../services/bridge';
import { searchItunesSongs, type WebSongSearchResult } from '../services/web/webMedia';
import { getWebController } from '../services/web/webBridge';
import type { ExperienceMode, LyricStyle, MotionLevel } from '../shared/schema';

const MODES: { id: ExperienceMode; name: string; description: string; icon: IconName }[] = [
  {
    id: 'cinematic',
    name: 'Cinematic',
    description: 'A directed four-scene loop: title, artist, original verse, time.',
    icon: 'cinematic'
  },
  {
    id: 'lyrics',
    name: 'Text',
    description: 'Your own words, or imported text you have the rights to display.',
    icon: 'lyrics'
  },
  {
    id: 'ambient',
    name: 'Ambient',
    description: 'Large clock, low light and one line of original writing.',
    icon: 'ambient'
  },
  {
    id: 'artwork',
    name: 'Artwork',
    description: 'Cover art as the hero, with a procedural fallback study.',
    icon: 'artwork'
  }
];

const MOTION: { id: MotionLevel; label: string }[] = [
  { id: 'low', label: 'Still' },
  { id: 'medium', label: 'Balanced' },
  { id: 'high', label: 'Kinetic' }
];

const LYRIC_STYLES: { id: LyricStyle; label: string }[] = [
  { id: 'minimal', label: 'Minimal' },
  { id: 'glow', label: 'Glow' },
  { id: 'aura', label: 'Aura' },
  { id: 'beat-pulse', label: 'Beat' },
  { id: 'karaoke', label: 'Karaoke' },
  { id: 'vinyl', label: 'Vinyl' },
  { id: 'gradient-text', label: 'Gradient' },
  { id: 'word-connect', label: '1-to-1' },
  { id: 'typewriter-blur', label: 'Focus' },
  { id: 'split-duet', label: 'Duet' },
  { id: 'focus-sweep', label: 'Sweep' },
  { id: 'horizon-slide', label: 'Horizon' },
  { id: 'prism-bloom', label: 'Prism' }
];

function greeting(hour: number): string {
  if (hour < 5) return 'Still awake.';
  if (hour < 12) return 'Good morning.';
  if (hour < 18) return 'Good afternoon.';
  return 'Good evening.';
}

export function DashboardPage() {
  const navigate = useNavigate();
  const settings = useSettingsStore((state) => state.settings);
  const update = useSettingsStore((state) => state.update);
  const status = useSpotifyStore((state) => state.status);
  const actionBusy = useSpotifyStore((state) => state.actionBusy);
  const control = useSpotifyStore((state) => state.control);
  const snapshot = useStageStore((state) => state.snapshot);
  const open = useStageStore((state) => state.open);
  const launch = useStageStore((state) => state.launch);
  const displays = useDisplaysStore((state) => state.displays);
  const now = useNow(1000);
  const theme = THEMES[settings.themeId];
  const track = snapshot?.track ?? null;
  const position = useTrackPosition(track);
  const date = new Date(now);
  const clock = formatClock(date, settings.clock24h);
  const displayCount = displays.length;

  useEffect(() => {
    if (status.state === 'connected') void useSpotifyStore.getState().loadDevices();
  }, [status.state]);

  const devices = useSpotifyStore((state) => state.devices);
  const activeDevice = devices.find((device) => device.isActive) ?? null;

  const desktop = isDesktop();
  const isWebClockTrack = track?.deviceName === 'Web Clock';
  const [songQuery, setSongQuery] = useState('');
  const [songResults, setSongResults] = useState<WebSongSearchResult[]>([]);
  const [searchingSongs, setSearchingSongs] = useState(false);

  const handleSongSearch = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!songQuery.trim()) return;
    setSearchingSongs(true);
    try {
      const results = await searchItunesSongs(songQuery);
      setSongResults(results.slice(0, 5));
    } finally {
      setSearchingSongs(false);
    }
  };

  const pickWebSong = async (song: WebSongSearchResult) => {
    setSongResults([]);
    await getWebController().selectManualSong(song);
    if (settings.mode !== 'lyrics') {
      void update({ mode: 'lyrics' });
    }
  };

  const statusLabel = useMemo(() => {
    if (snapshot?.demo) return 'Sample session';
    if (status.state === 'connected') return 'Spotify connected';
    if (status.state === 'connecting') return 'Connecting…';
    if (status.state === 'error') return 'Connection issue';
    return 'Spotify not connected';
  }, [snapshot?.demo, status.state]);

  const transportDisabled = !status.state || status.state !== 'connected' || Boolean(actionBusy);
  const layoutLabel =
    settings.displayLayout === 'mirrored'
      ? 'Mirrored'
      : settings.displayLayout === 'extended'
        ? 'Extended'
        : 'Independent';

  const goSettings = (section: string) => navigate(`/settings?section=${section}`);
  const activateMode = (mode: ExperienceMode) => void update({ mode });
  const launchMode = (mode: ExperienceMode) => {
    void update({ mode });
    void launch({ mode });
  };

  return (
    <div className="dashboard" style={themeStyle(theme)}>
      <nav className="rail" aria-label="Primary">
        <div className="rail__brand" aria-hidden="true">
          <span className="rail__brand-mark">A</span>
        </div>
        <div className="rail__nav">
          <button type="button" className="rail__item is-active" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            <Icon name="sparkle" size={18} />
            <span>Now</span>
          </button>
          <button
            type="button"
            className="rail__item"
            onClick={() => document.getElementById('experiences')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          >
            <Icon name="cinematic" size={18} />
            <span>Scenes</span>
          </button>
          <button type="button" className="rail__item" onClick={() => goSettings('displays')}>
            <Icon name="display" size={18} />
            <span>Displays</span>
          </button>
          <button type="button" className="rail__item" onClick={() => goSettings('appearance')}>
            <Icon name="theme" size={18} />
            <span>Theme</span>
          </button>
        </div>
        <div className="rail__foot">
          <button type="button" className="rail__item" onClick={() => goSettings('about')}>
            <Icon name="info" size={18} />
            <span>About</span>
          </button>
          <button type="button" className="rail__avatar" onClick={() => goSettings('spotify')} title="Spotify connection">
            <Icon name="spotify" size={18} />
            <span className={`rail__status ${status.state === 'connected' ? 'is-live' : ''}`} />
          </button>
        </div>
      </nav>

      <main className="dashboard__main">
        <header className="dashboard__header">
          <div className="dashboard__intro">
            <div className="eyebrow">AFTERGLOW / {formatDate(date)}</div>
            <h1 className="dashboard__greeting serif">
              {greeting(date.getHours())}
              <span className="dashboard__greeting-time">
                {clock.time}
                <span>{clock.seconds}</span>
              </span>
            </h1>
            <p className="dashboard__lede">
              Feel the music. See the moment. A quiet, cinematic room for whatever is playing.
            </p>
          </div>
          <div className="dashboard__header-actions">
            <button type="button" className={`status-pill ${status.state === 'connected' || snapshot?.demo ? 'is-live' : ''}`} onClick={() => goSettings('spotify')}>
              <span className="status-pill__dot" />
              {statusLabel}
            </button>
            <button type="button" className="button button--ghost" onClick={() => goSettings('appearance')}>
              <Icon name="settings" size={16} />
              Settings
            </button>
            <button type="button" className="button button--primary" onClick={() => void launch()}>
              <Icon name="expand" size={16} />
              {open ? 'Refresh displays' : 'Open display'}
            </button>
          </div>
        </header>

        <section className="dashboard__grid">
          <article className="preview-panel">
            <div className="panel-head">
              <div className="panel-head__left">
                <span className="eyebrow">LIVE STAGE</span>
                <span className="panel-head__divider" />
                <span className="chip chip--quiet">{MODES.find((mode) => mode.id === settings.mode)?.name}</span>
                <span className="chip chip--quiet">{layoutLabel}</span>
              </div>
              <div className="panel-head__right">
                {snapshot?.demo ? <span className="chip chip--warm">PREVIEW DATA</span> : null}
                {open ? (
                  <span className="live-indicator">
                    <span className="live-indicator__dot" />
                    DISPLAYS LIVE
                  </span>
                ) : (
                  <span className="eyebrow">STANDBY</span>
                )}
              </div>
            </div>
            <div className="preview-stage">
              {snapshot ? (
                <StageSurface snapshot={snapshot} role="preview" preview />
              ) : (
                <PreviewStill style={themeStyle(theme)} theme={theme} />
              )}
              <div className="preview-stage__overlay">
                <div className="preview-stage__caption">
                  <span className="eyebrow">AFTERGLOW</span>
                  <span>{open ? 'Running on your displays' : 'A live preview of the room'}</span>
                </div>
                <button type="button" className="button button--glass" onClick={() => void launch()}>
                  <Icon name="expand" size={15} />
                  {open ? 'Display controls' : 'Enter experience'}
                </button>
              </div>
            </div>
            <div className="preview-panel__foot">
              <span>
                <Icon name="motion" size={13} /> Scene clock shared across displays
              </span>
              <span>
                <Icon name="display" size={13} /> {displayCount > 1 ? `${displayCount} displays detected` : '1 display detected'}
              </span>
              <span className="preview-panel__hint">Press Esc on a display to exit</span>
            </div>
          </article>

          <aside className="now-panel">
            <div className="panel-head">
              <span className="eyebrow">NOW PLAYING</span>
              {!snapshot?.demo && track ? <SpotifyAttribution url={track.url} compact /> : null}
              {snapshot?.demo ? <span className="chip chip--warm">SAMPLE</span> : null}
            </div>

            <div className="now-panel__art">
              <ArtworkFrame
                artworkUrl={track?.artworkUrl ?? null}
                seed={track?.id ?? 'dashboard-idle'}
                theme={theme}
                profile={{ duration: 0.8, stagger: 0.1, blur: 0, distance: 0, amplitude: 0, sceneDuration: 1, reduced: false }}
                animated={false}
              />
              <div className="now-panel__art-tint" />
              <div className="now-panel__art-index">AFTERGLOW · STUDY</div>
            </div>

            <div className="now-panel__copy">
              <div className="eyebrow">{track ? (track.isPlaying ? 'PLAYING' : 'PAUSED') : 'WAITING'}</div>
              <h2 className="now-panel__title">{track ? track.title : 'The room is listening'}</h2>
              <p className="now-panel__artist">{track ? track.artists.join(' / ') : 'Connect Spotify to begin'}</p>
              <p className="now-panel__album">{track ? track.album : 'Your music, held in warm light'}</p>
            </div>

            <div className="now-panel__progress">
              <ProgressLine progress={position} duration={track?.durationMs ?? 0} showTime />
            </div>

            <div className="now-panel__transport">
              <button
                type="button"
                className="transport-button"
                aria-label={isWebClockTrack ? 'Restart lyrics' : 'Previous track'}
                disabled={!isWebClockTrack && transportDisabled}
                onClick={() => (isWebClockTrack ? getWebController().restartManualPlayback() : void control({ action: 'previous' }))}
              >
                <Icon name="previous" size={18} />
              </button>
              <button
                type="button"
                className="transport-button transport-button--main"
                aria-label={track?.isPlaying ? 'Pause' : 'Play'}
                disabled={!isWebClockTrack && transportDisabled}
                onClick={() =>
                  isWebClockTrack
                    ? getWebController().toggleManualPlayback()
                    : void control({ action: track?.isPlaying ? 'pause' : 'play' })
                }
              >
                <Icon name={track?.isPlaying ? 'pause' : 'play'} size={22} />
              </button>
              <button
                type="button"
                className="transport-button"
                aria-label="Next track"
                disabled={transportDisabled}
                onClick={() => void control({ action: 'next' })}
              >
                <Icon name="next" size={18} />
              </button>
              <div className="now-panel__duration">
                {track ? `${formatMinutes(position)} / ${formatMinutes(track.durationMs)}` : '—'}
              </div>
            </div>

            {!desktop && status.state !== 'connected' ? (
              <div className="web-song-search" style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <form onSubmit={(e) => void handleSongSearch(e)} style={{ display: 'flex', gap: '6px' }}>
                  <input
                    className="text-input"
                    value={songQuery}
                    onChange={(e) => setSongQuery(e.target.value)}
                    placeholder="Search a song (artist + title)…"
                    aria-label="Search a song for synced lyrics"
                    style={{ flex: 1, minWidth: 0, fontSize: '12px', padding: '7px 10px' }}
                  />
                  <button type="submit" className="button button--ghost" disabled={searchingSongs || !songQuery.trim()} style={{ padding: '7px 12px', fontSize: '12px' }}>
                    {searchingSongs ? '…' : 'Search'}
                  </button>
                </form>
                {songResults.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '160px', overflowY: 'auto' }}>
                    {songResults.map((song) => (
                      <button
                        key={song.id}
                        type="button"
                        onClick={() => void pickWebSong(song)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          padding: '6px 8px',
                          borderRadius: '8px',
                          border: '1px solid rgba(255,255,255,0.08)',
                          background: 'rgba(255,255,255,0.04)',
                          color: 'inherit',
                          textAlign: 'left',
                          cursor: 'pointer',
                          fontSize: '12px'
                        }}
                      >
                        {song.artworkUrl ? (
                          <img src={song.artworkUrl} alt="" style={{ width: 28, height: 28, borderRadius: 4, objectFit: 'cover' }} />
                        ) : null}
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
                          <strong>{song.title}</strong> · {song.artist}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="now-panel__device">
              <div className="now-panel__device-row">
                <Icon name="headphones" size={14} />
                <span>{activeDevice ? activeDevice.name : track?.deviceName ?? (snapshot?.demo ? 'Sample session · no audio' : status.state === 'connected' ? 'No active device' : 'Spotify offline')}</span>
              </div>
              <button type="button" className="text-button" onClick={() => goSettings('spotify')}>
                {status.state === 'connected' ? 'Manage account' : 'Connect Spotify'}
                <Icon name="arrowRight" size={13} />
              </button>
            </div>
          </aside>
        </section>

        <section className="dashboard__grid dashboard__grid--lower" id="experiences">
          <div className="modes-section">
            <div className="section-head">
              <div>
                <span className="eyebrow">THE EXPERIENCES</span>
                <h2 className="section-title serif">Choose how the room feels.</h2>
              </div>
              <span className="section-head__hint">Double-click a card to launch it on your displays</span>
            </div>
            <div className="mode-grid">
              {MODES.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  className={`mode-card ${settings.mode === mode.id ? 'is-active' : ''}`}
                  onClick={() => activateMode(mode.id)}
                  onDoubleClick={() => launchMode(mode.id)}
                  aria-pressed={settings.mode === mode.id}
                >
                  <span className="mode-card__icon">
                    <Icon name={mode.icon} size={20} />
                  </span>
                  <span className="mode-card__name">{mode.name}</span>
                  <span className="mode-card__description">{mode.description}</span>
                  <span className="mode-card__foot">
                    <span>{settings.mode === mode.id ? 'ACTIVE' : 'SELECT'}</span>
                    <Icon name="arrowRight" size={13} />
                  </span>
                </button>
              ))}
            </div>
          </div>

          <aside className="room-panel">
            <div className="panel-head">
              <span className="eyebrow">THE ROOM</span>
              <span className="chip chip--quiet">{theme.name}</span>
            </div>

            <div className="room-block">
              <div className="room-block__head">
                <span className="room-block__label">Palette</span>
                <button type="button" className="text-button" onClick={() => goSettings('appearance')}>
                  All themes <Icon name="arrowRight" size={12} />
                </button>
              </div>
              <div className="swatch-row">
                {THEME_LIST.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    className={`swatch ${settings.themeId === entry.id ? 'is-active' : ''}`}
                    onClick={() => void update({ themeId: entry.id })}
                    title={entry.name}
                    aria-label={`Use ${entry.name} theme`}
                    aria-pressed={settings.themeId === entry.id}
                  >
                    <span
                      className="swatch__fill"
                      style={{
                        background: `radial-gradient(circle at 32% 28%, ${entry.swatch[0]}, ${entry.swatch[1]} 58%, ${entry.swatch[2]} 100%)`
                      }}
                    />
                    <span className="swatch__name">{entry.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="room-block">
              <div className="room-block__head">
                <span className="room-block__label">Motion</span>
                <span className="room-block__value">{MOTION.find((entry) => entry.id === settings.motion)?.label}</span>
              </div>
              <div className="segmented segmented--full">
                {MOTION.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    className={settings.motion === entry.id ? 'is-active' : ''}
                    onClick={() => void update({ motion: entry.id })}
                  >
                    {entry.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="room-block">
              <div className="room-block__head">
                <span className="room-block__label">Lyric Style</span>
                <span className="room-block__value">
                  {LYRIC_STYLES.find((entry) => entry.id === settings.lyricStyle)?.label ?? 'Glow'}
                </span>
              </div>
              <div className="segmented segmented--full" style={{ flexWrap: 'wrap', gap: '4px' }}>
                {LYRIC_STYLES.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    className={settings.lyricStyle === entry.id ? 'is-active' : ''}
                    onClick={() => void update({ lyricStyle: entry.id })}
                  >
                    {entry.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="room-block">
              <div className="room-block__head">
                <span className="room-block__label">Music-Adaptive Theme</span>
                <span className="room-block__value">{settings.adaptiveTheme ? 'On' : 'Off'}</span>
              </div>
              <div className="segmented segmented--full">
                <button
                  type="button"
                  className={settings.adaptiveTheme ? 'is-active' : ''}
                  onClick={() => void update({ adaptiveTheme: true })}
                >
                  Auto (From Cover)
                </button>
                <button
                  type="button"
                  className={!settings.adaptiveTheme ? 'is-active' : ''}
                  onClick={() => void update({ adaptiveTheme: false })}
                >
                  Manual Palette
                </button>
              </div>
            </div>

            <div className="room-block">
              <div className="room-block__head">
                <span className="room-block__label">Displays</span>
                <button type="button" className="text-button" onClick={() => goSettings('displays')}>
                  Calibrate <Icon name="arrowRight" size={12} />
                </button>
              </div>
              <div className="room-display">
                <div className="room-display__row">
                  <span className="room-display__icon">
                    <Icon name="display" size={15} />
                  </span>
                  <div>
                    <div className="room-display__title">
                      {settings.displayLayout === 'mirrored'
                        ? 'Mirrored across displays'
                        : settings.displayLayout === 'extended'
                          ? 'Extended composition'
                          : 'Independent scenes'}
                    </div>
                    <div className="room-display__sub">
                      {displayCount > 1 ? `${displayCount} monitors · portrait + landscape ready` : 'Single display · dual layout ready'}
                    </div>
                  </div>
                </div>
                <div className="room-display__actions">
                  <button type="button" className="button button--small button--primary" onClick={() => void launch()}>
                    <Icon name={open ? 'refresh' : 'expand'} size={13} />
                    {open ? 'Refresh' : 'Open'}
                  </button>
                  {open ? (
                    <button type="button" className="button button--small button--ghost" onClick={() => void useStageStore.getState().close()}>
                      Close
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          </aside>
        </section>

        <footer className="dashboard__foot">
          <span>AFTERGLOW v1.0 · Built for Windows</span>
          <span>No audio capture · Spotify Web API · Original visuals</span>
        </footer>
      </main>
    </div>
  );
}

function PreviewStill({ style, theme }: { style: Record<string, string>; theme: (typeof THEMES)[keyof typeof THEMES] }) {
  return (
    <div className="preview-still" style={style}>
      <div className="preview-still__glow" />
      <div className="preview-still__art">
        <OriginalArtwork seed="dashboard-preview-still" theme={theme} animated={false} />
      </div>
      <div className="preview-still__copy">
        <span className="eyebrow">AFTERGLOW</span>
        <div className="preview-still__title serif">Feel the music.</div>
        <div className="preview-still__sub serif">See the moment.</div>
      </div>
    </div>
  );
}
