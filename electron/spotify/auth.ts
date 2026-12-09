import { shell } from 'electron';
import http from 'node:http';
import { AddressInfo } from 'node:net';
import {
  buildAuthorizeUrl,
  codeChallengeFor,
  createCodeVerifier,
  createOAuthState,
  safeStateEqual,
  SPOTIFY_SCOPES,
  SPOTIFY_TOKEN_ENDPOINT
} from './pkce';
import type { StoredTokens } from './tokenStore';

type AuthorizeOptions = {
  clientId: string;
  port: number;
  redirectUri: string;
};

type TokenResponse = {
  access_token: string;
  token_type: string;
  scope: string;
  expires_in: number;
  refresh_token?: string;
  error?: string;
  error_description?: string;
};

const AUTH_TIMEOUT_MS = 5 * 60 * 1000;

function page(title: string, body: string, tone: 'ok' | 'error'): string {
  const accent = tone === 'ok' ? '#ff9b52' : '#ff5f4a';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · AFTERGLOW</title>
<style>
  :root{color-scheme:dark}
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;display:grid;place-items:center;background:#060403;color:#fff3e6;
    font-family:"Segoe UI",system-ui,sans-serif;overflow:hidden}
  .glow{position:fixed;inset:-30%;background:radial-gradient(circle at 50% 62%,rgba(255,120,40,.28),transparent 42%),
    radial-gradient(circle at 30% 80%,rgba(160,30,8,.22),transparent 55%);filter:blur(40px);animation:breathe 7s ease-in-out infinite alternate}
  @keyframes breathe{from{opacity:.55;transform:scale(.96)}to{opacity:1;transform:scale(1.06)}}
  .card{position:relative;text-align:center;max-width:520px;padding:56px 48px;border:1px solid rgba(255,170,110,.16);
    border-radius:14px;background:rgba(10,5,3,.66);backdrop-filter:blur(20px);box-shadow:0 30px 120px rgba(0,0,0,.6)}
  .mark{font-size:11px;letter-spacing:.55em;color:rgba(255,190,140,.6);margin-bottom:34px}
  .dot{width:9px;height:9px;border-radius:50%;background:${accent};display:inline-block;margin-right:12px;
    box-shadow:0 0 18px ${accent}}
  h1{font-size:27px;letter-spacing:-.02em;margin:0 0 14px;font-weight:600}
  p{color:#b99a82;font-size:14px;line-height:1.7;margin:0}
  .bar{margin:34px auto 0;width:64px;height:1px;background:linear-gradient(90deg,transparent,${accent},transparent)}
</style></head>
<body><div class="glow"></div><main class="card">
  <div class="mark">A F T E R G L O W</div>
  <h1><span class="dot"></span>${title}</h1>
  <p>${body}</p>
  <div class="bar"></div>
</main></body></html>`;
}

export class SpotifyAuth {
  private server: http.Server | null = null;
  private cancelCurrent: ((error: Error) => void) | null = null;

  get isAuthorizing(): boolean {
    return this.server !== null;
  }

  cancel(): void {
    if (this.cancelCurrent) {
      this.cancelCurrent(new Error('Connection cancelled.'));
    }
  }

  async authorize(options: AuthorizeOptions): Promise<StoredTokens> {
    if (this.server) throw new Error('A Spotify connection is already in progress.');
    if (!/^[a-zA-Z0-9]{20,64}$/.test(options.clientId)) {
      throw new Error('That does not look like a valid Spotify Client ID.');
    }

    const verifier = createCodeVerifier();
    const challenge = codeChallengeFor(verifier);
    const state = createOAuthState();

    return new Promise<StoredTokens>((resolve, reject) => {
      let settled = false;
      let timeout: NodeJS.Timeout | null = null;

      const cleanup = () => {
        if (timeout) clearTimeout(timeout);
        if (this.server) {
          this.server.close();
          this.server = null;
        }
        this.cancelCurrent = null;
      };

      const fail = (error: Error) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(error);
      };

      const succeed = (tokens: StoredTokens) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(tokens);
      };

      const server = http.createServer(async (request, response) => {
        try {
          const requestUrl = new URL(request.url ?? '/', `http://127.0.0.1:${options.port}`);
          if (requestUrl.pathname !== '/callback') {
            response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
            response.end('Not found');
            return;
          }

          const returnedState = requestUrl.searchParams.get('state') ?? '';
          if (!safeStateEqual(state, returnedState)) {
            response.writeHead(400, { 'content-type': 'text/html; charset=utf-8' });
            response.end(page('Authorization failed', 'The security state did not match. Please close this tab and try again.', 'error'));
            fail(new Error('OAuth state verification failed.'));
            return;
          }

          const oauthError = requestUrl.searchParams.get('error');
          if (oauthError) {
            response.writeHead(400, { 'content-type': 'text/html; charset=utf-8' });
            response.end(
              page(
                'Connection cancelled',
                'Spotify did not grant access. You can close this tab and try again from AFTERGLOW.',
                'error'
              )
            );
            fail(new Error(oauthError === 'access_denied' ? 'Spotify access was denied.' : `Spotify returned: ${oauthError}`));
            return;
          }

          const code = requestUrl.searchParams.get('code');
          if (!code) {
            response.writeHead(400, { 'content-type': 'text/html; charset=utf-8' });
            response.end(page('Authorization failed', 'Spotify did not return an authorization code.', 'error'));
            fail(new Error('Spotify did not return an authorization code.'));
            return;
          }

          const tokenResponse = await fetch(SPOTIFY_TOKEN_ENDPOINT, {
            method: 'POST',
            headers: { 'content-type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
              grant_type: 'authorization_code',
              code,
              redirect_uri: options.redirectUri,
              client_id: options.clientId,
              code_verifier: verifier
            }),
            signal: AbortSignal.timeout(20_000)
          });

          const payload = (await tokenResponse.json().catch(() => ({}))) as TokenResponse;
          if (!tokenResponse.ok || !payload.access_token) {
            const detail = payload.error_description || payload.error || `HTTP ${tokenResponse.status}`;
            response.writeHead(400, { 'content-type': 'text/html; charset=utf-8' });
            response.end(page('Connection failed', 'Spotify could not complete the sign-in. Check the Client ID and redirect URI, then try again.', 'error'));
            fail(new Error(`Spotify token exchange failed: ${detail}`));
            return;
          }
          if (!payload.refresh_token) {
            fail(new Error('Spotify did not return a refresh token. Remove the app from your Spotify account and reconnect.'));
            return;
          }

          response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
          response.end(
            page(
              'You are connected',
              'AFTERGLOW is ready. Close this tab and return to the app. Your session is stored encrypted on this PC.',
              'ok'
            )
          );

          succeed({
            accessToken: payload.access_token,
            refreshToken: payload.refresh_token,
            expiresAt: Date.now() + Math.max(60, payload.expires_in - 60) * 1000,
            scope: payload.scope ?? SPOTIFY_SCOPES.join(' '),
            clientId: options.clientId
          });
        } catch (error) {
          try {
            if (!response.headersSent) {
              response.writeHead(500, { 'content-type': 'text/html; charset=utf-8' });
              response.end(page('Connection failed', 'Something interrupted the sign-in. Please try again.', 'error'));
            }
          } catch {
            /* response may already be closed */
          }
          fail(error instanceof Error ? error : new Error('Spotify authorization failed.'));
        }
      });

      this.server = server;
      this.cancelCurrent = fail;

      timeout = setTimeout(() => {
        fail(new Error('Spotify connection timed out. Please try again.'));
      }, AUTH_TIMEOUT_MS);

      server.once('error', (error: NodeJS.ErrnoException) => {
        if (error.code === 'EADDRINUSE') {
          fail(
            new Error(
              `Port ${options.port} is already in use. Close the other app using it, or change the redirect port in Settings.`
            )
          );
        } else {
          fail(new Error(`Could not start the local sign-in listener: ${error.message}`));
        }
      });

      server.listen(options.port, '127.0.0.1', () => {
        const address = server.address() as AddressInfo | null;
        if (!address || address.port !== options.port) {
          fail(new Error('The local sign-in listener started on an unexpected port.'));
          return;
        }
        const url = buildAuthorizeUrl({
          clientId: options.clientId,
          redirectUri: options.redirectUri,
          state,
          codeChallenge: challenge,
          scopes: SPOTIFY_SCOPES
        });
        shell.openExternal(url).catch((error) => fail(new Error(`Could not open the browser: ${error.message}`)));
      });
    });
  }
}
