import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type {
  AnimationStyle,
  DisplayLayout,
  ExperienceMode,
  MotionLevel,
  SettingsPatch,
  TextPosition,
  TextSource
} from '../shared/schema';
import { DEFAULT_SETTINGS } from '../shared/schema';
import { parseLyricsText } from '../shared/lyrics';
import { THEMES, THEME_LIST, themeStyle } from '../themes/themes';
import { useSettingsStore } from '../stores/settingsStore';
import { useSpotifyStore } from '../stores/spotifyStore';
import { useDisplaysStore } from '../stores/displaysStore';
import { useStageStore } from '../stores/stageStore';
import { getBridge } from '../services/bridge';
import { displayLabel } from '../shared/displays';
import { formatDate } from '../utils/format';
import { Icon, type IconName } from '../components/Icon';
import { toastError, toastInfo, toastSuccess } from '../stores/toastStore';

type SectionId = 'appearance' | 'atmosphere' | 'typography' | 'displays' | 'spotify' | 'text' | 'about';

const SECTIONS: { id: SectionId; label: string; icon: IconName; hint: string }[] = [
  { id: 'appearance', label: 'Appearance', icon: 'theme', hint: 'Theme, motion, pacing' },
  { id: 'atmosphere', label: 'Atmosphere', icon: 'motion', hint: 'Light, blur, grain' },
  { id: 'typography', label: 'Typography', icon: 'lyrics', hint: 'Scale and placement' },
  { id: 'displays', label: 'Displays', icon: 'display', hint: 'Dual-monitor calibration' },
  { id: 'spotify', label: 'Spotify', icon: 'spotify', hint: 'Account and playback' },
  { id: 'text', label: 'Text', icon: 'upload', hint: 'Your words and imports' },
  { id: 'about', label: 'About', icon: 'info', hint: 'Privacy and limits' }
];

const ANIMATION_STYLES: { id: AnimationStyle; label: string; note: string }[] = [
  { id: 'blur', label: 'Blur', note: 'Soft focus into clarity' },
  { id: 'rise', label: 'Rise', note: 'Words lift from below' },
  { id: 'scale', label: 'Scale', note: 'Quiet expansion' },
  { id: 'tracking', label: 'Tracking', note: 'Letters settle together' },
  { id: 'mask', label: 'Mask', note: 'Reveal through a line' }
];

const MOTION_OPTIONS: { id: MotionLevel; label: string; note: string }[] = [
  { id: 'low', label: 'Still', note: 'Slow, minimal movement' },
  { id: 'medium', label: 'Balanced', note: 'Cinematic default' },
  { id: 'high', label: 'Kinetic', note: 'Faster reveals and particles' }
];

const LAYOUT_OPTIONS: { id: DisplayLayout; label: string; note: string }[] = [
  { id: 'mirrored', label: 'Mirror', note: 'Every display shows the same composition and scene.' },
  { id: 'extended', label: 'Extend', note: 'The second display continues the scene: echoes, records, artwork.' },
  { id: 'independent', label: 'Independent', note: 'Displays share one clock but show staggered scenes.' }
];

const TEXT_POSITIONS: { id: TextPosition; label: string }[] = [
  { id: 'left', label: 'Left' },
  { id: 'center', label: 'Center' },
  { id: 'right', label: 'Right' }
];

const TEXT_SOURCES: { id: TextSource; label: string; note: string }[] = [
  { id: 'verses', label: 'Original verses', note: 'Original AFTERGLOW interstitial writing.' },
  { id: 'custom', label: 'Your words', note: 'Text you write yourself. Never presented as song lyrics.' },
  { id: 'imported', label: 'Imported text', note: 'A .txt, .lrc or .md file you have the rights to display.' }
];

function isSection(value: string | null): value is SectionId {
  return Boolean(value && SECTIONS.some((section) => section.id === value));
}

function percent(value: number, min: number, max: number): string {
  return `${Math.round(((value - min) / (max - min)) * 100)}%`;
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  format,
  hint
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
  hint?: string;
}) {
  const display = format ? format(value) : String(value);
  return (
    <div className="control">
      <div className="control__head">
        <div>
          <div className="control__label">{label}</div>
          {hint ? <div className="control__hint">{hint}</div> : null}
        </div>
        <span className="control__value mono">{display}</span>
      </div>
      <input
        type="range"
        className="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        style={{ ['--fill' as string]: percent(value, min, max) }}
        aria-label={label}
      />
    </div>
  );
}

