import crypto from 'node:crypto';

/** RFC 7636 PKCE primitives. */
export function createCodeVerifier(): string {
  return crypto.randomBytes(64).toString('base64url');
}

export function codeChallengeFor(verifier: string): string {
  return crypto.createHash('sha256').update(verifier).digest('base64url');
}

export function createOAuthState(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function safeStateEqual(expected: string, actual: string): boolean {
  const expectedBuffer = Buffer.from(expected);
  const actualBuffer = Buffer.from(actual);
  if (expectedBuffer.length !== actualBuffer.length) return false;
  return crypto.timingSafeEqual(expectedBuffer, actualBuffer);
}

export function buildAuthorizeUrl(options: {
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
  scopes: string[];
}): string {
  const params = new URLSearchParams({
    client_id: options.clientId,
    response_type: 'code',
    redirect_uri: options.redirectUri,
    state: options.state,
    scope: options.scopes.join(' '),
    code_challenge_method: 'S256',
    code_challenge: options.codeChallenge,
    show_dialog: 'true'
  });
  return `https://accounts.spotify.com/authorize?${params.toString()}`;
}

export const SPOTIFY_SCOPES = [
  'user-read-playback-state',
  'user-modify-playback-state',
  'user-read-currently-playing',
  'user-read-private'
];

export const SPOTIFY_TOKEN_ENDPOINT = 'https://accounts.spotify.com/api/token';
