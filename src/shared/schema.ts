import { z } from 'zod';

/* ------------------------------------------------------------------ */
/*  Primitive experience enums                                         */
/* ------------------------------------------------------------------ */

export const ThemeIdSchema = z.enum([
  'ember',
  'inferno',
  'midnight',
  'violet',
  'monochrome',
  'aurora',
  'rosewood',
  'sunset',
  'obsidian'
]);
export type ThemeId = z.infer<typeof ThemeIdSchema>;

export const ModeSchema = z.enum(['cinematic', 'lyrics', 'ambient', 'artwork']);
export type ExperienceMode = z.infer<typeof ModeSchema>;

export const LayoutSchema = z.enum(['mirrored', 'extended', 'independent']);
export type DisplayLayout = z.infer<typeof LayoutSchema>;

export const MotionLevelSchema = z.enum(['low', 'medium', 'high']);
export type MotionLevel = z.infer<typeof MotionLevelSchema>;

export const AnimationStyleSchema = z.enum(['blur', 'rise', 'scale', 'tracking', 'mask']);
export type AnimationStyle = z.infer<typeof AnimationStyleSchema>;

export const TextPositionSchema = z.enum(['left', 'center', 'right']);
export type TextPosition = z.infer<typeof TextPositionSchema>;

export const TextSourceSchema = z.enum(['verses', 'custom', 'imported']);
export type TextSource = z.infer<typeof TextSourceSchema>;

export const ReducedMotionPreferenceSchema = z.enum(['system', 'on', 'off']);
export type ReducedMotionPreference = z.infer<typeof ReducedMotionPreferenceSchema>;

export const LyricStyleSchema = z.enum([
  'minimal',
  'glow',
  'aura',
  'beat-pulse',
  'karaoke',
  'vinyl',
  'gradient-text',
  'word-connect',
  'typewriter-blur',
  'split-duet',
  'focus-sweep',
  'horizon-slide',
  'prism-bloom'
]);
export type LyricStyle = z.infer<typeof LyricStyleSchema>;

/* ------------------------------------------------------------------ */
/*  Settings                                                           */
/* ------------------------------------------------------------------ */

const unit = (fallback: number) => z.number().min(0).max(1).default(fallback);

export const SettingsSchema = z.object({
  version: z.literal(1).default(1),

  /* General */
  introEnabled: z.boolean().default(true),
  launchAtStartup: z.boolean().default(false),

  /* Experience */
  themeId: ThemeIdSchema.default('ember'),
  mode: ModeSchema.default('cinematic'),
  displayLayout: LayoutSchema.default('extended'),
  motion: MotionLevelSchema.default('medium'),
  animationStyle: AnimationStyleSchema.default('blur'),
  animationSpeed: z.number().min(0.5).max(2).default(1),
  reducedMotion: ReducedMotionPreferenceSchema.default('system'),
  lowPower: z.boolean().default(false),

  /* Atmosphere */
  backgroundIntensity: unit(0.72),
  glowIntensity: unit(0.62),
  blur: unit(0.55),
  grain: unit(0.34),
  backgroundDarkness: unit(0.5),

  /* Typography */
  typographyScale: z.number().min(0.7).max(1.4).default(1),
  textPosition: TextPositionSchema.default('left'),
  showClock: z.boolean().default(true),
  clock24h: z.boolean().default(true),
  showArtwork: z.boolean().default(true),
  showTrackInfo: z.boolean().default(true),

  /* Displays */
  secondaryEnabled: z.boolean().default(true),
  primaryDisplayId: z.string().nullable().default(null),
  secondaryDisplayId: z.string().nullable().default(null),
  textScalePrimary: z.number().min(0.6).max(1.5).default(1),
  textScaleSecondary: z.number().min(0.6).max(1.5).default(1),
  safeArea: z.number().min(0).max(12).default(4),

  /* Text content */
  textSource: TextSourceSchema.default('verses'),
  customText: z.string().max(20000).default(''),
  importedTextName: z.string().max(200).default(''),
  importedText: z.string().max(200000).default(''),
  rightsConfirmed: z.boolean().default(false),

  /* Spotify (client id is public, never a secret) */
  spotifyClientId: z.string().max(128).default(''),
  spotifyRedirectPort: z.number().int().min(1024).max(65535).default(8888),

  /* Rights-gated lyric providers. Kept off until a licensed provider exists. */
  lyricsProviderEnabled: z.boolean().default(false),

  /* Synced Lyrics Overlay */
  lyricStyle: LyricStyleSchema.default('glow'),
  windowsMediaSync: z.boolean().default(true),
  adaptiveTheme: z.boolean().default(true)
});

export type Settings = z.infer<typeof SettingsSchema>;

/**
 * A patch must never materialise defaults for keys that were not supplied.
 * Zod's `.partial()` alone keeps the inner `.default()` wrappers, which would
 * silently reset every other setting during an update, so strip them first.
 */
function withoutDefault(schema: z.ZodTypeAny): z.ZodTypeAny {
  const candidate = schema as unknown as { removeDefault?: () => z.ZodTypeAny };
  return typeof candidate.removeDefault === 'function' ? candidate.removeDefault() : schema;
}

const SettingsPatchShape = Object.fromEntries(
  Object.entries(SettingsSchema.shape).map(([key, schema]) => [key, withoutDefault(schema)])
);

export const SettingsPatchSchema = z.object(SettingsPatchShape).partial();
export type SettingsPatch = z.infer<typeof SettingsPatchSchema>;

