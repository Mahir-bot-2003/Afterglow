# AFTERGLOW

**Feel the music. See the moment.**

AFTERGLOW is a cinematic, dual-display music environment for Windows. It reads
the track that is already playing on Spotify, then renders a quiet, warm,
typographic room for it — on your dashboard and across one or two screens.

It does not play audio, capture audio, or fake a Spotify connection. Playback
stays in Spotify; AFTERGLOW directs the light.

![Dashboard](docs/screenshots/dashboard.png)

---

## The experience

Four ways to see the same song:

| Mode | What it does |
| --- | --- |
| **Cinematic** | A directed four-scene loop: title, artist, an original AFTERGLOW verse, then time. |
| **Text** | Full-screen **60fps Kinetic Typography & Synced Lyrics** engine with 13 visual styles, 9 themes, music-adaptive cover colors, and blurred album-art backdrop. |
| **Ambient** | A huge clock, low light, one line of writing, and a small listening card. |
| **Artwork** | Cover art as the hero, with a procedural fallback study when Spotify has no image. |

Each mode is rendered by the same surface component, so the dashboard preview,
a secondary display and a fullscreen primary display are all the same engine at
different scales.

### Kinetic Typography & Synced Lyrics

- **13 Lyric & Typography Styles**: `Minimal`, `Glow`, `Aura`, `Beat` (`beat-pulse`), `Karaoke`, `Vinyl`, `Gradient`, `1-to-1` (`word-connect`), `Focus` (`typewriter-blur`), `Duet` (`split-duet`), `Sweep` (`focus-sweep`), `Horizon` (`horizon-slide`), and `Prism` (`prism-bloom`).
- **9 Aesthetic Themes**: `Ember`, `Inferno`, `Midnight`, `Violet`, `Monochrome`, `Aurora`, `Rosewood`, `Sunset`, and `Obsidian`.
- **Music-Adaptive Theme & Cover Backdrop**: Automatically extracts dominant colors from the active song's album art (`useArtworkPalette`) to tint the 5-layer ambient background and lyrics, with a blurred full-screen cover backdrop behind the text.
- **Windows Media Detection + LRCLIB**: Detects currently playing music via Windows OS Media Controls (`GlobalSystemMediaTransportControlsSession`) when Spotify is not connected, fetches cover art from Deezer/iTunes, retrieves `.lrc` synced lyrics from LRCLIB, and caches them locally for 30 days.

### Display behaviours

- **Mirrored** — every display runs the same composition and scene.
- **Extended** — the second display continues the moment: echoes, records and
  artwork rather than a duplicate.
- **Independent** — displays share one clock but show staggered scenes, so the
  pair feels like a conversation instead of a copy.

Scene choices are derived from a shared timestamp (`sceneEpoch`) rather than
independent timers, so windows stay in phase through reloads, display changes
and reconnect recovery. Displays are re-detected while the stage runs; unplug a
monitor and the remaining stage keeps working, plug it back in and the stage
reconciles itself.

Portrait and landscape are handled with container-query layouts and a
calibration safe area rather than separate builds.

Settings keeps the visual system adjustable without breaking the stage.

![Settings](docs/screenshots/settings.png)

![Stage — cinematic](docs/screenshots/stage-cinematic.png)

---

## What is real, and what is not

AFTERGLOW is deliberately honest about its edges:

- **Spotify playback data is real** when you connect your own Spotify app. A
  Spotify Client ID you create is required; the app never ships one.
- **Playback control is real** through the Spotify Web API, and requires
  Spotify Premium — a Spotify platform rule, not an AFTERGLOW choice.
- **There are no song lyrics.** AFTERGLOW does not scrape lyric sites and no
  lyric provider is enabled. The "Text" experience shows original AFTERGLOW
  writing, your own text, or text you imported. It is never labelled as the
  lyrics of the playing song.
- **No audio is captured, analysed or played.** AFTERGLOW has no access to the
  audio stream. Visuals are driven by track metadata and time.
- **Sample metadata** (“Velvet Hours” by “Nova Vale”) appears only in a
  development build when `AFTERGLOW_DEMO=1`, and is explicitly labelled
  `PREVIEW DATA` / `SAMPLE`. Production builds never inject sample tracks.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for design notes and the full
limitations list, and [docs/SPOTIFY_SETUP.md](docs/SPOTIFY_SETUP.md) to connect
your account.

---

## Requirements

- Windows 10 or 11 (x64).
- Spotify Premium for playback control. Playback *display* works with any
  account, but Spotify's Web API playback endpoints require Premium.
- Node.js 22 or newer to build from source.
- Your own Spotify app (free to create) with the redirect URI
  `http://127.0.0.1:8888/callback`.

---

## Deploy to Web (Vercel)

AFTERGLOW also runs directly in any modern browser with no desktop install required:

