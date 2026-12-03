import bcrypt from 'bcryptjs';
import { ApiError, success } from '../utils/response.js';
import { loginSchema, registerSchema, validate } from '../utils/validators.js';
import { bearerToken } from '../middleware/auth.js';
import { config } from '../config.js';
import * as users from '../services/users.js';
import * as throttle from '../services/throttle.js';
import { issueToken, isRevoked, pruneExpired, revoke, verifyToken } from '../services/tokens.js';

const BCRYPT_COST = 12;

// Compared against when the email doesn't exist, so response time doesn't reveal which emails are registered.
let dummyHash;
const getDummyHash = () => (dummyHash ??= bcrypt.hashSync('not-a-real-password', BCRYPT_COST));

function tokenPayload(user, { token, expiresIn }) {
  return {
    access_token: token,
    token_type: 'bearer',
    expires_in: expiresIn,
    user: users.toResource(user),
  };
}

export async function register(req, res) {
  const input = validate(registerSchema, req.body);
  const password = await bcrypt.hash(input.password, BCRYPT_COST);

  let user;
  try {
    user = await users.create({ name: input.name, email: input.email, password });
  } catch (err) {
    if (err?.code === '23505') {
      throw new ApiError(422, 'The given data was invalid.', { email: ['The email has already been taken.'] });
    }
    throw err;
  }

  return success(res, 'Registered successfully.', tokenPayload(user, issueToken(user.id)), 201);
}

export async function login(req, res) {
  const input = validate(loginSchema, req.body);
  const ip = req.ip || 'unknown';

  const wait = await throttle.retryAfter(input.email, ip);
  if (wait > 0) {
    res.set('Retry-After', String(wait));
    throw new ApiError(429, `Too many login attempts. Please try again in ${wait} seconds.`, {
      email: [`Too many login attempts. Please try again in ${wait} seconds.`],
    });
  }

  const user = await users.findByEmail(input.email);
  const valid = await bcrypt.compare(input.password, user?.password ?? getDummyHash());
  if (!user || !valid) {
    await throttle.recordFailure(input.email, ip);
    throw new ApiError(401, 'Invalid credentials.', {
      email: ['These credentials do not match our records.'],
    });
  }

  await throttle.clear(input.email, ip);
  await pruneExpired();
  return success(res, 'Logged in successfully.', tokenPayload(user, issueToken(user.id)));
}

export async function me(req, res) {
  return success(res, 'Authenticated user retrieved.', { user: users.toResource(req.auth.user) });
}

export async function logout(req, res) {
  await revoke(req.auth.claims);
  await pruneExpired();
  return success(res, 'Logged out successfully.');
}

export async function refresh(req, res) {
  const token = bearerToken(req) || (typeof req.body?.refresh_token === 'string' ? req.body.refresh_token : null);
  if (!token) throw new ApiError(401, 'Unauthenticated.');

  // An expired access token is fine here, as long as we're still inside the refresh window.
  const claims = verifyToken(token, { ignoreExpiration: true });

  if (Math.floor(Date.now() / 1000) > claims.iat + config.jwtRefreshTtl) {
    throw new ApiError(401, 'Token can no longer be refreshed. Please log in again.');
  }
  if (await isRevoked(claims.jti)) throw new ApiError(401, 'Token has been revoked.');

  const user = await users.findById(claims.sub);
  if (!user) throw new ApiError(401, 'Unauthenticated.');

  // Rotation: the old token dies, and only one concurrent refresh can win.
  if (!(await revoke(claims))) throw new ApiError(401, 'Token has been revoked.');
  await pruneExpired();

  return success(res, 'Token refreshed successfully.', tokenPayload(user, issueToken(user.id, claims.iat)));
}
