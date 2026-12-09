# Spotify setup

AFTERGLOW talks to the Spotify Web API directly from your machine. It needs a
Client ID from a Spotify app that **you** create. There is no shared Client ID
and no client secret in the app.

## 1. Create a Spotify app

1. Sign in at <https://developer.spotify.com/dashboard>.
2. Choose **Create app**.
3. Give it any name and description (for example “AFTERGLOW — personal”).
4. For **Redirect URI**, enter exactly:

   ```
   http://127.0.0.1:8888/callback
   ```

   Use `127.0.0.1`, not `localhost`. Spotify rejects `localhost` for new apps.
   The path and port must match AFTERGLOW's setting exactly.

5. Under **Which API/SDKs are you planning to use?**, select **Web API**.
6. Save. Open the app and copy its **Client ID**. A Client ID is not a secret;
   the Client Secret is not used and must never be pasted into AFTERGLOW.

## 2. Add your account in development mode

A new Spotify app starts in **development mode**. Only accounts explicitly added
to the app can authorize it (up to five).

1. In the Spotify app dashboard, open **User Management**.
2. Add the name and email of the Spotify account you will use.
3. Save.

If your account is not listed, Spotify returns `access_denied` or an error page
during sign-in.

## 3. Scopes AFTERGLOW requests

| Scope | Why |
| --- | --- |
| `user-read-playback-state` | Know what is playing, its progress, device and volume. |
| `user-read-currently-playing` | Lightweight polling of the current item. |
| `user-modify-playback-state` | Play, pause, next, previous from the dashboard or stage. |
| `user-read-private` | Display your account name and product (Free/Premium). |

No library, playlist, email or profile-history scopes are requested.

## 4. Connect in AFTERGLOW

1. Open **Settings → Spotify**.
2. Paste your Client ID.
3. Keep the redirect port at `8888` unless you changed it in your Spotify app
   as well.
4. Press **Connect Spotify**.
5. Your system browser opens Spotify's consent page. Approve the requested
   scopes. The browser returns to `127.0.0.1`, where AFTERGLOW's short-lived
   loopback listener completes the PKCE exchange.
6. AFTERGLOW shows **Connected** and begins polling the playback state.

The listener only runs while a connection attempt is active. It binds to
`127.0.0.1` on the chosen port; no external interface is exposed.

## 5. Playback control and Premium

Spotify requires **Premium** for playback-control endpoints (`play`, `pause`,
`next`, `previous`). With a Free account you can still display the current
track; transport buttons may return `Player command failed: Premium required`.

A device must be active in Spotify before commands work. Start playback on your
phone, desktop app or speaker, then use AFTERGLOW's transport.

## Troubleshooting

**“Invalid redirect URI” during sign-in**
The URI in the Spotify dashboard differs from the one AFTERGLOW uses. Check
scheme (`http`), address (`127.0.0.1`), port (`8888`) and path (`/callback`).
If you change the port in Settings, update the Spotify app too.

**Port already in use**
Another process (often a previous sign-in window) owns port 8888. Close it, or
choose a different port in Settings and add the matching redirect URI in
Spotify.

**`access_denied`**
Your Spotify account is not on the app's User Management list, or you cancelled
consent. Add the account in the Spotify dashboard and retry.

**“No active device”**
Playback controls need an active Spotify device. Open Spotify somewhere and
start a track first; AFTERGLOW is not an audio player.

**“Premium required”**
Playback control is a Premium feature on Spotify's side. Display-only use still
works on Free accounts.

**Rate limited**
Spotify temporarily refused requests (`429`). AFTERGLOW backs off and shows the
retry time. Avoid opening many stage windows while polling is throttled.

**Connection expired**
Refresh tokens normally renew silently. If Spotify revoked access (password
change, app removal), disconnect and connect again from Settings.

## Removing access

- **Settings → Spotify → Disconnect** deletes AFTERGLOW's stored tokens.
- **Settings → About → Clear local data** removes settings, imported text and
  the encrypted token file.
- You can also revoke the app at <https://www.spotify.com/account/apps/>.

## Security notes

- Authorization Code with PKCE, no client secret, no embedded login browser.
- `state` is compared in constant time; tokens are exchanged over HTTPS.
- Tokens are encrypted at rest with Windows DPAPI through Electron
  `safeStorage`. Without secure storage they stay in memory for the session only.
- AFTERGLOW never asks for your Spotify password.
