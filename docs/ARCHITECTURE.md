# Architecture

## Overview

AFTERGLOW is an Electron application with a React renderer. There is no server,
no account system and no audio pipeline. The main process owns all privileged
work; the renderer draws.

```
┌──────────────────────────── main process ────────────────────────────┐
│ SettingsStore   SpotifyService   DisplayService   StageState          │
│      │               │                │               │              │
│      └───────────────┴───────┬────────┴───────────────┘              │
│                              │ IPC (validated, narrow)               │
│                       WindowManager                                  │
│                    dashboard + stage windows                         │
└──────────────────────────────┬───────────────────────────────────────┘
                               │ preload contextBridge
┌──────────────────────────────┴───────────────────────────────────────┐
│ renderer: React + Zustand + Framer Motion + canvas atmosphere         │
│ Dashboard / Settings / Stage (one shared StageSurface)                │
└───────────────────────────────────────────────────────────────────────┘
```

## Main process

- **`electron/settings/store.ts`** — reads, migrates and atomically writes
  `settings.json` under Electron's `userData`. Every write is validated by Zod.
- **`electron/spotify/auth.ts`** — builds the PKCE verifier/challenge and
  `state`, starts the loopback HTTP listener, exchanges the code, and returns
  encrypted tokens. The listener runs only for the duration of a sign-in.
- **`electron/spotify/service.ts`** — polls the playback endpoint, refreshes
  tokens before expiry, honours `Retry-After`, maps API errors to readable
  states, and exposes play/pause/next/previous and device listing.
- **`electron/spotify/tokenStore.ts`** — DPAPI-encrypted token file via
  `safeStorage`; memory-only fallback when encryption is unavailable.
- **`electron/displays/service.ts`** — tracks display add/remove/metrics and
  reconciles stage windows when monitors change.
- **`electron/stage/state.ts`** — the directorial state shared by every stage
  window: mode, visual settings, current track, connection flag, a session
  epoch and a scene epoch.
- **`electron/windows/manager.ts`** — dashboard and stage `BrowserWindow`
  lifecycle, role assignment, fullscreen, calibration bounds, sleep blocking.
- **`electron/ipc/register.ts`** — typed `ipcMain.handle` wrappers. Payloads
  and results are parsed with Zod; unexpected values do not cross the bridge.
- **`electron/security/harden.ts`** — navigation guards, window-open denial,
  permission denial, external URL allowlist.

## Scene synchronisation

Windows do **not** own timers. The main process sends a `sceneEpoch`; each
renderer computes:

```
elapsed = max(0, now - sceneEpoch)
scene   = floor(elapsed / 19s) + roleOffset, wrapped into 0..3
```

Mirrored displays use offset `0`; extended secondary displays continue the
composition; independent displays use a fixed stagger. Because the derivation is
pure and timestamp-based, reloading a window, moving it to another monitor, or
reconnecting after a display change cannot desynchronise the pair. The
dashboard preview uses the same function with the `preview` role.

On track change the scene epoch resets, so a new song begins at the title scene.
Mode changes also reset the epoch.

## Rendering

- `StageSurface` is the only stage renderer. It sets `container-type: size` and
  all typography/layout uses `cqw`/`cqh`, so a 500 px dashboard preview and a
  4K display run the same compositions.
- Atmosphere is a hand-written canvas renderer (no images, no WebGL
  dependency): layered radial gradients, drifting particles, grain. It pauses
  when hidden and respects reduced motion/low-power settings.
- Typography is split into words and animated by `KineticText` using Framer
  Motion. Animation style, speed, scale and emphasis are settings.
- Artwork falls back to a deterministic procedural study seeded by the track
  ID, so no stock imagery is required and nothing is fetched beyond Spotify's
  image CDN.
- Themes are plain token objects applied as CSS custom properties on the root.

## Security model

- Renderers: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`.
- The preload exposes a fixed, typed API — no generic `ipcRenderer`.
- IPC payloads and responses are schema-validated. Window sender identity is
  checked for stage state.
- Navigation away from the app is blocked; `window.open` is denied; external
  links are checked against an allowlist and opened with `shell.openExternal`.
- A production CSP is injected at build time and set as a header. `connect-src`
  is limited to self; images to Spotify CDNs; media is disabled.
- Tokens never reach the renderer. The renderer only sees connection state.

## Build pipeline

1. `tsc --noEmit` for renderer (`tsconfig.json`) and main (`tsconfig.electron.json`).
2. esbuild bundles `electron/main.ts` and `electron/preload.ts` to CJS in
   `dist-electron/`.
3. Vite builds the renderer to `dist/` with a CSP meta tag.
4. electron-builder packages `dist`, `dist-electron` and the icons into an NSIS
   installer under `release/`.

## Tests

- **Vitest** covers the scene clock (including offsets and pre-epoch clocks),
  LRC parsing and pagination, display resolution/reconnect fallbacks, schema
  validation and defaults, text formatting, kinetic tokenisation and the
  original writing helpers.
- **Playwright** launches the real Electron binary with an isolated profile and
  sample metadata, then checks the dashboard, mode/theme/motion changes, every
  settings route, and opening/closing a stage window.

## Decisions and limitations

- **“Dual display” is a layout dimension, not a fifth content mode.** Cinematic,
  Text, Ambient and Artwork each render differently under Mirrored, Extended and
  Independent layouts. This keeps one engine and avoids duplicating four modes.
- **No reference video was available** in the workspace when the visual system
  was built, so the look derives from the written art direction: near-black
  ember/amber/copper atmosphere, large type, grain and slow light.
- **No lyrics provider is enabled.** Scraping lyrics violates platform terms and
  licensing. The adapter exists but is off; the Text experience uses original
  writing, user text, or user-imported text with an explicit rights checkbox.
- **No audio capture or analysis.** Visuals react to metadata and time only.
- **Spotify authentication cannot be verified without your own Client ID.** The
  app is built and tested around the flow, but a real end-to-end sign-in needs a
  registered Spotify app and an authorized account.
- **Playback control requires Spotify Premium** and an active device.
- **Development mode limits** a Spotify app to five authorized accounts.
- **The installer is unsigned**, so SmartScreen may prompt on first run.
- **Windows-first**: the UI and packaging target Windows. The code is portable
  in principle, but only Windows was built and tested.
- **Screenshot sample data** is generated only in development with
  `AFTERGLOW_DEMO=1` and is labelled PREVIEW/SAMPLE everywhere it appears.
