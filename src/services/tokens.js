import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { config } from '../config.js';
import { supabase } from '../supabase.js';
import { ApiError } from '../utils/response.js';

const now = () => Math.floor(Date.now() / 1000);

/**
 * Issue a signed JWT. On refresh, pass the ORIGINAL `iat` so the refresh window
 * stays anchored to the first issuance (30 days by default), like Laravel's jwt-auth.
 */
export function issueToken(userId, originalIat) {
  const issuedAt = now();
  const token = jwt.sign(
    { sub: String(userId), jti: randomUUID(), iat: originalIat ?? issuedAt, exp: issuedAt + config.jwtTtl },
    config.jwtSecret,
    { algorithm: 'HS256' },
  );
  return { token, expiresIn: config.jwtTtl };
}

export function verifyToken(token, { ignoreExpiration = false } = {}) {
  let claims;
  try {
    claims = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'], ignoreExpiration });
  } catch (err) {
    const message = err.name === 'TokenExpiredError' ? 'Token has expired.' : 'Token is invalid.';
    throw new ApiError(401, message);
  }
  if (!claims.jti || !claims.sub || !claims.iat) throw new ApiError(401, 'Token is invalid.');
  return claims;
}

export async function isRevoked(jti) {
  const { data, error } = await supabase.from('revoked_tokens').select('jti').eq('jti', jti).maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

/**
 * Revoke a token. Returns false if it was already revoked (atomic via the primary key),
 * which also stops two concurrent refreshes from both succeeding.
 * The row is kept until the refresh window closes, because the token can be used for refresh until then.
 */
export async function revoke(claims) {
  const expiresAt = new Date((claims.iat + config.jwtRefreshTtl) * 1000).toISOString();
  const { error } = await supabase.from('revoked_tokens').insert({ jti: claims.jti, expires_at: expiresAt });
  if (error) {
    if (error.code === '23505') return false;
    throw error;
  }
  return true;
}

/** Occasional cleanup so the tables don't grow forever. */
export async function pruneExpired() {
  if (Math.random() > 0.02) return;
  const cutoff = new Date().toISOString();
  await supabase.from('revoked_tokens').delete().lt('expires_at', cutoff);
  await supabase.from('login_attempts').delete().lt('created_at', new Date(Date.now() - 3600_000).toISOString());
}