1. Import this GitHub repository in [Vercel](https://vercel.com/new) (Vercel will automatically use [vercel.json](vercel.json) and run `npm run build:web`).
2. Visitors can immediately **Search a song** from the dashboard (fetches cover art from iTunes and synced `.lrc` lyrics from LRCLIB, playing on a local browser clock) or paste/import their own `.txt`/`.lrc` files.
3. To connect **Spotify** on the web, each visitor pastes their own free Spotify Client ID in **Settings → Spotify** and adds their deployed URL (e.g. `https://your-app.vercel.app/`) as a Redirect URI in their Spotify Developer Dashboard.

---

## Install on Windows

Run `AFTERGLOW-Setup-1.0.0.exe` from `release/` and follow the installer. It
installs per-user, creates Start Menu and desktop shortcuts, and can be removed
from Windows Settings. The build is unsigned, so SmartScreen may ask you to
confirm the publisher on first launch.

The app then asks for a Spotify Client ID in **Settings → Spotify**. Nothing is
pre-filled and no account is bundled.

---

## Run from source

```bash
npm install
npm run dev
```

`npm run dev` builds the Electron main/preload bundles, starts Vite on
`http://127.0.0.1:5173`, and opens the desktop app.

### Sample data in development

```powershell
$env:AFTERGLOW_DEMO = "1"
$env:AFTERGLOW_WINDOWED = "1"
npm run dev
```

`AFTERGLOW_DEMO` is ignored in packaged builds. `AFTERGLOW_WINDOWED` keeps stage
windows windowed instead of fullscreen, which is useful on a single monitor.

### Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Vite renderer + Electron with hot reload. |
| `npm run build` | Typecheck, bundle Electron, build the renderer into `dist/`. |
| `npm start` | Run the built app (`dist-electron/main.cjs`). |
| `npm run typecheck` | Strict TypeScript for renderer and main process. |
| `npm run lint` | ESLint with zero warnings allowed. |
| `npm test` | Vitest unit tests (scene clock, lyrics parser, displays, schemas, content). |
| `npm run test:e2e` | Playwright Electron smoke tests. Requires `npm run build` first. |
| `npm run capture` | Writes documentation screenshots into `docs/screenshots/`. |
| `npm run dist:win` | Builds the NSIS installer into `release/`. |

---

## Spotify connection

1. Create a Spotify app at <https://developer.spotify.com/dashboard>.
2. Add the redirect URI `http://127.0.0.1:8888/callback` exactly. Spotify no
   longer accepts `localhost` for new apps.
3. Select the Web API, and add `user-read-playback-state`,
   `user-modify-playback-state`, `user-read-currently-playing` and
   `user-read-private`.
4. In development mode, add each Spotify account that will use the app under
   **User Management** (up to five accounts).
5. Open AFTERGLOW → **Settings → Spotify**, paste the Client ID, and press
   **Connect Spotify**. Your system browser opens; the app waits on the
   loopback listener.

Full walkthrough, troubleshooting and scopes: [docs/SPOTIFY_SETUP.md](docs/SPOTIFY_SETUP.md).

AFTERGLOW uses **OAuth 2.0 Authorization Code with PKCE** only. There is no
client secret in the app, no password collection, and no embedded browser for
sign-in.

---

## Privacy and security

- `contextIsolation` on, `nodeIntegration` off, sandboxed renderers, a narrow
  preload bridge, and schema-validated IPC.
- The Spotify access and refresh tokens are encrypted with Windows DPAPI via
  Electron `safeStorage`. If secure storage is unavailable, tokens are kept in
  memory only and the UI says so.
- External links are allowlisted and opened in the system browser.
- No analytics, telemetry or remote logging. Settings and tokens stay on the
  machine.
- A strict Content-Security-Policy is applied to the production renderer;
  images are restricted to Spotify's CDNs.

---

## Project layout

```
electron/            Main process: windows, Spotify, displays, IPC, security
src/shared/          Zod schemas, IPC channels, scene clock, lyrics parsing
src/stage/           Shared stage surface and the four experience renderers
src/pages/           Dashboard and Settings
src/components/      Chrome, artwork, atmosphere, type, HUD
src/engine/          Canvas atmosphere and motion profiles
src/themes/          Five original palettes
src/content/         Original interstitial writing
tests/               Vitest unit tests and Playwright smoke tests
docs/                Setup, architecture and screenshots
```

---

## Building the Windows installer

```bash
npm run dist:win
```

The NSIS installer is written to `release/AFTERGLOW-Setup-1.0.0.exe` along with
its blockmap. The build is unsigned; Windows SmartScreen may warn on first run.

---

## Licence

UNLICENSED / private project. Fonts (Sora, Instrument Serif, JetBrains Mono) are
distributed under the SIL Open Font License. Spotify is a trademark of Spotify
AB; AFTERGLOW is not affiliated with or endorsed by Spotify.