export const VisualSettingsSchema = SettingsSchema.pick({
  themeId: true,
  mode: true,
  displayLayout: true,
  motion: true,
  animationStyle: true,
  animationSpeed: true,
  reducedMotion: true,
  lowPower: true,
  backgroundIntensity: true,
  glowIntensity: true,
  blur: true,
  grain: true,
  backgroundDarkness: true,
  typographyScale: true,
  textPosition: true,
  showClock: true,
  clock24h: true,
  showArtwork: true,
  showTrackInfo: true,
  textScalePrimary: true,
  textScaleSecondary: true,
  safeArea: true,
  textSource: true,
  customText: true,
  importedTextName: true,
  importedText: true,
  rightsConfirmed: true,
  lyricStyle: true,
  adaptiveTheme: true
});
export type VisualSettings = z.infer<typeof VisualSettingsSchema>;

/* ------------------------------------------------------------------ */
/*  Spotify / display / stage transport types                          */
/* ------------------------------------------------------------------ */

export const TrackSchema = z.object({
  id: z.string(),
  title: z.string(),
  artists: z.array(z.string()),
  album: z.string(),
  durationMs: z.number().nonnegative(),
  progressMs: z.number().nonnegative(),
  isPlaying: z.boolean(),
  artworkUrl: z.string().nullable(),
  url: z.string().nullable(),
  deviceName: z.string().nullable(),
  isAd: z.boolean().default(false),
  isEpisode: z.boolean().default(false),
  updatedAt: z.number()
});
export type Track = z.infer<typeof TrackSchema>;

export const PlaybackActionSchema = z.object({
  action: z.enum(['play', 'pause', 'next', 'previous', 'volume']),
  volume: z.number().min(0).max(100).optional()
});
export type PlaybackAction = z.infer<typeof PlaybackActionSchema>;

export const DeviceSchema = z.object({
  id: z.string().nullable(),
  name: z.string(),
  type: z.string(),
  isActive: z.boolean(),
  isRestricted: z.boolean(),
  volumePercent: z.number().nullable()
});
export type DeviceInfo = z.infer<typeof DeviceSchema>;

export const SpotifyStatusSchema = z.object({
  state: z.enum(['disconnected', 'connecting', 'connected', 'error']),
  accountName: z.string().nullable().default(null),
  product: z.string().nullable().default(null),
  error: z.string().nullable().default(null),
  secureStorage: z.boolean().default(false),
  configured: z.boolean().default(false),
  redirectUri: z.string(),
  lastSyncAt: z.number().nullable().default(null),
  rateLimitedUntil: z.number().nullable().default(null)
});
export type SpotifyStatus = z.infer<typeof SpotifyStatusSchema>;

export const DisplayInfoSchema = z.object({
  id: z.string(),
  label: z.string(),
  width: z.number(),
  height: z.number(),
  scaleFactor: z.number(),
  rotation: z.number(),
  primary: z.boolean(),
  orientation: z.enum(['landscape', 'portrait']),
  boundsX: z.number(),
  boundsY: z.number(),
  boundsWidth: z.number(),
  boundsHeight: z.number()
});
export type DisplayInfo = z.infer<typeof DisplayInfoSchema>;

export const StageRoleSchema = z.enum(['primary', 'secondary', 'preview']);
export type StageRole = z.infer<typeof StageRoleSchema>;

export const StageOpenOptionsSchema = z.object({
  mode: ModeSchema.optional(),
  layout: LayoutSchema.optional(),
  secondary: z.boolean().optional(),
  primaryDisplayId: z.string().nullable().optional(),
  secondaryDisplayId: z.string().nullable().optional()
});
export type StageOpenOptions = z.infer<typeof StageOpenOptionsSchema>;

export const StageSnapshotSchema = z.object({
  role: StageRoleSchema,
  displayId: z.string().nullable(),
  displayLabel: z.string().nullable(),
  mode: ModeSchema,
  layout: LayoutSchema,
  epoch: z.number(),
  sceneEpoch: z.number(),
  visual: VisualSettingsSchema,
  track: TrackSchema.nullable(),
  spotifyConnected: z.boolean(),
  demo: z.boolean(),
  textDoc: z
    .object({
      source: z.enum(['verses', 'custom', 'imported']),
      name: z.string(),
      synced: z.boolean(),
      lines: z.array(
        z.object({
          startMs: z.number().nullable(),
          endMs: z.number().nullable(),
          text: z.string()
        })
      )
    })
    .nullable()
});
export type StageSnapshot = z.infer<typeof StageSnapshotSchema>;

export const ImportedTextSchema = z.object({
  name: z.string(),
  content: z.string().max(200000)
});
export type ImportedText = z.infer<typeof ImportedTextSchema>;

export const ActionResponseSchema = z.object({
  ok: z.boolean(),
  error: z.string().nullable().default(null)
});
export type ActionResponse = z.infer<typeof ActionResponseSchema>;

export const StageOpenResultSchema = z.object({
  ok: z.boolean(),
  windows: z.number(),
  error: z.string().nullable().default(null)
});
export type StageOpenResult = z.infer<typeof StageOpenResultSchema>;

export type LyricsLine = {
  startMs: number | null;
  endMs: number | null;
  text: string;
};

export type LyricsDocument = {
  source: 'verses' | 'custom' | 'imported';
  name: string;
  synced: boolean;
  lines: LyricsLine[];
};

/* ------------------------------------------------------------------ */
/*  Defaults                                                           */
/* ------------------------------------------------------------------ */

export const DEFAULT_SETTINGS: Settings = SettingsSchema.parse({});

export const REDIRECT_HOST = '127.0.0.1';
export const DEFAULT_REDIRECT_PORT = 8888;
export const REDIRECT_PATH = '/callback';

export function redirectUri(port: number = DEFAULT_REDIRECT_PORT): string {
  return `http://${REDIRECT_HOST}:${port}${REDIRECT_PATH}`;
}
