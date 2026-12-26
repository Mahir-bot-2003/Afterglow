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

export { buildAuthorizeUrl, SPOTIFY_SCOPES, SPOTIFY_TOKEN_ENDPOINT } from '../../src/shared/spotify';
