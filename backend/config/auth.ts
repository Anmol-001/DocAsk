import crypto from 'crypto';

let cachedSecret: string | undefined;

/**
 * The secret used to sign and verify JWTs.
 *
 * Read lazily so .env has been loaded. If JWT_SECRET is missing we never fall back to a
 * well-known string (anyone could forge tokens with it); instead a random secret is
 * generated for this process and a warning is logged. Sessions then end whenever the
 * server restarts, so JWT_SECRET should always be set in production.
 */
export function getJwtSecret(): string {
  if (cachedSecret) return cachedSecret;
  const fromEnv = process.env.JWT_SECRET;
  if (fromEnv) {
    cachedSecret = fromEnv;
  } else {
    cachedSecret = crypto.randomBytes(48).toString('hex');
    console.warn(
      '[auth] JWT_SECRET is not set. Using a random secret for this process, so users will be signed out ' +
      'whenever the server restarts. Set JWT_SECRET in the environment.'
    );
  }
  return cachedSecret;
}

export function getJwtExpiresIn(): string {
  return process.env.JWT_EXPIRES_IN || '24h';
}

/** Test hook: forget the cached secret so the next call re-reads the environment. */
export function resetAuthConfigForTests(): void {
  cachedSecret = undefined;
}