function Toggle({
  label,
  hint,
  checked,
  onChange,
  disabled = false
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className={`control control--row ${disabled ? 'is-disabled' : ''}`}>
      <div>
        <div className="control__label">{label}</div>
        {hint ? <div className="control__hint">{hint}</div> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        className={`switch ${checked ? 'is-on' : ''}`}
        onClick={() => onChange(!checked)}
        disabled={disabled}
      >
        <span className="switch__thumb" />
      </button>
    </div>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
  ariaLabel
}: {
  value: T;
  options: { id: T; label: string; note?: string }[];
  onChange: (value: T) => void;
  ariaLabel: string;
}) {
  return (
    <div className="segmented" role="group" aria-label={ariaLabel}>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          className={value === option.id ? 'is-active' : ''}
          onClick={() => onChange(option.id)}
          aria-pressed={value === option.id}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function SectionIntro({ eyebrow, title, lede }: { eyebrow: string; title: string; lede: string }) {
  return (
    <header className="settings-section__intro">
      <span className="eyebrow">{eyebrow}</span>
      <h2 className="settings-section__title serif">{title}</h2>
      <p className="settings-section__lede">{lede}</p>
    </header>
  );
}

function Note({ tone = 'neutral', title, children }: { tone?: 'neutral' | 'warm' | 'danger'; title: string; children: ReactNode }) {
  return (
    <div className={`note note--${tone}`}>
      <span className="note__icon">
        <Icon name={tone === 'danger' ? 'warning' : tone === 'warm' ? 'sparkle' : 'info'} size={15} />
      </span>
      <div>
        <div className="note__title">{title}</div>
        <div className="note__body">{children}</div>
      </div>
    </div>
  );
}

export function SettingsPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const initial = params.get('section');
  const [section, setSection] = useState<SectionId>(isSection(initial) ? initial : 'appearance');
  const contentRef = useRef<HTMLDivElement>(null);
  const settings = useSettingsStore((state) => state.settings);
  const update = useSettingsStore((state) => state.update);
  const reset = useSettingsStore((state) => state.reset);
  const theme = THEMES[settings.themeId];
  const [clientId, setClientId] = useState(settings.spotifyClientId);
  const [redirectPort, setRedirectPort] = useState(String(settings.spotifyRedirectPort));
  const [version, setVersion] = useState('1.0.0');
  const [copied, setCopied] = useState(false);
  const status = useSpotifyStore((state) => state.status);
  const devices = useSpotifyStore((state) => state.devices);
  const busy = useSpotifyStore((state) => state.busy);
  const displays = useDisplaysStore((state) => state.displays);
  const stageOpen = useStageStore((state) => state.open);

  useEffect(() => {
    const next = params.get('section');
    if (isSection(next)) setSection(next);
  }, [params]);

  useEffect(() => {
    setClientId(settings.spotifyClientId);
  }, [settings.spotifyClientId]);

  useEffect(() => {
    setRedirectPort(String(settings.spotifyRedirectPort));
  }, [settings.spotifyRedirectPort]);

  useEffect(() => {
    void getBridge()
      ?.app.version()
      .then(setVersion)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (section === 'spotify' && status.state === 'connected') {
      void useSpotifyStore.getState().loadDevices();
    }
  }, [section, status.state]);

  const go = (id: SectionId) => {
    setSection(id);
    navigate(`/settings?section=${id}`, { replace: true });
    contentRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const importedPreview = useMemo(() => {
    if (settings.textSource !== 'imported' || !settings.importedText.trim()) return null;
    const parsed = parseLyricsText(settings.importedText);
    return { synced: parsed.synced, count: parsed.lines.length };
  }, [settings.textSource, settings.importedText]);

  const copyRedirect = async () => {
    try {
      await navigator.clipboard.writeText(status.redirectUri);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      toastError('Could not copy', 'Select the redirect URI and copy it manually.');
    }
  };

  const importText = async () => {
    const bridge = getBridge();
    if (!bridge) return;
    try {
      const result = await bridge.text.importFile();
      if (!result) return;
      await update({
        importedTextName: result.name,
        importedText: result.content.slice(0, 200_000),
        textSource: 'imported',
        rightsConfirmed: false
      });
      toastSuccess('Text imported', 'Confirm you have the rights to display it.');
    } catch (error) {
      toastError('Import failed', error instanceof Error ? error.message : undefined);
    }
  };

  const connect = async () => {
    await useSpotifyStore.getState().connect(clientId);
  };

  const saveRedirectPort = () => {
    const value = Number(redirectPort);
    if (!Number.isInteger(value) || value < 1024 || value > 65535) {
      toastError('Invalid port', 'Use a whole number between 1024 and 65535.');
      return;
    }
    void update({ spotifyRedirectPort: value });
    toastSuccess('Redirect port saved', 'Add the matching redirect URI in your Spotify app before connecting.');
  };

  const clearData = async () => {
    if (!window.confirm('Clear saved settings, imported text and the encrypted Spotify token? This cannot be undone.')) return;
    const bridge = getBridge();
    if (!bridge) return;
    try {
      await bridge.app.clearLocalData();
      await useSettingsStore.getState().initialize();
      toastInfo('Local data cleared', 'The app will start fresh.');
    } catch (error) {
      toastError('Could not clear data', error instanceof Error ? error.message : undefined);
    }
  };

  const resetAll = async () => {
    if (!window.confirm('Restore every setting to its default value?')) return;
    await reset();
    toastSuccess('Settings restored', 'The room is back to its defaults.');
  };

  return (
    <div className="settings" style={themeStyle(theme)}>
      <nav className="rail rail--settings" aria-label="Primary">
        <div className="rail__brand" aria-hidden="true">
          <span className="rail__brand-mark">A</span>
        </div>
        <div className="rail__nav">
          <button type="button" className="rail__item" onClick={() => navigate('/')}>
            <Icon name="sparkle" size={18} />
            <span>Now</span>
          </button>
          <button type="button" className="rail__item is-active" onClick={() => go('appearance')}>
            <Icon name="settings" size={18} />
            <span>Settings</span>
          </button>
          <button type="button" className="rail__item" onClick={() => go('displays')}>
            <Icon name="display" size={18} />
            <span>Displays</span>
          </button>
        </div>
        <div className="rail__foot">
          <button type="button" className="rail__avatar" onClick={() => go('about')} title="About">
            <Icon name="info" size={18} />
            <span className={`rail__status ${status.state === 'connected' ? 'is-live' : ''}`} />
          </button>
        </div>
      </nav>

      <div className="settings__nav">
        <div className="settings__nav-head">
          <button type="button" className="text-button" onClick={() => navigate('/')}>
            <Icon name="chevronRight" size={12} style={{ transform: 'rotate(180deg)' }} />
            Back to the room
          </button>
          <h1 className="settings__nav-title serif">Settings</h1>
          <p className="settings__nav-sub">Shape the light and the way the room behaves.</p>
        </div>
        <div className="settings__nav-list">
          {SECTIONS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className={`settings__nav-item ${section === entry.id ? 'is-active' : ''}`}
              onClick={() => go(entry.id)}
            >
              <span className="settings__nav-icon">
                <Icon name={entry.icon} size={16} />
              </span>
              <span>
                <span className="settings__nav-label">{entry.label}</span>
                <span className="settings__nav-hint">{entry.hint}</span>
              </span>
              <Icon name="chevronRight" size={12} />
            </button>
          ))}
        </div>
        <div className="settings__nav-foot">
          <span className="eyebrow">AFTERGLOW {version}</span>
          <span>{formatDate(new Date())}</span>
        </div>
      </div>

      <div className="settings__content" ref={contentRef}>
        {section === 'appearance' ? (
          <div className="settings-section">
            <SectionIntro
              eyebrow="APPEARANCE"
              title="Set the temperature of the room."
              lede="Five warm palettes, one motion language. Everything remains readable at a distance and calm up close."
            />

            <div className="settings-block">
              <div className="settings-block__head">
                <h3>Palette</h3>
                <span className="settings-block__hint">Applied to the entire app and every display</span>
              </div>
              <div className="theme-grid">
                {THEME_LIST.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    className={`theme-card ${settings.themeId === entry.id ? 'is-active' : ''}`}
                    onClick={() => void update({ themeId: entry.id })}
                    aria-pressed={settings.themeId === entry.id}
                  >
                    <span
                      className="theme-card__visual"
                      style={{
                        background: `radial-gradient(circle at 26% 22%, ${entry.swatch[0]}, transparent 58%), radial-gradient(circle at 82% 78%, ${entry.swatch[1]}, transparent 62%), ${entry.swatch[2]}`
                      }}
                    >
                      <span className="theme-card__ring" />
                      <span className="theme-card__grain" />
                    </span>
                    <span className="theme-card__copy">
                      <span className="theme-card__name">{entry.name}</span>
                      <span className="theme-card__desc">{entry.description}</span>
                    </span>
                    <span className="theme-card__check">
                      <Icon name="check" size={12} />
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="settings-block">
              <div className="settings-block__head">
                <h3>Motion</h3>
                <span className="settings-block__hint">{MOTION_OPTIONS.find((entry) => entry.id === settings.motion)?.note}</span>
              </div>
              <Segmented
                value={settings.motion}
                options={MOTION_OPTIONS.map((entry) => ({ id: entry.id, label: entry.label }))}
                onChange={(motion) => void update({ motion })}
                ariaLabel="Motion level"
              />
              <div className="control-grid">
                <div className="control">
                  <div className="control__head">
                    <div>
                      <div className="control__label">Animation style</div>
                      <div className="control__hint">{ANIMATION_STYLES.find((entry) => entry.id === settings.animationStyle)?.note}</div>
                    </div>
                    <span className="control__value mono">{(ANIMATION_STYLES.find((entry) => entry.id === settings.animationStyle)?.label ?? '').toUpperCase()}</span>
                  </div>
                  <div className="chip-row">
                    {ANIMATION_STYLES.map((entry) => (
                      <button
                        key={entry.id}
                        type="button"
                        className={`chip chip--select ${settings.animationStyle === entry.id ? 'is-active' : ''}`}
                        onClick={() => void update({ animationStyle: entry.id })}
                      >
                        {entry.label}
                      </button>
                    ))}
                  </div>
                </div>
                <Slider
                  label="Pacing"
                  value={settings.animationSpeed}
                  min={0.5}
                  max={2}
                  step={0.05}
                  onChange={(animationSpeed) => void update({ animationSpeed })}
                  format={(value) => `${value.toFixed(2)}×`}
                  hint="How quickly scenes move and type reveals."
                />
              </div>
            </div>

            <div className="settings-block">
              <div className="settings-block__head">
                <h3>Comfort</h3>
              </div>
              <div className="control-stack">
                <div className="control control--row">
                  <div>
                    <div className="control__label">Reduced-motion preference</div>
                    <div className="control__hint">System respects Windows; On always softens motion.</div>
                  </div>
                  <Segmented
                    value={settings.reducedMotion}
                    options={[
                      { id: 'system', label: 'System' },
                      { id: 'on', label: 'On' },
                      { id: 'off', label: 'Off' }
                    ]}
                    onChange={(reducedMotion) => void update({ reducedMotion })}
                    ariaLabel="Reduced motion preference"
                  />
                </div>
                <Toggle
                  label="Low power mode"
                  hint="Fewer particles and simpler gradients for quieter GPUs."
                  checked={settings.lowPower}
                  onChange={(lowPower) => void update({ lowPower })}
                />
                <Toggle
                  label="Opening title sequence"
                  hint="The AFTERGLOW wordmark appears once per session."
                  checked={settings.introEnabled}
                  onChange={(introEnabled) => void update({ introEnabled })}
                />
                <Toggle
                  label="Launch at startup"
                  hint="Open AFTERGLOW when you sign in to Windows."
                  checked={settings.launchAtStartup}
                  onChange={(launchAtStartup) => void update({ launchAtStartup })}
                />
              </div>
            </div>
          </div>
        ) : null}

        {section === 'atmosphere' ? (
          <div className="settings-section">
            <SectionIntro
              eyebrow="ATMOSPHERE"
              title="Light that behaves like memory."
              lede="The background is a slow, procedural light field. No video loops, no stock footage, no audio capture."
            />
            <div className="settings-block">
              <div className="settings-block__head">
                <h3>Light field</h3>
                <span className="settings-block__hint">Changes preview live in the dashboard</span>
              </div>
              <div className="control-stack">
                <Slider
                  label="Background intensity"
                  value={settings.backgroundIntensity}
                  min={0}
                  max={1}
                  step={0.01}
                  onChange={(backgroundIntensity) => void update({ backgroundIntensity })}
                  format={(value) => `${Math.round(value * 100)}%`}
                  hint="Strength of the drifting warm blobs."
                />
                <Slider
                  label="Glow"
                  value={settings.glowIntensity}
                  min={0}
                  max={1}
                  step={0.01}
                  onChange={(glowIntensity) => void update({ glowIntensity })}
                  format={(value) => `${Math.round(value * 100)}%`}
                  hint="The central afterglow around the composition."
                />
                <Slider
                  label="Softness"
                  value={settings.blur}
                  min={0}
                  max={1}
                  step={0.01}
                  onChange={(blur) => void update({ blur })}
                  format={(value) => `${Math.round(value * 100)}%`}
                  hint="How much the light field is diffused."
                />
                <Slider
                  label="Film grain"
                  value={settings.grain}
                  min={0}
                  max={1}
                  step={0.01}
                  onChange={(grain) => void update({ grain })}
                  format={(value) => `${Math.round(value * 100)}%`}
                />
                <Slider
                  label="Darkness"
                  value={settings.backgroundDarkness}
                  min={0}
                  max={1}
                  step={0.01}
                  onChange={(backgroundDarkness) => void update({ backgroundDarkness })}
                  format={(value) => `${Math.round(value * 100)}%`}
                  hint="Edge falloff. Higher values keep the room intimate."
                />
              </div>
            </div>
            <Note title="Rendering without video" tone="warm">
              AFTERGLOW draws its atmosphere on canvas at a low internal resolution, then diffuses it with CSS. It never
              plays a video loop and never listens to your audio.
            </Note>
          </div>
        ) : null}

        {section === 'typography' ? (
          <div className="settings-section">
            <SectionIntro
              eyebrow="TYPOGRAPHY"
              title="Type that knows how to wait."
              lede="Sora for the interface, Instrument Serif for the feeling, JetBrains Mono for the quiet details."
            />
            <div className="settings-block">
              <div className="settings-block__head">
                <h3>Scale and placement</h3>
              </div>
              <div className="control-stack">
                <Slider
                  label="Type scale"
                  value={settings.typographyScale}
                  min={0.7}
                  max={1.4}
                  step={0.01}
                  onChange={(typographyScale) => void update({ typographyScale })}
                  format={(value) => `${Math.round(value * 100)}%`}
                  hint="Applies to every display, then each display can be tuned below."
                />
                <div className="control control--row">
                  <div>
                    <div className="control__label">Text position</div>
                    <div className="control__hint">Composition alignment on the display.</div>
                  </div>
                  <Segmented
                    value={settings.textPosition}
                    options={TEXT_POSITIONS}
                    onChange={(textPosition) => void update({ textPosition })}
                    ariaLabel="Text position"
                  />
                </div>
                <div className="control-grid">
                  <Slider
                    label="Primary display text"
                    value={settings.textScalePrimary}
                    min={0.6}
                    max={1.5}
                    step={0.01}
                    onChange={(textScalePrimary) => void update({ textScalePrimary })}
                    format={(value) => `${Math.round(value * 100)}%`}
                  />
                  <Slider
                    label="Secondary display text"
                    value={settings.textScaleSecondary}
                    min={0.6}
                    max={1.5}
                    step={0.01}
                    onChange={(textScaleSecondary) => void update({ textScaleSecondary })}
                    format={(value) => `${Math.round(value * 100)}%`}
                  />
                </div>
              </div>
            </div>
            <div className="settings-block">
              <div className="settings-block__head">
                <h3>Elements</h3>
              </div>
              <div className="control-stack">
                <Toggle label="Clock" hint="Show local time in cinematic and ambient scenes." checked={settings.showClock} onChange={(showClock) => void update({ showClock })} />
                <Toggle label="24-hour clock" checked={settings.clock24h} onChange={(clock24h) => void update({ clock24h })} />
                <Toggle label="Artwork" hint="Album covers, or an original procedural study when unavailable." checked={settings.showArtwork} onChange={(showArtwork) => void update({ showArtwork })} />
                <Toggle label="Track details" hint="Artist, album, progress and device information." checked={settings.showTrackInfo} onChange={(showTrackInfo) => void update({ showTrackInfo })} />
              </div>
            </div>
          </div>
        ) : null}

        {section === 'displays' ? (
          <div className="settings-section">
            <SectionIntro
              eyebrow="DISPLAYS"
              title="Two windows. One moment."
              lede="Every stage window derives its scene from a shared timestamp, so mirrored and extended layouts never drift apart."
            />

            <div className="settings-block">
              <div className="settings-block__head">
                <h3>Layout</h3>
                <span className="settings-block__hint">{LAYOUT_OPTIONS.find((entry) => entry.id === settings.displayLayout)?.note}</span>
              </div>
              <div className="layout-grid">
                {LAYOUT_OPTIONS.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    className={`layout-card ${settings.displayLayout === entry.id ? 'is-active' : ''}`}
                    onClick={() => void update({ displayLayout: entry.id })}
                    aria-pressed={settings.displayLayout === entry.id}
                  >
                    <span className={`layout-card__diagram layout-card__diagram--${entry.id}`}>
                      <span />
                      <span />
                    </span>
                    <span className="layout-card__name">{entry.label}</span>
                    <span className="layout-card__note">{entry.note}</span>
                  </button>
                ))}
              </div>
              <Toggle
                label="Use a second display"
                hint="When only one monitor is connected, the app falls back to a single composition."
                checked={settings.secondaryEnabled}
                onChange={(secondaryEnabled) => void update({ secondaryEnabled })}
              />
            </div>

            <div className="settings-block">
              <div className="settings-block__head">
                <h3>Detected displays</h3>
                <span className="settings-block__hint">{displays.length} connected</span>
              </div>
              <div className="display-list">
                {displays.length === 0 ? <div className="empty-state">No displays detected. Reconnect a monitor and return here.</div> : null}
                {displays.map((display, index) => (
                  <div className="display-card" key={display.id}>
                    <div className="display-card__top">
                      <span className="display-card__icon">
                        <Icon name="display" size={18} />
                      </span>
                      <div className="display-card__name">
                        <span>{displayLabel(display, index)}</span>
                        <span className="display-card__meta">
                          {display.orientation.toUpperCase()} · {display.scaleFactor}× · {display.rotation}° · {display.boundsX},{display.boundsY}
                        </span>
                      </div>
                      {display.primary ? <span className="chip chip--warm">SYSTEM PRIMARY</span> : null}
                    </div>
                    <div className="display-card__roles">
                      <button
                        type="button"
                        className={`role-button ${settings.primaryDisplayId === display.id || (!settings.primaryDisplayId && display.primary) ? 'is-active' : ''}`}
                        onClick={() => {
                          const patch: SettingsPatch = { primaryDisplayId: display.id };
                          if (settings.secondaryDisplayId === display.id) patch.secondaryDisplayId = null;
                          void update(patch);
                        }}
                      >
                        Primary
                      </button>
                      <button
                        type="button"
                        className={`role-button ${settings.secondaryDisplayId === display.id ? 'is-active' : ''}`}
                        onClick={() => {
                          const patch: SettingsPatch = { secondaryDisplayId: display.id };
                          if (settings.primaryDisplayId === display.id) patch.primaryDisplayId = null;
                          void update(patch);
                        }}
                        disabled={settings.primaryDisplayId === display.id}
                      >
                        Secondary
                      </button>
                      <span className="display-card__auto">
                        {settings.primaryDisplayId === display.id || settings.secondaryDisplayId === display.id
                          ? 'Assigned explicitly'
                          : display.primary && !settings.primaryDisplayId
                            ? 'Primary by default'
                            : 'Fallback candidate'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="row-actions">
                <button type="button" className="button button--ghost" onClick={() => void useDisplaysStore.getState().refresh()}>
                  <Icon name="refresh" size={14} />
                  Rescan displays
                </button>
                {stageOpen ? (
                  <button type="button" className="button button--ghost" onClick={() => void useStageStore.getState().close()}>
                    Close displays
                  </button>
                ) : (
                  <button
                    type="button"
                    className="button button--primary"
                    onClick={() => void useStageStore.getState().launch()}
                  >
                    <Icon name="expand" size={14} />
                    Open displays
                  </button>
                )}
              </div>
            </div>

            <div className="settings-block">
              <div className="settings-block__head">
                <h3>Calibration</h3>
              </div>
              <Slider
                label="Safe area"
                value={settings.safeArea}
                min={0}
                max={12}
                step={0.5}
                onChange={(safeArea) => void update({ safeArea })}
                format={(value) => `${value}%`}
                hint="Keeps type away from TV overscan and physical bezels."
              />
              <Note title="Portrait and landscape">
                Typography is sized in container units, so a vertical monitor gets a composed, readable layout rather than
                a cropped wide-screen one. If a display is unplugged, stage windows reconcile automatically when it returns.
              </Note>
            </div>
          </div>
        ) : null}

        {section === 'spotify' ? (
          <div className="settings-section">
            <SectionIntro
              eyebrow="SPOTIFY"
              title="Your account, your music, no audio capture."
              lede="AFTERGLOW connects through Spotify's Web API using OAuth PKCE. It reads what is playing and can control playback. It never records or listens to audio."
            />

            <div className={`spotify-status spotify-status--${status.state}`}>
              <div className="spotify-status__top">
                <span className="spotify-status__mark">
                  <Icon name="spotify" size={22} />
                </span>
                <div>
                  <div className="spotify-status__state">
                    {status.state === 'connected' ? 'Connected' : status.state === 'connecting' ? 'Waiting for browser…' : status.state === 'error' ? 'Connection error' : 'Not connected'}
                  </div>
                  <div className="spotify-status__detail">
                    {status.accountName ? `${status.accountName}${status.product ? ` · ${status.product}` : ''}` : 'No account linked'}
                  </div>
                </div>
                <span className={`status-pill ${status.state === 'connected' ? 'is-live' : ''}`}>
                  <span className="status-pill__dot" />
                  {status.state.toUpperCase()}
                </span>
              </div>
              {status.error ? <div className="spotify-status__error">{status.error}</div> : null}
              <div className="spotify-status__grid">
                <div>
                  <span className="spotify-status__label">Redirect URI</span>
                  <div className="redirect-row">
                    <code>{status.redirectUri}</code>
                    <button type="button" className="icon-button" onClick={() => void copyRedirect()} aria-label="Copy redirect URI">
                      <Icon name={copied ? 'check' : 'copy'} size={14} />
                    </button>
                  </div>
                </div>
                <div>
                  <span className="spotify-status__label">Secure token storage</span>
                  <div className="spotify-status__value">
                    {status.secureStorage ? 'Windows DPAPI · encrypted at rest' : 'Memory only · secure storage unavailable'}
                  </div>
                </div>
                <div>
                  <span className="spotify-status__label">Last sync</span>
                  <div className="spotify-status__value">
                    {status.lastSyncAt ? new Date(status.lastSyncAt).toLocaleTimeString() : 'Never'}
                  </div>
                </div>
              </div>
            </div>

            <div className="settings-block">
              <div className="settings-block__head">
                <h3>Client ID</h3>
                <span className="settings-block__hint">Public identifier — never a client secret</span>
              </div>
              <div className="field-row">
                <input
                  className="text-input"
                  value={clientId}
                  onChange={(event) => setClientId(event.target.value)}
                  placeholder="Paste your Spotify app Client ID"
                  spellCheck={false}
                  autoCapitalize="off"
                  autoCorrect="off"
                  aria-label="Spotify Client ID"
                />
                <button type="button" className="button button--ghost" onClick={() => void update({ spotifyClientId: clientId.trim() })}>
                  Save
                </button>
              </div>
              <div className="control">
                <div className="control__head">
                  <div>
                    <span className="control__label">Redirect port</span>
                    <p className="control__hint">
                      Must match the port in your Spotify app's redirect URI. Default is 8888.
                    </p>
                  </div>
                </div>
                <div className="field-row">
                  <input
                    className="text-input"
                    type="number"
                    min={1024}
                    max={65535}
                    value={redirectPort}
                    onChange={(event) => setRedirectPort(event.target.value)}
                    aria-label="Spotify redirect port"
                  />
                  <button type="button" className="button button--ghost" onClick={saveRedirectPort}>
                    Save port
                  </button>
                </div>
              </div>
              <div className="row-actions">
                {status.state === 'connected' ? (
                  <>
                    <button type="button" className="button button--ghost" onClick={() => void useSpotifyStore.getState().refresh()}>
                      <Icon name="refresh" size={14} />
                      Refresh now
                    </button>
                    <button type="button" className="button button--danger" onClick={() => void useSpotifyStore.getState().disconnect()}>
                      Disconnect
                    </button>
                  </>
                ) : status.state === 'connecting' ? (
                  <button type="button" className="button button--ghost" onClick={() => void useSpotifyStore.getState().cancelConnect()}>
                    Cancel connection
                  </button>
                ) : (
                  <button type="button" className="button button--primary" onClick={() => void connect()} disabled={busy || clientId.trim().length < 8}>
                    <Icon name="spotify" size={15} />
                    {busy ? 'Waiting…' : 'Connect Spotify'}
                  </button>
                )}
                <button
                  type="button"
                  className="text-button"
                  onClick={() => void getBridge()?.app.openExternal('https://developer.spotify.com/dashboard')}
                >
                  Open Spotify Developer Dashboard <Icon name="arrowRight" size={12} />
                </button>
              </div>
              <p className="field-hint">
                A public app is limited to 5 Spotify accounts in Development Mode. Playback controls require Spotify
                Premium. AFTERGLOW asks for playback state, current track, account name and playback control.
              </p>
            </div>

            <div className="settings-block">
              <div className="settings-block__head">
                <h3>Devices</h3>
                <button type="button" className="text-button" onClick={() => void useSpotifyStore.getState().loadDevices()}>
                  Refresh <Icon name="refresh" size={12} />
                </button>
              </div>
              {devices.length === 0 ? (
                <div className="empty-state">
                  {status.state === 'connected' ? 'Open Spotify on a device, then refresh to see it here.' : 'Connect your account to discover playback devices.'}
                </div>
              ) : (
                <div className="device-list">
                  {devices.map((device) => (
                    <div className={`device-row ${device.isActive ? 'is-active' : ''}`} key={`${device.id ?? device.name}-${device.name}`}>
                      <Icon name="headphones" size={16} />
                      <span className="device-row__name">{device.name}</span>
                      <span className="device-row__type">{device.type}</span>
                      {device.isActive ? <span className="chip chip--warm">ACTIVE</span> : null}
                      {device.volumePercent !== null ? <span className="device-row__volume mono">{device.volumePercent}%</span> : null}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <Note title="Licensed lyrics providers" tone="neutral">
              <div className="note__row">
                <span>Disabled. AFTERGLOW does not scrape lyrics and no lyric provider is enabled until platform terms and display rights are verified.</span>
                <span className="chip chip--quiet">NOT AVAILABLE</span>
              </div>
            </Note>
          </div>
        ) : null}

        {section === 'text' ? (
          <div className="settings-section">
            <SectionIntro
              eyebrow="TEXT"
              title="Words with a clear provenance."
              lede="Use original AFTERGLOW writing, your own text, or a file you have the rights to display. Imported text is always labelled as user-provided."
            />

            <div className="settings-block">
              <div className="settings-block__head">
                <h3>Source</h3>
              </div>
              <div className="source-list">
                {TEXT_SOURCES.map((source) => (
                  <button
                    key={source.id}
                    type="button"
                    className={`source-card ${settings.textSource === source.id ? 'is-active' : ''}`}
                    onClick={() => void update({ textSource: source.id })}
                    aria-pressed={settings.textSource === source.id}
                  >
                    <span className="source-card__radio" />
                    <span>
                      <span className="source-card__name">{source.label}</span>
                      <span className="source-card__note">{source.note}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {settings.textSource === 'verses' ? (
              <Note title="Original writing, never fake lyrics" tone="warm">
                The verse interludes are original AFTERGLOW writing. They are never labelled as lyrics from the song that
                is playing, and no attempt is made to reconstruct real lyrics.
              </Note>
            ) : null}

            {settings.textSource === 'custom' ? (
              <div className="settings-block">
                <div className="settings-block__head">
                  <h3>Your words</h3>
                  <span className="settings-block__hint">{settings.customText.length} / 20000</span>
                </div>
                <textarea
                  className="text-area"
                  value={settings.customText}
                  maxLength={20_000}
                  onChange={(event) => void update({ customText: event.target.value })}
                  placeholder={'Write a line, or a few.\nOne line per breath.'}
                  rows={10}
                  aria-label="Your custom text"
                />
                <div className="row-actions">
                  <button
                    type="button"
                    className="button button--ghost"
                    onClick={() => {
                      void update({ mode: 'lyrics' as ExperienceMode });
                      toastInfo('Text mode selected', 'Your words are shown as user-provided text.');
                    }}
                  >
                    <Icon name="lyrics" size={14} />
                    Preview in Text mode
                  </button>
                  <button type="button" className="text-button" onClick={() => void update({ customText: '' })}>
                    Clear text
                  </button>
                </div>
                <p className="field-hint">Your text is stored locally and is never presented as official song lyrics.</p>
              </div>
            ) : null}

            {settings.textSource === 'imported' ? (
              <div className="settings-block">
                <div className="settings-block__head">
                  <h3>Imported text</h3>
                  {importedPreview ? (
                    <span className="settings-block__hint">
                      {importedPreview.count} lines · {importedPreview.synced ? 'timed LRC' : 'unsynchronized'}
                    </span>
                  ) : null}
                </div>
                <div className="import-drop">
                  <Icon name="upload" size={20} />
                  <div>
                    <div className="import-drop__title">{settings.importedTextName || 'No file imported yet'}</div>
                    <div className="import-drop__hint">.txt, .lrc or .md · up to 200 KB · stays on this computer</div>
                  </div>
                  <button type="button" className="button button--ghost" onClick={() => void importText()}>
                    {settings.importedText ? 'Replace file' : 'Choose file'}
                  </button>
                </div>
                <textarea
                  className="text-area text-area--imported"
                  value={settings.importedText}
                  maxLength={200_000}
                  onChange={(event) => void update({ importedText: event.target.value, rightsConfirmed: false })}
                  placeholder="Imported text appears here. You can trim or correct it before it is shown."
                  rows={9}
                  aria-label="Imported text"
                />
                <label className={`rights-check ${settings.rightsConfirmed ? 'is-checked' : ''}`}>
                  <span className="rights-check__box">
                    <Icon name="check" size={12} />
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.rightsConfirmed}
                    onChange={(event) => void update({ rightsConfirmed: event.target.checked })}
                  />
                  <span>
                    I own this text or have permission to display it publicly. I understand AFTERGLOW will label it as
                    user-provided text, not as official lyrics.
                  </span>
                </label>
                {!settings.rightsConfirmed ? (
                  <Note title="Text is hidden until rights are confirmed" tone="danger">
                    Imported text is not sent to any display until this box is checked. This is a deliberate product
                    boundary, not a technical limitation.
                  </Note>
                ) : null}
              </div>
            ) : null}

            <Note title="No scraping, no silent downloads">
              AFTERGLOW never fetches lyrics from third-party sites. Text reaches a display only from this device: original
              writing shipped with the app, text you type, or a file you import.
            </Note>
          </div>
        ) : null}

        {section === 'about' ? (
          <div className="settings-section">
            <SectionIntro
              eyebrow="ABOUT"
              title="Software with a point of view."
              lede="AFTERGLOW is a local Windows desktop app for Spotify. It is independent and not affiliated with Spotify AB."
            />

            <div className="about-card">
              <div className="about-card__mark">
                <Icon name="sparkle" size={22} />
              </div>
              <div>
                <div className="about-card__name">AFTERGLOW</div>
                <div className="about-card__version mono">Version {version} · Windows</div>
              </div>
              <span className="chip chip--quiet">FEEL THE MUSIC</span>
            </div>

            <div className="settings-block">
              <div className="settings-block__head">
                <h3>Privacy and security</h3>
              </div>
              <ul className="about-list">
                <li>
                  <Icon name="shield" size={15} />
                  Renderer windows run with context isolation and no Node.js integration. A narrow preload exposes only
                  the bridge.
                </li>
                <li>
                  <Icon name="lock" size={15} />
                  Spotify tokens are encrypted with Windows DPAPI through Electron safeStorage. If secure storage is
                  unavailable, tokens are memory-only and the app says so.
                </li>
                <li>
                  <Icon name="volumeMute" size={15} />
                  No audio capture, no microphone permission, no virtual audio device. Playback state comes from the Web
                  API.
                </li>
                <li>
                  <Icon name="link" size={15} />
                  External links are allowlisted to HTTPS hosts. IPC payloads are validated with schemas in the main
                  process.
                </li>
              </ul>
            </div>

            <div className="settings-block">
              <div className="settings-block__head">
                <h3>Known limits</h3>
              </div>
              <ul className="about-list about-list--plain">
                <li>Spotify playback control requires Spotify Premium.</li>
                <li>Spotify Development Mode allows five authenticated users until the app is extended by Spotify.</li>
                <li>Album artwork and track metadata belong to Spotify and the rights holders.</li>
                <li>No licensed lyric provider is enabled. Original verses are expressly not song lyrics.</li>
                <li>Dual-display behavior depends on Windows exposing both monitors to Electron.</li>
              </ul>
            </div>

            <div className="settings-block">
              <div className="settings-block__head">
                <h3>Local data</h3>
              </div>
              <div className="row-actions">
                <button type="button" className="button button--ghost" onClick={() => void resetAll()}>
                  Restore default settings
                </button>
                <button type="button" className="button button--danger" onClick={() => void clearData()}>
                  <Icon name="trash" size={14} />
                  Clear all local data
                </button>
              </div>
              <p className="field-hint">
                Clearing local data removes settings, imported text and the encrypted Spotify token from this computer.
                It does not change anything in your Spotify account.
              </p>
            </div>

            <div className="about-foot">
              <span>Defaults: {THEMES[DEFAULT_SETTINGS.themeId].name} palette · {DEFAULT_SETTINGS.mode} mode</span>
              <button
                type="button"
                className="text-button"
                onClick={() => void getBridge()?.app.openExternal('https://developer.spotify.com/documentation/web-api')}
              >
                Spotify Web API documentation <Icon name="arrowRight" size={12} />
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
